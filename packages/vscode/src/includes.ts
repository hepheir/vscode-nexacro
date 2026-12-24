import * as v from 'vscode';
import path from 'node:path';
import fs from 'node:fs';
import {scripts,nodes,includeDirectives,parseScriptAst} from '../../core/src';
type Hit={uri:v.Uri;start:number;end:number;name:string;declaration:boolean};
// 워크스페이스 안의 정적 로컬 include만 읽습니다. 코드를 실행하지 않습니다.
export async function includeHits(doc:v.TextDocument,position:v.Position):Promise<Hit[]>{
 if(doc.uri.scheme!=='file'||!['xfdl','nexacro-xjs'].includes(doc.languageId))return [];
 const context=await includeResolver(doc);const resolve=context.resolve;let invalid=context.invalid;const hits:Hit[]=[];const visited=new Set<string>();
 const visit=async(uri:v.Uri,code:string,map:(p:number)=>number,depth:number)=>{
  if(depth>16){invalid=true;return;}
  const directives=includeDirectives(code);for(const directive of directives){const file=resolve(uri.fsPath,directive.path);if(!file||visited.has(file)){invalid=true;continue;}hits.push({uri,start:map(directive.start),end:map(directive.end),name:'@include:'+file,declaration:false},{uri:v.Uri.file(file),start:0,end:0,name:'@include:'+file,declaration:true});visited.add(file);const d=await v.workspace.openTextDocument(v.Uri.file(file));await visit(d.uri,d.getText(),p=>p,depth+1);}
  try{const ast=parseScriptAst(code);const declarations=new Set<number>();for(const statement of ast.program.body){const x=statement.expression;if(x?.type==='AssignmentExpression'&&x.operator==='='&&x.left?.type==='MemberExpression'&&!x.left.computed&&x.left.object.type==='ThisExpression'){declarations.add(x.left.property.start);}}
  const walk=(x:any,inside=false)=>{if(!x||typeof x!=='object')return;if(inside&&['FunctionExpression','FunctionDeclaration','ArrowFunctionExpression'].includes(x.type))return;const nested=inside||['FunctionExpression','FunctionDeclaration','ArrowFunctionExpression'].includes(x.type);if(x.type==='MemberExpression'&&!x.computed&&x.object.type==='ThisExpression')hits.push({uri,start:map(x.property.start),end:map(x.property.end),name:x.property.name,declaration:declarations.has(x.property.start)});for(const [key,value]of Object.entries(x)){if(['loc','extra','tokens','comments'].includes(key))continue;if(Array.isArray(value))value.forEach(y=>walk(y,nested));else if(value&&typeof value==='object')walk(value,nested);}};walk(ast);
  }catch{invalid=true;}
 };
 if(doc.languageId==='nexacro-xjs')await visit(doc.uri,doc.getText(),p=>p,0);else for(const script of scripts(doc.getText()))await visit(doc.uri,script.code,script.offset,0);
 if(invalid)return [];
 const offset=doc.offsetAt(position),target=hits.find(h=>h.uri.toString()===doc.uri.toString()&&offset>=h.start&&offset<=h.end);if(!target)return [];
 const matches=hits.filter(h=>h.name===target.name);return matches.filter(h=>h.declaration).length===1?matches:[];
}
export async function hitLocation(hit:Hit){const doc=await v.workspace.openTextDocument(hit.uri);return new v.Location(hit.uri,new v.Range(doc.positionAt(hit.start),doc.positionAt(hit.end)));}
export async function includeResolver(doc:v.TextDocument){
 const folder=v.workspace.getWorkspaceFolder(doc.uri);
 const root=fs.realpathSync(folder?.uri.fsPath??path.dirname(doc.uri.fsPath));let invalid=false;
 const projects=folder?await v.workspace.findFiles(new v.RelativePattern(folder,'*.xprj'),null,2):[];const services=new Map<string,string>();
 if(projects.length===1){try{const project=nodes((await v.workspace.openTextDocument(projects[0])).getText());const definition=project.find(n=>n.name==='TypeDefinition')?.attrs.url?.value;if(definition){const file=path.resolve(root,definition);if(file.startsWith(root+path.sep))for(const n of nodes(fs.readFileSync(file,'utf8'))){const prefix=n.attrs.prefixid?.value,url=n.attrs.url?.value;if(n.name==='Service'&&prefix&&url){if(services.has(prefix)){invalid=true;break;}services.set(prefix,path.resolve(path.dirname(file),url));}}}}catch{invalid=true;}}
 const resolve=(from:string,target:string)=>{const split=target.split('::');if(split.length>2)return undefined;const base=split.length===2?services.get(split[0]):path.dirname(from);if(!base)return undefined;const file=path.resolve(base,split.at(-1)!);if(!file.endsWith('.xjs'))return undefined;try{const real=fs.realpathSync(file);return real.startsWith(root+path.sep)?real:undefined;}catch{return undefined;}};
return {resolve,invalid,root};
}
