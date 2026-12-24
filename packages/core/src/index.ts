import {scripts,includeDirectives} from './scripts';
import { format as formatScript } from '@prettier/sync';
import { XMLValidator } from 'fast-xml-parser';
import fs from 'node:fs';
import path from 'node:path';
export type Diagnostic = {code:string; message:string; start:number; end:number};
export type Config = {indent:number};
export const defaults:Config = {indent:2};
export function resolveConfig(file:string):Config {
  let dir=path.dirname(path.resolve(file));
  for (;;) {
    const name=path.join(dir,'nexacro-syntax.json');
    if(fs.existsSync(name)) {
      const value=JSON.parse(fs.readFileSync(name,'utf8'));
      if(!value || typeof value!=='object' || Array.isArray(value) || Object.keys(value).some(k=>k!=='indent') || (value.indent!==undefined && (!Number.isInteger(value.indent)||value.indent<1||value.indent>8))) throw Error('잘못된 nexacro-syntax.json 설정');
      return {...defaults,...value};
    }
    const parent=path.dirname(dir); if(parent===dir)return {...defaults}; dir=parent;
  }
}
type Node={name:string;start:number;end:number;closeEnd?:number;closeStart?:number;attrs:Record<string,{value:string;start:number;end:number}>;parent?:Node};
// XML 유효성은 라이브러리가 검사하고, 아래 스캐너는 원문 범위만 추출합니다.
export function nodes(text:string):Node[] {
 const result:Node[]=[];const stack:Node[]=[];
 const tokens=/<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<!DOCTYPE[\s\S]*?>|<\/?[A-Za-z_][\w:.-]*(?:[^>"']|"[^"]*"|'[^']*')*>/g;
 for(const m of text.matchAll(tokens)) {
  const raw=m[0];if(raw.startsWith('<!')||raw.startsWith('<?'))continue;
  if(raw.startsWith('</')){const n=stack.pop();if(n){n.closeEnd=m.index!+raw.length;n.closeStart=m.index!;}continue;}
  const name=/^<([^\s/>]+)/.exec(raw)![1]; const attrs:Node['attrs']={};
  for(const a of raw.matchAll(/([^\s=<>]+)\s*=\s*(["'])(.*?)\2/gs)) {const start=m.index!+a.index!+a[0].indexOf(a[2])+1;attrs[a[1]]={value:a[3],start,end:start+a[3].length};}
  const n:Node={name,start:m.index!,end:m.index!+raw.length,attrs,parent:stack.at(-1)};result.push(n);if(!raw.endsWith('/>'))stack.push(n);
 }
 return result;
}
export function lint(text:string,_config:Config=defaults):Diagnostic[] {
 const valid=XMLValidator.validate(text);if(valid!==true){const lines=text.split('\n');let start=0;for(let i=0;i<valid.err.line-1;i++)start+=(lines[i]?.length??0)+1;start+=Math.max(0,valid.err.col-1);return [{code:'xml',message:valid.err.msg,start:Math.min(start,text.length),end:Math.min(start+1,text.length)}];}
 const all=nodes(text),out:Diagnostic[]=[];
 const add=(code:string,message:string,n:Node,key?:string)=>{const a=key?n.attrs[key]:undefined;out.push({code,message,start:a?.start??n.start,end:a?.end??n.end});};
 if(all[0]?.name!=='FDL') {if(all[0])add('xfdl-root','루트 요소는 FDL이어야 합니다.',all[0]);return out;}
 if(!all.some(n=>n.name==='Form'))add('xfdl-form','Form 선언이 필요합니다.',all[0]);
 const scope=(n:Node):Node|undefined=>{let p=n.parent;while(p && !['Form','Dataset','Div','Tabpage'].includes(p.name))p=p.parent;return p;};
 const ids=new Map<Node|undefined,Set<string>>();
 for(const n of all){const id=n.attrs.id?.value;if(!id)continue;const owner=scope(n);const set=ids.get(owner)??new Set();if(set.has(id))add('duplicate-id',`같은 범위의 중복 ID: ${id}`,n,'id');set.add(id);ids.set(owner,set);}
 for(const n of all.filter(n=>n.name==='BindItem')) {
  const ref=n.attrs.datasetid?.value,col=n.attrs.columnid?.value;if(!ref||!col||!/^[\p{L}\p{N}_]+$/u.test(ref)||!/^[\p{L}\p{N}_]+$/u.test(col))continue;
  const ds=all.find(d=>d.name==='Dataset'&&d.attrs.id?.value===ref&&scope(d)===scope(n));
  // 외부 Dataset과 구별할 수 없는 참조는 확정 오류로 만들지 않습니다.
  if(!ds)continue;
  const has=all.some(c=>c.name==='Column'&&c.attrs.id?.value===col&&scope(c)===ds);
  if(!has)add('bind-column',`Dataset ${ref}에 컬럼 ${col}이 없습니다.`,n,'columnid');
 }
 return out.sort((a,b)=>a.start-b.start);
}
export type Edit={start:number;end:number;text:string};
export function format(text:string,config:Config=defaults):Edit[] {
 if(lint(text,config).some(d=>d.code==='xml'))throw Error('XML 오류로 포맷할 수 없습니다.');
 const xml=applyEdits(text,formatXml(text,config));
 const intermediate=applyEdits(xml,formatCdataPlacement(xml));
 // XML 들여쓰기로 이동한 본문 위치는 중간 문자열을 다시 분석하여 얻습니다.
 const output=applyEdits(intermediate,formatScripts(intermediate,config));
 return output===text?[]:[{start:0,end:text.length,text:output}];
}
function formatCdataPlacement(text:string):Edit[]{
 const edits:Edit[]=[],all=nodes(text),eol=text.includes('\r\n')?'\r\n':'\n';
 for(const script of scripts(text).filter(s=>s.cdata&&s.complete)){
  const element=all.find(n=>n.start===script.elementStart)!;let preserve=false;
  for(let n:Node|undefined=element;n;n=n.parent)if(n.attrs['xml:space']?.value==='preserve')preserve=true;
  if(preserve)continue;
  const gap=text.slice(element.end,script.start),match=/^\s*<!\[CDATA\[$/.exec(gap);
  if(!match)continue;
  const marker=script.start-9;if(marker!==element.end)edits.push({start:element.end,end:marker,text:''});
  if(!/^\r?\n/.test(script.code))edits.push({start:script.start,end:script.start,text:eol});
 }
 return edits;
}
function maskedXml(text:string){
 let masked=text;for(const script of [...scripts(text)].reverse())masked=masked.slice(0,script.start)+masked.slice(script.start,script.end).replace(/[^\r\n]/g,' ')+masked.slice(script.end);
 return masked.replace(/<!\[CDATA\[[\s\S]*?\]\]>|<!--[\s\S]*?-->/g,m=>m.replace(/[^\r\n]/g,' '));
}
function formatXml(text:string,config:Config):Edit[] {
 if(lint(text,config).some(d=>d.code==='xml'))throw Error('XML 오류로 포맷할 수 없습니다.');
 // 문자열/CDATA/텍스트 노드는 그대로 보존하고 요소 사이의 줄 들여쓰기만 정리합니다.
 const stripped=maskedXml(text);
 const mixed=new Set<Node>();
 const mixedNodes=nodes(text);for(const m of stripped.matchAll(/>([^<]+)</g)){if(!m[1].trim())continue;const at=m.index!+1;const owner=mixedNodes.filter(n=>n.end<=at&&(n.closeStart??-1)>=at+m[1].length).at(-1);if(owner)mixed.add(owner);}
 const all=nodes(text),edits:Edit[]=[];
 const protectedRanges=[...text.matchAll(/<!\[CDATA\[[\s\S]*?\]\]>|<!--[\s\S]*?-->/g)].map(m=>[m.index!,m.index!+m[0].length]);
 for(const m of text.matchAll(/(^|\r?\n)([ \t]*)(?=<\/?[A-Za-z_])/g)) {
  const start=m.index!+m[1].length,end=start+m[2].length;

  if(protectedRanges.some(([a,b])=>start>=a&&start<b))continue;
  const preceding=text.slice(0,start);const last=preceding.lastIndexOf('>');
  if(last<0||preceding.slice(last+1).trim())continue;
  // 혼합 콘텐츠의 공백은 의미를 가질 수 있으므로 해당 부모는 건너뜁니다.
  const next=all.find(n=>n.start===end);let parent=next?.parent;
  const closing=all.find(n=>n.closeStart===end);
  if(!next&&!closing)continue;
  if(closing)parent=closing.parent;
  let protectedText=false;for(let p=closing??parent;p;p=p.parent)if([...mixed].some(n=>n.start===p!.start))protectedText=true;
  for(let p=closing??next??parent;p;p=p.parent)if(p.attrs['xml:space']?.value==='preserve')protectedText=true;
  if(protectedText)continue;
  if(parent && !['FDL','Form','Layouts','Layout','Objects','Bind','Dataset','ColumnInfo','Rows','Row'].includes(parent.name))continue;
  let depth=0;for(let p=parent;p;p=p.parent)depth++;
  const value=' '.repeat(depth*config.indent);if(value!==m[2])edits.push({start,end,text:value});
 }
 return edits;
}
function formatScripts(text:string,config:Config):Edit[] {
 const edits:Edit[]=[],all=nodes(text);
 for(const script of scripts(text)) {
  let preserve=false;for(let n=all.find(n=>n.start===script.elementStart);n;n=n.parent)if(n.attrs['xml:space']?.value==='preserve')preserve=true;
  if(preserve)continue;
  if(!script.complete||includeDirectives(script.code).length)continue;
  const original=script.code,start=script.start;
  try {
   const formatted=formatScript(original,{parser:'babel',tabWidth:config.indent,endOfLine:text.includes('\r\n')?'crlf':'lf'});
   const candidate=(script.cdata?(text.includes('\r\n')?'\r\n':'\n'):'')+formatted;
   // 포맷 전후 AST의 의미와 literal 값을 확인합니다. 미지원 구문은 원문 보존합니다.
   const parser=require('prettier/plugins/babel');
   const clean=(value:unknown):unknown=>Array.isArray(value)?value.map(clean):value && typeof value==='object'?Object.fromEntries(Object.entries(value).filter(([key])=>!['start','end','loc','range','extra','tokens','comments','leadingComments','trailingComments','innerComments','__contentEnd'].includes(key)).map(([k,v])=>[k,clean(v)])):value;
   const ast=(code:string)=>clean(parser.parsers.babel.parse(code,{}));
   if(!candidate.includes(']]>') && JSON.stringify(ast(original))===JSON.stringify(ast(candidate)) && candidate!==original)edits.push({start,end:script.end,text:script.encode(candidate)});
  } catch { /* Nexacro 전용 또는 파싱 불가 구문은 그대로 보존합니다. */ }
 }
 return edits;
}
export function applyEdits(text:string,edits:Edit[]):string {for(const e of [...edits].sort((a,b)=>b.start-a.start))text=text.slice(0,e.start)+e.text+text.slice(e.end);return text;}

export {symbols,symbolAt,renameSymbol,complete} from './language-model';

export {scripts,scriptAt,refactorScriptToCdata,includeDirectives,parseScriptAst} from './scripts';

export function formatReport(text:string,config:Config=defaults){
 const edits=format(text,config);const reasons:string[]=[];
 const supported=new Set(scripts(text).map(s=>s.elementStart));if(nodes(text).some(n=>n.name==='Script'&&!supported.has(n.start)))reasons.push('unsupported or incomplete Script');
 const stripped=maskedXml(text);
 if(/>[^<]*[^\s<][^<]*</.test(stripped))reasons.push('XML text content protected');
 for(const script of scripts(text)){if(includeDirectives(script.code).length)reasons.push('include Script formatting protected');try{require('prettier/plugins/babel').parsers.babel.parse(script.code,{});}catch{reasons.push('Script syntax unsupported');}}
 return {edits,status:edits.length?'changed':reasons.length?'protected':'unchanged',reasons};
}

export {scriptBindings} from './script-symbols';
