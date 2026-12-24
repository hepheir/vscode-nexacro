import * as vscode from 'vscode';
import path from 'node:path';
import {LanguageClient,TransportKind} from 'vscode-languageclient/node';
let client:LanguageClient|undefined;let lifecycle:vscode.LogOutputChannel|undefined;
export async function activate(context:vscode.ExtensionContext){
 const log=vscode.window.createOutputChannel('Nexacro Syntax',{log:true});context.subscriptions.push(log);lifecycle=log;
 const trace=vscode.window.createOutputChannel('Nexacro Syntax LSP Trace',{log:true});context.subscriptions.push(trace);
 log.info('LSP client starting');
 const watcher=vscode.workspace.createFileSystemWatcher('**/nexacro-syntax.json');context.subscriptions.push(watcher);
 client=new LanguageClient('nexacro','Nexacro Syntax',{module:path.join(context.extensionPath,'dist/server.cjs'),transport:TransportKind.ipc},{documentSelector:[{language:'xfdl'},{language:'nexacro-xjs'}],outputChannel:log,traceOutputChannel:trace,synchronize:{configurationSection:'nexacro',fileEvents:watcher}});
 context.subscriptions.push({dispose(){void client?.stop();}},vscode.commands.registerCommand('nexacro.stopLanguageServer',async()=>{await client?.stop();log.info('LSP client stopped');}),vscode.commands.registerCommand('nexacro.restartLanguageServer',async()=>{await client?.stop();log.info('LSP client stopped');await client?.start();log.info('LSP client ready');}));
 client.onNotification('nexacro/log',(entry:{level:string;event:string})=>{if(entry.level==='debug')log.debug(entry.event);});
 try{await client.start();log.info('LSP client ready');}catch{log.error('LSP client startup failed');throw Error('Nexacro language server startup failed');}
}
export async function deactivate(){if(client){await client.stop();lifecycle?.info('LSP client stopped');client=undefined;}}
