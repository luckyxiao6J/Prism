const fs=require('fs')
const clean=value=>JSON.parse(JSON.stringify(value,(key,v)=>{
 if(/cookie|authorization|token|csrf|password|secret|music_u|music_a|userid|user_id|musicid|uin|^uid$/i.test(key))return '[REDACTED]'
 if(typeof v==='string'&&/^[\[{]/.test(v)){try{return clean(JSON.parse(v))}catch{}}
 if(typeof v==='string'&&/^https?:\/\//i.test(v)){try{const u=new URL(v);for(const k of u.searchParams.keys())if(/key|sign|token|auth|uin|userid/i.test(k))u.searchParams.set(k,'[REDACTED]');return u.toString()}catch{}}
 return v
}))
const run=clean(JSON.parse(fs.readFileSync('data/scrobble-threshold-verification.json','utf8')))
run.events=run.events.filter(e=>e.ipc||e.renderer||String(e.main?.[0]).includes('[Scrobble]')||String(e.main?.[0]).includes('[Netease] NCBL'))
fs.writeFileSync('data/scrobble-threshold-verification.json',JSON.stringify(run,null,2))
const old=clean(JSON.parse(fs.readFileSync('data/scrobble-diagnosis.json','utf8')))
fs.writeFileSync('data/scrobble-records-before-fix.sanitized.json',JSON.stringify(old.records,null,2))
const fixed=clean(JSON.parse(fs.readFileSync('data/playback-fixed-diagnosis.json','utf8')))
fs.writeFileSync('data/playback-fixed-diagnosis.json',JSON.stringify(fixed,null,2))
const queryPaths=['/record/recent/song','/user/record?type=0','/user/record?type=1']
const matches=(body,id)=>{
 const candidates=body.data?.list||body.allData||body.weekData||[]
 return candidates.filter(item=>Number(item.song?.id||item.data?.id||item.id)===id)
}
const comparisons=run.records.map(row=>({label:row.label,at:row.at,netease:row.netease.map((item,index)=>{
 const b=item.value?.body||{}
 return {query:queryPaths[index],httpStatus:item.value?.httpStatus,code:b.code,total:b.data?.total,
  returned:(b.data?.list||b.allData||b.weekData||[]).length,
  hongKong:matches(b,3456047164),teresa:matches(b,1847408145)}
}),qq:row.qq,kugou:row.kugou}))
fs.writeFileSync('data/scrobble-record-comparison.json',JSON.stringify(comparisons,null,2))
const block=value=>'\n```json\n'+JSON.stringify(value,null,2)+'\n```\n'
let doc='# 播放上报诊断与最小修复\n\n2026 年 12 月 15 日，香港时间。此次未修改 UI。验证对象为源码构建，安装版未更新。\n\n'
doc+='网易云原代码只在结束或单曲循环完整覆盖时调用上报，正常播放到 30 秒没有调用入口。原主进程使用旧 scrobble。现改为 timeupdate 中检查 currentTime 与实际 played 均达到 30 秒，再通过原锁和 IPC 发送一次。切歌沿用原重置逻辑。跳进度不会凭空增加 played。\n\n'
doc+='NCBL 使用 Enhanced 4.36.1 的完整事件构建、分帧与加密工具。应用仅接管 HTTP 传输以保留完整 Cookie、PC 标识、Origin、Referer、桌面 UA 与原始上传回执。每次必须匹配 successfiles 中的真实文件名。上传接受与服务端计入分别记录。\n\n'
doc+='当前播放模型没有保存真实歌单来源 ID。本次使用歌曲自身 ID 和 song 来源，已去除把专辑 ID 冒充来源的旧逻辑。未虚构歌单 ID。\n\n'
doc+='实际复测仍为 Hong Kong (feat. 王菲季候风)，歌曲 ID 3456047164，原生 audio 连续播放 '+run.audio.heard+' 秒。30 秒附近的原始日志如下。\n'
doc+=block(run.rendererLogs.map(item=>typeof item==='string'?JSON.parse(item):item).filter(item=>item[0]!=='[Scrobble] timeupdate'||item[1].currentTime>=29&&item[1].currentTime<32))
doc+='\nNCBL 上传的完整脱敏响应如下。\n'+block(run.events.filter(e=>e.main?.[0]==='[Netease] NCBL response'))
doc+='\n三次服务端查询的匹配条目与计数如下。完整全部条目见 data/scrobble-threshold-verification.json，包含三个时间点的三个网易云查询 JSON、QQ 与酷狗查询 JSON。\n'+block(comparisons)
doc+='\n修复前已保存的查询快照中，两首测试歌曲均未出现。完整脱敏副本见 data/scrobble-records-before-fix.sanitized.json。此次修复后 Hong Kong 出现在最近播放与周榜，累计榜只返回前 100 条，未出现不能据此推断未统计。原邓丽君测试曲 1847408145 仍未出现在这些返回结果中。\n\n'
doc+='QQ 与酷狗使用固定六首原失败歌曲复测。账号资料验证通过。QQ 使用原生 songmid，并补传已有 mediaMid 到 mediaId。补传后仍无地址。QQ 104003/subcode 1 没有足够证据唯一确定为鉴权失败、风控或版权，两个会员提示只是接口推测。酷狗使用普通版 pid 2，hash 和 mixsongid 正确，三首均 status 2、priv_status 0、fail_process pkg/buy，属于播放权益未满足的响应证据，不是未登录响应。未切换概念版，也未把试听当作完整播放。\n\n'
doc+='固定歌曲的完整脱敏请求与响应如下。\n'+block(fixed)
doc+='\nQQ 与酷狗均未拿到完整 URL，未完成超过 35 秒播放，上报验收不通过。应用目前没有接通它们的真实上报函数，不能把登录或空历史返回当作上报成功。\n\n'
doc+='类型检查与构建通过。160 项测试中 158 项通过，2 项既有 CSS 性能约束失败，位置为 glass-panel.css 的提示关闭按钮 hover 背景和 player-fold.css 的卡包按钮 color/background transition。此轮未修改这些 UI 文件，未放宽测试。\n'
fs.writeFileSync('SCROBBLE-DIAGNOSIS-2026-12-15.md',doc)
console.log(JSON.stringify({completed35:run.completed35,seconds:run.audio.heard,comparisons:comparisons.map(r=>({label:r.label,queries:r.netease.map(q=>({query:q.query,returned:q.returned,hongKong:q.hongKong.length,teresa:q.teresa.length}))})),report:'SCROBBLE-DIAGNOSIS-2026-12-15.md'}))
