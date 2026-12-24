import * as v from 'vscode';
import fs from 'node:fs';
import path from 'node:path';
import {scripts,nodes,symbols,lint,scriptBindings,includeDirectives,parseScriptAst} from '../../core/src';
import {includeResolver} from './includes';
type Hit={uri:v.Uri;start:number;end:number;declaration:boolean};
type Snapshot={uri:v.Uri;text:string;version:number};
type Target={sources?:Snapshot[];name:string;hits:Hit[];safe:boolean;conflicts:Set<string>};
type Unit={depth?:number;elementStart?:number;text:string;version:number;doc:v.TextDocument;code:string;offset:(n:number)=>number;form:number;analysis:ReturnType<typeof scriptBindings>};
const physical=(file:string)=>{try{return fs.realpathSync(file);}catch{return path.resolve(file);}};
const same=(a:v.Uri,b:v.Uri)=>a.scheme==='file'&&b.scheme==='file'?physical(a.fsPath)===physical(b.fsPath):a.toString()===b.toString();
const key=(h:Hit)=>h.uri.toString()+':'+h.start+':'+h.end;
function units(doc:v.TextDocument):Unit[]{
 const text=doc.getText(),version=doc.version;
 if(doc.languageId==='nexacro-xjs')return [{doc,text,version,code:text,offset:n=>n,form:-1,analysis:scriptBindings(text)}];
 return scripts(text).filter(s=>s.complete).map(s=>({elementStart:s.elementStart,doc,text,version,code:s.code,offset:s.offset,form:nodes(text).find(n=>n.start===s.elementStart)!.parent!.start,analysis:scriptBindings(s.code)}));
}
function hits(u:Unit,group:{hits:{start:number;end:number;declaration:boolean}[]}):Hit[]{return group.hits.map(h=>({...h,uri:u.doc.uri,start:u.offset(h.start),end:u.offset(h.end)}));}
// 결과는 현재 워크스페이스의 명시적 include 연결 안에서만 합칩니다.
export async function scriptTarget(doc:v.TextDocument,position:v.Position):Promise<Target|undefined>{
 if(doc.uri.scheme!=='file'&&doc.languageId!=='xfdl')return;
 if(doc.languageId==='xfdl'&&lint(doc.getText()).some(d=>d.code==='xml'))return {name:'',hits:[],safe:false,conflicts:new Set()};
 let initial:Unit[];try{initial=units(doc);}catch{return;}
 const offset=doc.offsetAt(position);const localUnit=initial.find(u=>offset>=u.offset(0)&&offset<=u.offset(u.code.length));
 if(localUnit?.analysis.blocked.some(h=>offset>=localUnit.offset(h.start)&&offset<=localUnit.offset(h.end)))return {name:'',hits:[],safe:false,conflicts:new Set()};
 if(localUnit){const local=localUnit.analysis.locals.find(g=>hits(localUnit,g).some(h=>offset>=h.start&&offset<=h.end));if(local&&!local.topLevel)return {...local,hits:hits(localUnit,local),sources:[{uri:doc.uri,text:localUnit.text,version:localUnit.version}]};}
 if(doc.uri.scheme!=='file'){
  if(!localUnit)return;const local=localUnit.analysis.locals.find(g=>hits(localUnit,g).some(h=>offset>=h.start&&offset<=h.end));return local?{...local,hits:hits(localUnit,local),sources:[{uri:doc.uri,text:localUnit.text,version:localUnit.version}]}:undefined;
 }
 const resolver=await includeResolver(doc);const files:string[]=[];let scanComplete=true;
 const scan=(folder:string)=>{for(const e of fs.readdirSync(folder,{withFileTypes:true})){if(files.length>=500){scanComplete=false;return;}if(e.isSymbolicLink())continue;if(e.isDirectory()){if(!['node_modules','.git','artifacts','dist'].includes(e.name))scan(path.join(folder,e.name));}else if(/\.(?:xfdl|xjs)$/.test(e.name))files.push(path.join(folder,e.name));}};
 if(v.workspace.getWorkspaceFolder(doc.uri))scan(resolver.root);else files.push(doc.uri.fsPath);
 if(!files.includes(doc.uri.fsPath))files.push(doc.uri.fsPath);
 const docs: v.TextDocument[]=[];for(const f of files)docs.push(same(v.Uri.file(f),doc.uri)?doc:await v.workspace.openTextDocument(v.Uri.file(f)));
 const candidates:Target[]=[];let parseSafe=true,ambiguous=false;
 for(const source of docs){let sourceUnits:Unit[];try{sourceUnits=units(source);}catch{parseSafe=false;continue;}
 const forms=[...new Set(sourceUnits.map(u=>u.form))];for(const form of forms){
  const graph=sourceUnits.filter(u=>u.form===form),seen=new Set([physical(source.uri.fsPath)]);let invalid=resolver.invalid;
  for(let i=0;i<graph.length;i++){if(graph.length>64){invalid=true;break;}const u=graph[i];for(const directive of includeDirectives(u.code)){if((u.depth??0)>=16){invalid=true;continue;}const f=resolver.resolve(u.doc.uri.fsPath,directive.path);if(!f||seen.has(f)){invalid=true;continue;}seen.add(f);try{const child=await v.workspace.openTextDocument(v.Uri.file(f));graph.push(...units(child).map(child=>({...child,depth:(u.depth??0)+1})));}catch{invalid=true;}}}
  if(!graph.some(u=>same(u.doc.uri,doc.uri)))continue;if(invalid){parseSafe=false;if(same(source.uri,doc.uri))ambiguous=true;continue;}
  const groups=new Map<string,Target>();const add=(name:string,list:Hit[],safe:boolean,conflicts:Set<string>)=>{let g=groups.get(name);if(!g){g={name,hits:[],safe:true,conflicts:new Set()};groups.set(name,g);}g.hits.push(...list);g.safe&&=safe;for(const c of conflicts)g.conflicts.add(c);};
  for(const u of graph){for(const g of u.analysis.members)add('this.'+g.name,hits(u,g),g.safe,g.conflicts);for(const g of u.analysis.locals.filter(g=>g.topLevel))add(g.name,hits(u,g),g.safe,g.conflicts);}
  for(const u of graph)for(const ref of u.analysis.unbound){const g=groups.get(ref.name);if(g)g.hits.push({uri:u.doc.uri,start:u.offset(ref.start),end:u.offset(ref.end),declaration:false});}
  if(source.languageId==='xfdl')for(const s of symbols(sourceUnits[0].text).filter(s=>s.scope===form&&s.kind!=='Column')){
   const xmlRefs=s.refs.filter(r=>!scripts(sourceUnits[0].text).some(script=>script.contains(r.start)));const g=groups.get('this.'+s.name);if(s.kind==='Handler'){if(g)for(const r of xmlRefs)if(!g.hits.some(h=>same(h.uri,source.uri)&&h.start===r.start))g.hits.push({uri:source.uri,...r,declaration:false});continue;}
   add('this.'+s.name,[{uri:source.uri,start:s.start,end:s.end,declaration:true},...xmlRefs.map(r=>({uri:source.uri,...r,declaration:false}))],true,new Set());
  }
  for(const [name,g]of groups){g.hits=[...new Map(g.hits.map(h=>[key(h),h])).values()];if(g.hits.filter(h=>h.declaration).length!==1){if(g.hits.some(h=>same(h.uri,doc.uri)&&offset>=h.start&&offset<=h.end))ambiguous=true;continue;}
   if(!g.hits.some(h=>same(h.uri,doc.uri)&&offset>=h.start&&offset<=h.end))continue;
   g.name=name.replace(/^this\./,'');g.safe&&=!invalid&&scanComplete&&graph.every(u=>!u.analysis.unsafe);if(source.languageId==='xfdl'&&nodes(sourceUnits[0].text).some(n=>n.name==='Script'&&n.parent?.start===form&&!graph.some(u=>same(u.doc.uri,source.uri)&&u.elementStart===n.start)))g.safe=false;
   for(const n of groups.keys())if(n!==name)g.conflicts.add(n.replace(/^this\./,''));for(const u of graph)for(const ref of u.analysis.unbound)if(ref.name!==g.name)g.conflicts.add(ref.name);
   // 미해석 XML 속성, 인코딩된 식별자와 동적 표현식은 부분 rename을 허용하지 않습니다.
   for(const u of graph){if(u.doc.languageId!=='xfdl')continue;const text=u.text;for(const n of nodes(text))for(const a of Object.values(n.attrs)){if(/\bexpr:/.test(a.value)||(a.value===g.name&&!g.hits.some(h=>same(h.uri,u.doc.uri)&&h.start===a.start&&h.end===a.end)))g.safe=false;}for(const h of g.hits.filter(h=>same(h.uri,u.doc.uri)))if(text.slice(h.start,h.end)!==g.name)g.safe=false;}
   g.sources=graph.map(u=>({uri:u.doc.uri,text:u.text,version:u.version}));candidates.push(g);
  }
 }}
 if(ambiguous)return {name:'',hits:[],safe:false,conflicts:new Set()};if(!candidates.length)return;
 const declaration=candidates[0].hits.find(h=>h.declaration)!;
 if(candidates.some(c=>key(c.hits.find(h=>h.declaration)!)!==key(declaration)))return;
 return {sources:candidates.flatMap(c=>c.sources??[]),name:candidates[0].name,hits:[...new Map(candidates.flatMap(c=>c.hits).map(h=>[key(h),h])).values()],safe:parseSafe&&candidates.every(c=>c.safe),conflicts:new Set(candidates.flatMap(c=>[...c.conflicts]))};
}
export async function scriptRename(doc:v.TextDocument,p:v.Position,name:string){
 const target=await scriptTarget(doc,p);if(!target)return;
 if(!target.safe||!/^[$A-Za-z_][$\w]*$/.test(name)||target.conflicts.has(name)||['eval','arguments'].includes(name))throw Error('정적 범위와 모든 참조를 확인할 수 없어 이름 변경을 거부합니다.');
 try{parseScriptAst('let '+name+';');}catch{throw Error('유효한 식별자가 필요합니다.');}
 const opened=new Map<string,v.TextDocument>();for(const source of target.sources??[]){const d=await v.workspace.openTextDocument(source.uri);opened.set(source.uri.toString(),d);if(d.getText()!==source.text||d.version!==source.version)throw Error('Document changed during analysis; retry rename.');}
 const edit=new v.WorkspaceEdit();for(const h of target.hits){const d=opened.get(h.uri.toString())!;edit.replace(h.uri,new v.Range(d.positionAt(h.start),d.positionAt(h.end)),name);}return edit;
}
export async function scriptLocations(target:Target|undefined,declarationsOnly=false,includeDeclaration=true){if(!target)return [];return Promise.all(target.hits.filter(h=>declarationsOnly?h.declaration:includeDeclaration||!h.declaration).map(async h=>{const d=await v.workspace.openTextDocument(h.uri);return new v.Location(h.uri,new v.Range(d.positionAt(h.start),d.positionAt(h.end)));}));}
