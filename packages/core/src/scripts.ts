import {nodes,lint} from './index';
// 모든 소비자는 같은 지원 영역과 정확한 UTF-16 경계만 사용합니다.
export function scripts(text:string){
 return nodes(text).filter(n=>n.name==='Script'&&n.parent?.name==='Form'&&(!n.attrs.type||n.attrs.type.value==='xscript5.1')).flatMap(n=>{
 const raw=text.slice(n.end,n.closeStart??text.length);let start=n.end,end=n.closeStart??text.length,complete=n.closeStart!==undefined,cdata=false;
 const opening=/^\s*<!\[CDATA\[/.exec(raw);
 if(opening){cdata=true;start+=opening[0].length;const close=text.indexOf(']]>',start);if(close>=0&&close<=end){if(text.slice(close+3,end).trim())return [];end=close;}else complete=false;}
 const body=text.slice(start,end);if(!cdata&&body.includes('<'))return [];
 let code='';const forward=new Map<number,number>([[0,start]]),reverse=new Map<number,number>([[start,0]]);
 for(let i=0;i<body.length;){
 const entity=!cdata&&body[i]==='&'?/^&(?:lt|gt|amp|quot|apos|#\d+|#x[\da-fA-F]+);/.exec(body.slice(i)):null;
 if(!cdata&&body[i]==='&'&&!entity)return [];
 let value=body[i],length=1;
 if(entity){length=entity[0].length;const key=entity[0].slice(1,-1);const named:Record<string,string>={lt:'<',gt:'>',amp:'&',quot:'"',apos:"'"};try{value=key[0]==='#'?String.fromCodePoint(parseInt(key.slice(key[1]==='x'?2:1),key[1]==='x'?16:10)):named[key];}catch{return [];}}
 // 엔티티 내부나 surrogate pair 중간은 편집 가능한 경계로 만들지 않습니다.
 if(!entity&&body.charCodeAt(i)>=0xd800&&body.charCodeAt(i)<=0xdbff&&body.charCodeAt(i+1)>=0xdc00&&body.charCodeAt(i+1)<=0xdfff){value=body.slice(i,i+2);length=2;}
 code+=value;i+=length;forward.set(code.length,start+i);reverse.set(start+i,code.length);
 }
 return [{code,start,end,complete,cdata,elementStart:n.start,
 offset:(position:number)=>{const raw=forward.get(position);if(raw===undefined)throw new RangeError('매핑할 수 없는 스크립트 경계');return raw;},
 decodedOffset:(position:number)=>reverse.get(position),
 contains:(position:number)=>position>=start&&position<end,
 encode:(candidate:string)=>cdata?candidate:candidate.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}];
 });
}
export function scriptAt(text:string,offset:number){return scripts(text).find(s=>s.contains(offset)||(!s.complete&&offset===s.end));}

export function refactorScriptToCdata(text:string,position:number){
 if(lint(text).some(d=>d.code==='xml'))return undefined;
 const script=scriptAt(text,position);
 if(!script||!script.complete||script.cdata||script.code.includes(']]>')||script.code.includes('\r'))return undefined;
 // XML 표현만 변경하고 디코딩된 스크립트 문자열은 그대로 둡니다.
 return {start:script.start,end:script.end,text:'<![CDATA['+script.code+']]>'};
}

export function includeDirectives(code:string){return [...code.matchAll(/^\s*include\s+(["'])([^"'\r\n]+)\1\s*;?[^\S\r\n]*$/gm)].map(m=>({path:m[2],start:m.index!+m[0].indexOf(m[1])+1,end:m.index!+m[0].lastIndexOf(m[1])}));}
export function parseScriptAst(code:string){
 const masked=code.replace(/^\s*include\s+(["'])([^"'\r\n]+)\1\s*;?[^\S\r\n]*$/gm,m=>m.replace(/[^\r\n]/g,' '));
 const parsers=require('prettier/plugins/babel').parsers;try{return parsers.babel.parse(masked,{});}catch{return parsers['babel-ts'].parse(masked,{});}
}
