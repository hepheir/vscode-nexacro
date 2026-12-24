import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const root=process.cwd(),code=process.env.VSCODE_CLI??'code';
const sandbox=fs.mkdtempSync(path.join(os.tmpdir(),'nexacro-host-'));
const extensions=path.join(sandbox,'extensions'),output=path.join(root,'artifacts','test-host');fs.mkdirSync(output,{recursive:true});
function run(args,env=process.env){const r=spawnSync(code,args,{env,encoding:'utf8',timeout:120000});if(r.error||r.status!==0)throw Error(r.error?.message??r.stderr??'VS Code failed');}
run(['--extensions-dir',extensions,'--install-extension',path.join(root,'artifacts/nexacro-syntax.vsix'),'--force']);
const extension=fs.readdirSync(extensions).find(n=>n.startsWith('local-nexacro.nexacro-syntax-'));if(!extension)throw Error('Installed extension missing');
let total=0;
for(const [i,test] of ['lsp-host','script-regression-host'].entries()){
 const fixture=path.join(sandbox,'fixture-'+i),profile=path.join(sandbox,'profile-'+i);fs.mkdirSync(path.join(fixture,'Base'),{recursive:true});fs.mkdirSync(path.join(profile,'User'),{recursive:true});
 fs.writeFileSync(path.join(profile,'User/settings.json'),JSON.stringify({'update.mode':'none','extensions.autoUpdate':false,'extensions.autoCheckUpdates':false,'telemetry.telemetryLevel':'off'}));
 fs.writeFileSync(path.join(fixture,'test.xprj'),'<Project><TypeDefinition url="default_typedef.xml"/></Project>');
 fs.writeFileSync(path.join(fixture,'default_typedef.xml'),'<TypeDefinition><Services><Service prefixid="Base" type="js" url="./Base/"/></Services></TypeDefinition>');
 fs.writeFileSync(path.join(fixture,'demo.xfdl'),'<FDL>\n<Form id="F">\n<Script type="xscript5.1"><![CDATA[include "Base::common.xjs";\nthis.run=function(){return this.common();};\n]]></Script>\n</Form>\n</FDL>');
 fs.writeFileSync(path.join(fixture,'Base/common.xjs'),'this.common=function(){return 1+2;};\nthis.call=function(){return this.common();};');
 const report=path.join(output,test+'.json');fs.rmSync(report,{force:true});
 run(['--wait','--user-data-dir',profile,'--extensions-dir',extensions,'--extensionDevelopmentPath='+path.join(extensions,extension),'--extensionTestsPath='+path.join(root,'tests',test+'.cjs'),'--disable-workspace-trust','--skip-welcome','--skip-release-notes',fixture],{...process.env,NEXACRO_HOST_FIXTURE:fixture,NEXACRO_HOST_REPORT:report});
 const result=JSON.parse(fs.readFileSync(report,'utf8'));if(result.error)throw Error(result.error);total+=result.total;console.log(`${test}: ${result.total} passed`);
}
console.log(`Installed VSIX: ${total} passed. Profiles and fixtures: ${sandbox}`);
