import fs from 'node:fs';
import path from 'node:path';
import {lint,format,applyEdits,resolveConfig} from '../../core/src';
function files(p:string):string[]{return fs.statSync(p).isDirectory()?fs.readdirSync(p).flatMap(n=>files(path.join(p,n))):p.endsWith('.xfdl')?[p]:[];}
try {
 const [command,...args]=process.argv.slice(2);if(!['lint','format'].includes(command))throw Error('사용법: node dist/cli.cjs lint|format [--check|--write] 경로');
 if(command==='format' && args.includes('--check')===args.includes('--write'))throw Error('--check 또는 --write 하나를 지정하세요.');
 if(args.some(a=>a.startsWith('--')&&!['--check','--write'].includes(a))||(command==='lint'&&args.some(a=>a.startsWith('--'))))throw Error('지원하지 않는 옵션입니다.');
 const inputs=args.filter(a=>!a.startsWith('--'));if(!inputs.length)throw Error('입력 경로가 필요합니다.');
 for(const file of inputs.flatMap(files)){
  const text=fs.readFileSync(file,'utf8'),config=resolveConfig(file);
  if(command==='lint'){const diagnostics=lint(text,config);for(const d of diagnostics){const before=text.slice(0,d.start),line=before.split('\n').length,col=d.start-before.lastIndexOf('\n');console.log(`${file}:${line}:${col} ${d.code} ${d.message}`);}if(diagnostics.length)process.exitCode=1;}
  else {const output=applyEdits(text,format(text,config));if(output!==text){if(args.includes('--write')){if(fs.readFileSync(file,'utf8')!==text)throw Error('파일이 변경되었습니다.');fs.writeFileSync(file,output);}else process.exitCode=1;}}
 }
}catch(e){console.error(String(e));process.exitCode=2;}
