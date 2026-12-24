import fs from 'node:fs';
import path from 'node:path';
import {URI} from 'vscode-uri';
import {TextDocument} from 'vscode-languageserver-textdocument';
export const providers:Record<string,{selector:any;provider:any}[]>={};
export let documentLookup:(uri:string)=>TextDocument|undefined=()=>undefined;
export let roots:string[]=[];
export function configure(lookup:typeof documentLookup,folders:string[]){documentLookup=lookup;roots=folders;}
export const Uri={file:URI.file,parse:URI.parse};
export class Range {start:any;end:any;constructor(a:any,b:any,c?:number,d?:number){this.start=typeof a==='number'?{line:a,character:b}:a;this.end=typeof a==='number'?{line:c,character:d}:b;}}
export class Location {constructor(public uri:any,public range:any){}}
export class Hover {constructor(public contents:any){}}
export class WorkspaceEdit {changes:Record<string,any[]>={};replace(uri:any,range:any,newText:string){(this.changes[uri.toString()]??=[]).push({range,newText});}}
export class CompletionItem {constructor(public label:string,public kind:number){}}
export const CompletionItemKind={Variable:6};
export const CodeActionKind={RefactorRewrite:'refactor.rewrite'};
export class CodeAction {edit?:WorkspaceEdit;constructor(public title:string,public kind:string){}}
export class RelativePattern {constructor(public base:any,public pattern:string){}}
export function canonical(file:string){try{return fs.realpathSync(file);}catch{return path.resolve(file);}}
export function document(uri:string){const text=documentLookup(uri)??TextDocument.create(uri,uri.endsWith('.xjs')?'nexacro-xjs':'xfdl',0,fs.readFileSync(URI.parse(uri).fsPath,'utf8'));return {uri:URI.parse(text.uri),languageId:text.languageId,version:text.version,getText:()=>text.getText(),positionAt:(n:number)=>text.positionAt(n),offsetAt:(p:any)=>text.offsetAt(p)};}
export const workspace={getWorkspaceFolder:(uri:any)=>{const root=roots.find(r=>uri.scheme==='file'&&(canonical(uri.fsPath)===canonical(URI.parse(r).fsPath)||canonical(uri.fsPath).startsWith(canonical(URI.parse(r).fsPath)+path.sep)));return root?{uri:URI.parse(root)}:undefined;},openTextDocument:async(uri:any)=>document(typeof uri==='string'?uri:uri.toString()),findFiles:async(pattern:RelativePattern,_exclude:any,max:number)=>{const folder=pattern.base.uri.fsPath;return fs.readdirSync(folder).filter(f=>f.endsWith('.xprj')).slice(0,max).map(f=>URI.file(path.join(folder,f)));}};
function register(name:string){return(selector:any,provider:any)=>{(providers[name]??=[]).push({selector,provider});return {dispose(){}};};}
export const languages={registerDefinitionProvider:register('definition'),registerHoverProvider:register('hover'),registerReferenceProvider:register('references'),registerRenameProvider:register('rename'),registerCodeActionsProvider:register('actions'),registerCompletionItemProvider:register('completion'),registerDocumentFormattingEditProvider:register('format')};
export function provider(kind:string,language:string){return providers[kind]?.find(x=>(typeof x.selector==='string'?x.selector:x.selector.language)===language)?.provider;}
export function serialize(value:any):any {if(value instanceof URI)return value.toString();if(Array.isArray(value))return value.map(serialize);if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).filter(([,v])=>v!==undefined).map(([k,v])=>[k,serialize(v)]));return value;}
export const TextEdit={replace:(range:any,newText:string)=>({range,newText})};
