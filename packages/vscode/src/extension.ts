import {logged} from './logging';
import {register} from './language';
import * as vscode from 'vscode';
import {lint,format,resolveConfig} from '../../core/src';
export function activate(context:vscode.ExtensionContext){
 const log=vscode.window.createOutputChannel('Nexacro Syntax',{log:true});
 context.subscriptions.push(log);log.info('Extension activated');
 register(context,log);
 const collection=vscode.languages.createDiagnosticCollection('nexacro');context.subscriptions.push(collection);
 const update=(doc:vscode.TextDocument)=>{if(doc.languageId!=='xfdl')return;try{const diagnostics=lint(doc.getText(),resolveConfig(doc.uri.fsPath));log.debug(`Lint completed: ${diagnostics.length} diagnostics`);collection.set(doc.uri,diagnostics.map(d=>{const result=new vscode.Diagnostic(new vscode.Range(doc.positionAt(d.start),doc.positionAt(d.end)),d.message,vscode.DiagnosticSeverity.Error);result.code=d.code;result.source='nexacro';return result;}));}catch(e){log.error('Lint failed');collection.set(doc.uri,[new vscode.Diagnostic(new vscode.Range(0,0,0,0),String(e))]);}};
 context.subscriptions.push(vscode.workspace.onDidOpenTextDocument(update),vscode.workspace.onDidChangeTextDocument(e=>update(e.document)),vscode.workspace.onDidCloseTextDocument(d=>collection.delete(d.uri)));
 const watcher=vscode.workspace.createFileSystemWatcher('**/nexacro-syntax.json');context.subscriptions.push(watcher);for(const event of [watcher.onDidChange,watcher.onDidCreate,watcher.onDidDelete])context.subscriptions.push(event(()=>vscode.workspace.textDocuments.forEach(update)));
 context.subscriptions.push(vscode.languages.registerDocumentFormattingEditProvider('xfdl',{provideDocumentFormattingEdits(doc){return logged(log,'Format',()=>{const edits=format(doc.getText(),resolveConfig(doc.uri.fsPath));log.info(`Format completed: ${edits.length} edits`);return edits.map(e=>vscode.TextEdit.replace(new vscode.Range(doc.positionAt(e.start),doc.positionAt(e.end)),e.text));});}}));
 vscode.workspace.textDocuments.forEach(update);
}
