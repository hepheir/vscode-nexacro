import {build} from 'esbuild';
for (const [entry,outfile] of [['packages/core/src/index.ts','dist/core.cjs'],['packages/cli/src/main.ts','dist/cli.cjs'],['packages/vscode/src/extension.ts','packages/vscode/dist/extension.cjs']]) await build({entryPoints:[entry],outfile,bundle:true,platform:'node',format:'cjs',external:['vscode','prettier','@prettier/sync'],banner:entry.includes('/cli/')?{js:'#!/usr/bin/env node'}:{}});

await build({entryPoints:['packages/server/src/main.ts'],outfile:'packages/vscode/dist/server.cjs',bundle:true,platform:'node',format:'cjs',alias:{vscode:'./packages/server/src/bridge.ts'},external:['prettier','@prettier/sync']});
