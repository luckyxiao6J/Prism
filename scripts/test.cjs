const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process')
const root=path.resolve(__dirname,'..'),tests=fs.readdirSync(path.join(root,'tests')).filter(name=>name.endsWith('.test.mjs')||name.endsWith('.test.cjs')).map(name=>path.join(root,'tests',name))
const result=spawnSync(process.execPath,['--experimental-transform-types','--test',...tests],{cwd:root,stdio:'inherit',env:process.env});if(result.error)throw result.error;process.exitCode=result.status??1
