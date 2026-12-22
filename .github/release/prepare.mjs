import {readFileSync, writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
export function prepare(_, {cwd, nextRelease}) {
  const root = resolve(cwd, '../..');
  const file = resolve(root, 'packages/vscode/package.json');
  const manifest = JSON.parse(readFileSync(file, 'utf8'));
  manifest.version = nextRelease.version;
  writeFileSync(file, JSON.stringify(manifest, null, 2) + '\n');
  for (const args of [['ci'], ['run', 'typecheck'], ['test'], ['run', 'package:vsix']]) {
    execFileSync('npm', args, {cwd: root, stdio: 'inherit'});
  }
}
