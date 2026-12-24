import {scripts,scriptAt,parseScriptAst} from './scripts';
import {nodes, lint, type Edit} from './index';
type Span={start:number;end:number};
type Symbol=Span&{name:string;kind:string;scope:number;dataset?:string;refs:Span[]};
function model(text:string){
 const all=nodes(text);
 // XML 속성의 값은 디코딩하되 진단/탐색의 원문 span은 유지합니다.
 for(const n of all)for(const a of Object.values(n.attrs))a.value=a.value.replace(/&(?:lt|gt|amp|quot|apos|#\d+|#x[\da-fA-F]+);/g,e=>{const k=e.slice(1,-1);const named:Record<string,string>={lt:'<',gt:'>',amp:'&',quot:'"',apos:"'"};try{return k[0]==='#'?String.fromCodePoint(parseInt(k.slice(k[1]==='x'?2:1),k[1]==='x'?16:10)):named[k];}catch{return e;}});
 const scopes=all.filter(n=>['Form','Div','Tabpage'].includes(n.name));
 const scopeAt=(offset:number)=>scopes.filter(n=>n.start<=offset&&(n.closeEnd??text.length)>offset).at(-1)?.start??-1;
 const result:Symbol[]=[];
 for(const n of all){const a=n.attrs.id;if(!a||!['Dataset','Column','Button','Edit','Static','Grid','Combo','CheckBox','Div','Tab','Tabpage'].includes(n.name))continue;let owner=n.parent;while(owner&&owner.name!=='Dataset')owner=owner.parent;result.push({name:a.value,kind:['Dataset','Column'].includes(n.name)?n.name:'Component',start:a.start,end:a.end,scope:scopeAt(['Div','Tabpage'].includes(n.name)?n.start-1:n.start),dataset:owner?.attrs.id?.value,refs:[]});}
 const find=(name:string,kind:string,scope:number,dataset?:string)=>{const matches=result.filter(s=>s.name===name&&s.kind===kind&&s.scope===scope&&(!dataset||s.dataset===dataset));return matches.length===1?matches[0]:undefined;};
 const parsed:{ast:any;base:number;scope:number;offset:(n:number)=>number}[]=[];
 for(const script of scripts(text)){const base=script.start,scope=scopeAt(script.elementStart),offset=script.offset;try{const parser=require('prettier/plugins/babel');const ast=parseScriptAst(script.code);parsed.push({ast,base,scope,offset});for(const statement of ast.program.body){const x=statement.expression;if(x?.type==='AssignmentExpression'&&x.left?.type==='MemberExpression'&&x.left.object.type==='ThisExpression'&&!x.left.computed&&['FunctionExpression','ArrowFunctionExpression'].includes(x.right?.type)){const p=x.left.property;result.push({name:p.name,kind:'Handler',scope,start:offset(p.start),end:offset(p.end),refs:[]});}}}catch{/* 미지원 Nexacro 구문은 탐색하지 않습니다. */}}
 for(const n of all){const scope=scopeAt(n.start);
 if(n.name==='Grid'&&n.attrs.binddataset){const a=n.attrs.binddataset;find(a.value,'Dataset',scope)?.refs.push({start:a.start,end:a.end});}
 if(n.name==='Cell'&&n.attrs.text?.value.startsWith('bind:')){let grid=n.parent;while(grid&&grid.name!=='Grid')grid=grid.parent;const a=n.attrs.text;const ds=grid?.attrs.binddataset?.value;if(ds&&!a.value.includes('&')&&!text.slice(a.start,a.end).includes('&'))find(a.value.slice(5),'Column',scope,ds)?.refs.push({start:a.start+5,end:a.end});}
if(n.name==='BindItem'){for(const key of ['datasetid','columnid','compid']){const a=n.attrs[key];if(!a)continue;find(a.value,key==='datasetid'?'Dataset':key==='compid'?'Component':'Column',scope,key==='columnid'?n.attrs.datasetid?.value:undefined)?.refs.push({start:a.start,end:a.end});}}for(const [key,a] of Object.entries(n.attrs)){if(/^on\w+$/.test(key))find(a.value,'Handler',scope)?.refs.push({start:a.start,end:a.end});}}
 const walk=(x:any,visit:(n:any)=>void,inside=false)=>{if(!x||typeof x!=='object')return;if(inside&&['FunctionExpression','FunctionDeclaration','ArrowFunctionExpression'].includes(x.type))return;const nested=inside||['FunctionExpression','FunctionDeclaration','ArrowFunctionExpression'].includes(x.type);if(typeof x.type==='string')visit(x);for(const [k,value] of Object.entries(x)){if(['loc','extra','comments','tokens'].includes(k))continue;if(Array.isArray(value))value.forEach(v=>walk(v,visit,nested));else if(value&&typeof value==='object')walk(value,visit,nested);}};
 const chainTarget=(expression:any,scope:number):Symbol|undefined=>{
 const parts:string[]=[];let x=expression;while(x?.type==='MemberExpression'&&!x.computed){parts.unshift(x.property.name);x=x.object;}if(x?.type!=='ThisExpression')return undefined;
 let currentScope=scope,last:Symbol|undefined;for(const part of parts){if(part==='form'&&last?.kind==='Component'){const container=all.find(n=>n.attrs.id?.start===last!.start&&['Div','Tabpage'].includes(n.name));if(!container)return undefined;currentScope=container.start;last=undefined;continue;}const candidates=result.filter(s=>s.scope===currentScope&&s.name===part);if(candidates.length!==1)return undefined;last=candidates[0];}return last;
 };
 for(const {ast,base,scope,offset} of parsed)walk(ast,(x:any)=>{
  if(x.type==='MemberExpression'&&!x.computed&&x.object.type==='ThisExpression'){const p=x.property;const target=find(p.name,'Dataset',scope)??find(p.name,'Handler',scope)??find(p.name,'Component',scope);if(target&&target.start!==offset(p.start))target.refs.push({start:offset(p.start),end:offset(p.end)});}
  if(x.type==='MemberExpression'&&!x.computed&&x.object.type==='MemberExpression'){const target=chainTarget(x,scope);if(target)target.refs.push({start:offset(x.property.start),end:offset(x.property.end)});}
  if(x.type==='CallExpression'&&x.callee.type==='MemberExpression'&&!x.callee.computed&&['getColumn','setColumn'].includes(x.callee.property.name)){const object=x.callee.object,arg=x.arguments[1];if(object?.type==='MemberExpression'&&!object.computed&&object.object.type==='ThisExpression'&&arg?.type==='StringLiteral'){find(arg.value,'Column',scope,object.property.name)?.refs.push({start:offset(arg.start+1),end:offset(arg.end-1)});}}
 });
 return {result,scopeAt};
}
export function symbols(text:string){return model(text).result;}
function resolveSymbol(all:Symbol[],offset:number){
 const target=all.find(s=>[s,...s.refs].some(r=>offset>=r.start&&offset<r.end));
 return target&&all.filter(s=>s.scope===target.scope&&s.kind===target.kind&&s.dataset===target.dataset&&s.name===target.name).length===1?target:undefined;
}
export function symbolAt(text:string,offset:number){return resolveSymbol(symbols(text),offset);}
export function renameSymbol(text:string,offset:number,name:string):Edit[]{
 if(lint(text).some(d=>d.code==='xml'))throw Error('XML 오류 문서는 이름 변경할 수 없습니다.');
 if(/(?:id|datasetid|binddataset|columnid)\s*=\s*["'][^"']*&/.test(text))throw Error('인코딩된 속성의 이름 변경은 지원하지 않습니다.');
 const analysis=model(text),target=resolveSymbol(analysis.result,offset),all=nodes(text);
 if(!target||!/^[A-Za-z_]\w*$/.test(name)||all.some(n=>n.attrs.id?.value===name))throw Error('유일한 선언과 충돌 없는 ID가 필요합니다.');
 if(/<Script\b|\b(?:expr|bind):/.test(text))throw Error('스크립트/동적 참조가 있는 문서의 이름 변경은 지원하지 않습니다.');
 const spans=[target,...target.refs];
 // 분석기가 이해하지 못한 속성 참조가 하나라도 있으면 부분 변경을 거부합니다.
 for(const n of all)for(const a of Object.values(n.attrs)){
  if(a.value===target.name&&!spans.some(r=>r.start===a.start&&r.end===a.end))throw Error('분석되지 않은 동일 이름 속성이 있어 이름 변경할 수 없습니다.');
 }
 return spans.map(r=>({start:r.start,end:r.end,text:name}));
}
export function complete(text:string,offset:number){
 const script=scriptAt(text,offset),before=text.slice(0,offset);
 if(!script&&(before.lastIndexOf('<!--')>before.lastIndexOf('-->')||before.lastIndexOf('<![CDATA[')>before.lastIndexOf(']]>')))return [];
 const relative=script?.decodedOffset(offset);
 const member=relative!==undefined&&/\bthis\.([\w]*)$/.test(script!.code.slice(0,relative));
 // XML 속성은 현재 시작 태그 안에서만 제안하고 Script 본문에서는 제외합니다.
 const tagStart=before.lastIndexOf('<'),tag=before.slice(tagStart);
 const attr=!script&&tagStart>before.lastIndexOf('>')&&!/^<[/!?]/.test(tag)?/\b(datasetid|columnid|on\w+)=["'][^"']*$/.exec(tag):null;
 if(!attr&&!member)return [];
 const m=model(text),scope=m.scopeAt(script?.elementStart??offset);
 const kind=attr?(attr[1]==='datasetid'?'Dataset':attr[1]==='columnid'?'Column':'Handler'):undefined;
 return m.result.filter(s=>s.scope===scope&&(!kind||s.kind===kind));
}
