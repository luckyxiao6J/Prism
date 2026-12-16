const{app,net}=require('electron'),fs=require('node:fs'),Module=require('node:module'),ts=require('typescript');
app.whenReady().then(async()=>{
 const m=new Module(__filename);m._compile(ts.transpileModule(fs.readFileSync('src/main/ttml-source.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,__filename);
 const load=m.exports.createTtmlLoader((url,signal)=>net.fetch(url,{signal,credentials:'omit',redirect:'error'}));const ttml=await load(1824927085);
 if(ttml)fs.writeFileSync('data/am-electron-live.ttml',ttml);
 fs.writeFileSync('data/am-electron-ttml.json',JSON.stringify({id:1824927085,success:!!ttml,length:ttml?.length||0,agentMarkers:(ttml?.match(/ttm:agent=/g)||[]).length,backgrounds:(ttml?.match(/x-bg/g)||[]).length,credentials:'omit',signedInAccountAccessed:false},null,2));app.exit(ttml?0:1)
}).catch(e=>{console.error(e);app.exit(1)});setTimeout(()=>app.exit(1),6000);
