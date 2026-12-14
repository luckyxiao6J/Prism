const {spawnSync}=require('node:child_process')
const {mkdirSync}=require('node:fs')
const path=require('node:path')
const root=path.resolve(__dirname,'..')
const env={...process.env,TEMP:'D:/DevTools/temp',TMP:'D:/DevTools/temp',npm_config_cache:'D:/DevTools/npm-cache',ELECTRON_CACHE:'D:/DevTools/electron-cache',ELECTRON_BUILDER_CACHE:'D:/DevTools/electron-builder-cache',ELECTRON_MIRROR:'https://npmmirror.com/mirrors/electron/',ELECTRON_BUILDER_BINARIES_MIRROR:'https://npmmirror.com/mirrors/electron-builder-binaries/'}
for(const dir of [env.TEMP,env.npm_config_cache,env.ELECTRON_CACHE,env.ELECTRON_BUILDER_CACHE])mkdirSync(dir,{recursive:true})
function run(file,args){const result=spawnSync(process.execPath,[file,...args],{cwd:root,env,stdio:'inherit'});if(result.error)throw result.error;if(result.status!==0)process.exit(result.status??1)}
run(require.resolve('typescript/bin/tsc'),['--noEmit'])
run(path.join(root,'node_modules/electron-vite/bin/electron-vite.js'),['build','--mode','release'])
run(path.join(root,'node_modules/electron-builder/cli.js'),['--win','nsis','--x64'])
