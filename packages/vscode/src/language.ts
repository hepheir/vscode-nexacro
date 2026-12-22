import {logged} from './logging';
import * as v from 'vscode';
import {symbols,symbolAt,renameSymbol,complete,refactorScriptToCdata} from '../../core/src';
export function register(context:v.ExtensionContext,log:v.LogOutputChannel){
 const lookup=(d:v.TextDocument,p:v.Position)=>{const text=d.getText(),offset=d.offsetAt(p);return symbolAt(text,offset)??(offset>0&&/[\w$]/.test(text[offset-1])?symbolAt(text,offset-1):undefined);};
 const range=(d:v.TextDocument,s:{start:number;end:number})=>new v.Range(d.positionAt(s.start),d.positionAt(s.end));
 context.subscriptions.push(v.languages.registerDefinitionProvider('xfdl',{provideDefinition(d,p){const s=lookup(d,p);return s?new v.Location(d.uri,range(d,s)):undefined;}}));
 context.subscriptions.push(v.languages.registerHoverProvider('xfdl',{provideHover(d,p){const s=lookup(d,p);return s?new v.Hover(`${s.kind}: ${s.name}`):undefined;}}));
 context.subscriptions.push(v.languages.registerReferenceProvider('xfdl',{provideReferences(d,p,c){return logged(log,'References',()=>{const s=lookup(d,p);return s?[...(c.includeDeclaration?[s]:[]),...s.refs].map(r=>new v.Location(d.uri,range(d,r))):[];});}}));
 context.subscriptions.push(v.languages.registerRenameProvider('xfdl',{provideRenameEdits(d,p,name){const edit=new v.WorkspaceEdit();for(const r of renameSymbol(d.getText(),d.offsetAt(p),name))edit.replace(d.uri,range(d,r),r.text);return edit;}}));
 context.subscriptions.push(v.languages.registerCodeActionsProvider('xfdl',{provideCodeActions(d,r){return logged(log,'Refactor',()=>{const change=refactorScriptToCdata(d.getText(),d.offsetAt(r.start));if(!change)return [];const action=new v.CodeAction('Script XML 본문을 CDATA로 변환',v.CodeActionKind.RefactorRewrite);action.edit=new v.WorkspaceEdit();action.edit.replace(d.uri,range(d,change),change.text);return [action];});}},{providedCodeActionKinds:[v.CodeActionKind.RefactorRewrite]}));
 context.subscriptions.push(v.languages.registerCompletionItemProvider('xfdl',{provideCompletionItems(d,p){return complete(d.getText(),d.offsetAt(p)).map(s=>new v.CompletionItem(s.name,v.CompletionItemKind.Variable));}},'"',"'"));
}
