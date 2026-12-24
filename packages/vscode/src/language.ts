import {scriptTarget,scriptLocations,scriptRename} from './script-navigation';
import {includeHits,hitLocation} from './includes';
import {logged} from './logging';
import * as v from 'vscode';
import {symbols,symbolAt,renameSymbol,complete,refactorScriptToCdata,scripts,includeDirectives} from '../../core/src';
export function register(context:v.ExtensionContext,log:v.LogOutputChannel){
 const lookup=(d:v.TextDocument,p:v.Position)=>{const text=d.getText(),offset=d.offsetAt(p);return symbolAt(text,offset)??(offset>0&&/[\w$]/.test(text[offset-1])?symbolAt(text,offset-1):undefined);};
 const range=(d:v.TextDocument,s:{start:number;end:number})=>new v.Range(d.positionAt(s.start),d.positionAt(s.end));
 context.subscriptions.push(v.languages.registerDefinitionProvider('xfdl',{async provideDefinition(d,p){const target=await scriptTarget(d,p);if(target)return scriptLocations(target,true);const s=lookup(d,p),hasIncludes=scripts(d.getText()).some(x=>includeDirectives(x.code).length);if(s&&(!hasIncludes||s.kind!=='Handler'))return new v.Location(d.uri,range(d,s));const hit=(await includeHits(d,p)).find(h=>h.declaration);return hit?hitLocation(hit):undefined;}}));
 context.subscriptions.push(v.languages.registerHoverProvider('xfdl',{provideHover(d,p){const s=lookup(d,p);return s?new v.Hover(`${s.kind}: ${s.name}`):undefined;}}));
 context.subscriptions.push(v.languages.registerReferenceProvider('xfdl',{async provideReferences(d,p,c){const target=await scriptTarget(d,p);if(target)return scriptLocations(target,false,c.includeDeclaration);const included=await includeHits(d,p);if(included.length)return Promise.all(included.filter(h=>c.includeDeclaration||!h.declaration).map(hitLocation));return logged(log,'References',()=>{const s=lookup(d,p);return s?[...(c.includeDeclaration?[s]:[]),...s.refs].map(r=>new v.Location(d.uri,range(d,r))):[];});}}));
 context.subscriptions.push(v.languages.registerRenameProvider('xfdl',{async provideRenameEdits(d,p,name){const scriptEdit=await scriptRename(d,p,name);if(scriptEdit)return scriptEdit;const edit=new v.WorkspaceEdit();for(const r of renameSymbol(d.getText(),d.offsetAt(p),name))edit.replace(d.uri,range(d,r),r.text);return edit;}}));
 context.subscriptions.push(v.languages.registerCodeActionsProvider('xfdl',{provideCodeActions(d,r){return logged(log,'Refactor',()=>{const change=refactorScriptToCdata(d.getText(),d.offsetAt(r.start));if(!change)return [];const action=new v.CodeAction('Script XML 본문을 CDATA로 변환',v.CodeActionKind.RefactorRewrite);action.edit=new v.WorkspaceEdit();action.edit.replace(d.uri,range(d,change),change.text);return [action];});}},{providedCodeActionKinds:[v.CodeActionKind.RefactorRewrite]}));
 context.subscriptions.push(v.languages.registerCompletionItemProvider('xfdl',{provideCompletionItems(d,p){return complete(d.getText(),d.offsetAt(p)).map(s=>new v.CompletionItem(s.name,v.CompletionItemKind.Variable));}},'"',"'"));
}
