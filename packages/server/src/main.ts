import {createConnection,ProposedFeatures,TextDocuments,TextDocumentSyncKind,ResponseError,ErrorCodes} from 'vscode-languageserver/node';
import {TextDocument} from 'vscode-languageserver-textdocument';
import {URI} from 'vscode-uri';
import {lint,formatReport,resolveConfig} from '../../core/src';
import {register} from '../../vscode/src/language';
import {registerXjs} from '../../vscode/src/xjs';
import {configure,document,provider,serialize,canonical} from './bridge';
let versionedEdits=false;
const connection=createConnection(ProposedFeatures.all),documents=new TextDocuments(TextDocument);
const log={info:(s:string)=>connection.console.info(s),debug:(_s:string)=>{},warn:(s:string)=>connection.console.warn(s),error:(s:string)=>connection.console.error(s)};
const context={subscriptions:[] as any[]};
register(context as any,log as any);registerXjs(context as any);
connection.onInitialize(params=>{versionedEdits=!!params.capabilities.workspace?.workspaceEdit?.documentChanges;configure(uri=>documents.get(uri)??documents.all().find(d=>URI.parse(d.uri).scheme==='file'&&URI.parse(uri).scheme==='file'&&canonical(URI.parse(d.uri).fsPath)===canonical(URI.parse(uri).fsPath)),params.workspaceFolders?.map(f=>f.uri)??(params.rootUri?[params.rootUri]:[]));return {capabilities:{textDocumentSync:TextDocumentSyncKind.Incremental,documentFormattingProvider:true,definitionProvider:true,referencesProvider:true,renameProvider:true,hoverProvider:true,codeActionProvider:{codeActionKinds:['refactor.rewrite']},completionProvider:{triggerCharacters:['.','"',"'"]}}};});
connection.onInitialized(()=>log.info('LSP server ready'));
async function request(kind:string,uri:string,run:(p:any,d:any)=>any){const d=document(uri);const p=provider(kind,d.languageId);try{let result=serialize(await run(p,d));if(kind==='rename'&&versionedEdits&&result?.changes){result={documentChanges:Object.entries(result.changes).map(([uri,edits])=>({textDocument:{uri,version:documents.get(uri)?.version??null},edits}))};}if(kind==='completion')connection.sendNotification('nexacro/log',{level:'debug',event:'LSP completion completed'});else log.info(`LSP ${kind} completed`);return result;}catch{log.error(`LSP ${kind} failed`);throw new ResponseError(ErrorCodes.InternalError,`${kind} failed`);}}
connection.onDefinition(p=>request('definition',p.textDocument.uri,(x,d)=>x?.provideDefinition(d,p.position)));
connection.onReferences(p=>request('references',p.textDocument.uri,(x,d)=>x?.provideReferences(d,p.position,p.context)??[]));
connection.onHover(p=>request('hover',p.textDocument.uri,(x,d)=>{const h=x?.provideHover(d,p.position);return h?{contents:{kind:'plaintext',value:h.contents}}:null;}));
connection.onRenameRequest(p=>request('rename',p.textDocument.uri,(x,d)=>x?.provideRenameEdits(d,p.position,p.newName)));
connection.onCompletion(p=>request('completion',p.textDocument.uri,(x,d)=>x?.provideCompletionItems(d,p.position)??[]));
connection.onCodeAction(p=>request('actions',p.textDocument.uri,(x,d)=>x?.provideCodeActions(d,p.range)??[]));
connection.onDocumentFormatting(p=>request('format',p.textDocument.uri,(x,d)=>{if(d.languageId==='nexacro-xjs')return x?.provideDocumentFormattingEdits(d)??[];const r=formatReport(d.getText(),resolveConfig(URI.parse(p.textDocument.uri).fsPath));log.info(`Format completed: ${r.edits.length} edits; ${r.status}`);if(r.reasons.length)log.warn(r.reasons.join('; '));return r.edits.map(e=>({range:{start:d.positionAt(e.start),end:d.positionAt(e.end)},newText:e.text}));}));
function validate(doc:TextDocument){try{const diagnostics=doc.languageId==='xfdl'?lint(doc.getText(),resolveConfig(URI.parse(doc.uri).fsPath)).map(d=>({range:{start:doc.positionAt(d.start),end:doc.positionAt(d.end)},message:d.message,code:d.code,severity:1 as const,source:'nexacro'})):[];connection.sendDiagnostics({uri:doc.uri,version:doc.version,diagnostics});}catch{log.error('LSP lint failed');connection.sendDiagnostics({uri:doc.uri,version:doc.version,diagnostics:[{range:{start:{line:0,character:0},end:{line:0,character:0}},message:'Configuration or lint failed',severity:1 as const,source:'nexacro'}]});}}
connection.onDidChangeWatchedFiles(()=>documents.all().forEach(validate));
connection.onDidChangeConfiguration(()=>documents.all().forEach(validate));
documents.onDidChangeContent(e=>validate(e.document));documents.onDidClose(e=>connection.sendDiagnostics({uri:e.document.uri,diagnostics:[]}));
let shutdown=false;connection.onExit(()=>{connection.dispose();process.exit(shutdown?0:1);});
connection.onShutdown(()=>{shutdown=true;log.info('LSP server shutdown');for(const item of context.subscriptions)item.dispose();});documents.listen(connection);connection.listen();
