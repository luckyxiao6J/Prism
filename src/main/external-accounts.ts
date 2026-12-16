import type { PlaylistTrack } from '../shared/auth'
﻿import { randomUUID,randomBytes } from 'node:crypto'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { LoginError } from './auth-service'
import type { PlatformCredentialVault } from './platform-credential-vault'
import type { PlatformIdentity } from '../shared/platform-auth'
import { diagnosticJson } from './diagnostic-json.ts'

type Platform='qq'|'kugou'
type Session={cookie:string;secret:string}|{userid:string;token:string;KUGOU_API_DEV:string}
type AppQr={
  createSession(channel:'qqmusic'):Promise<string>
  createQr(key:string):Promise<string>
  checkQr(key:string):Promise<{code:number;cookie?:string}>
  cancelSession(key:string):unknown
}
type Login={appQr?:AppQr;pending?:Session;dev:string;platform:Platform; owner:number; id:string; key:string; expires:number}
export function externalPlatform(value:unknown):Platform {
  if(value==='qq'||value==='kugou')return value
  throw new LoginError('不支持该登录平台。')
}
export class ExternalAccounts {
  private tickets=new Map<number,Login>()
  private versions={qq:0,kugou:0}
  private modules:NodeRequire
  private secret:Promise<string>|undefined
  private vault:PlatformCredentialVault
  constructor(root:string,vault:PlatformCredentialVault){
    this.modules=createRequire(join(root,'package.json'))
    this.vault=vault
  }
  private async qq(path:string,cookie=''){
    const {handleRequest}=this.modules('@yakult-green-tea/qq-music-api/serverless')
    const request=new Request('https://prism.local'+path,{headers:cookie?{cookie}:{}})
    const response=await handleRequest(request,{QQ_SESSION_SECRET:await this.secret})
    const body = await response.json()
    if(path.startsWith('/getMusicPlay')) console.log('[Playback] QQ response', diagnosticJson({
      url: request.url, httpStatus: response.status, body
    }))
    return body
  }
  // Use the package's Node MQTT driver with the same sealed sessions as the profile API.
  private async appQr(secret:string):Promise<AppQr>{
    const local=createRequire(this.modules.resolve('@yakult-green-tea/qq-music-api/serverless'))
    const {createQrLoginService,createMqttListen}=local('../services/auth/qrLogin')
    const {createFetchAuthHttpClient}=local('../transport/fetchAuthHttpClient')
    const {createMemoryDeviceContextRepository}=local('../services/auth/deviceContextStore')
    const {deriveAndroidDevice}=local('./derivedDevice')
    const {createSealedSessionResolver}=local('./sealedResolver')
    return createQrLoginService({
      http:createFetchAuthHttpClient(),createSessionHttp:createFetchAuthHttpClient,
      deviceRepository:createMemoryDeviceContextRepository(await deriveAndroidDevice(secret)),
      sessionResolver:createSealedSessionResolver({secrets:{current:secret}}),
      listen:createMqttListen(local('ws')),checkBudgetMs:1500
    })
  }
  private kg(){return this.modules('kugoumusicapi')}
  async discoveryCatalog(platform:Platform,kind:'charts'|'new'|'chart',id?:string,offset=0){
    const saved=await this.vault.forPlatform(platform).read()
    const auth=saved?JSON.parse(saved):{}
    if(platform==='qq') {
      this.secret ||= this.secretForQQ()
      const path=kind==='charts'?'/recommend/toplists':kind==='new'?'/recommend/new-songs':`/recommend/toplist?id=${id}&offset=${offset}&limit=24`
      // These upstream catalogue routes are public. Attach the saved session
      // where supported, while allowing discovery before the user connects.
      return this.qq(path,auth.cookie||'')
    }
    if(process.env.platform==='lite')throw new Error('Standard Kugou catalogue required')
    if(kind==='new')throw new Error('Use the standard new-song chart')
    const api=this.kg()
    const result=kind==='charts'?await api.rank_list({cookie:auth}):await api.rank_audio({cookie:auth,rankid:id,pagesize:24,page:offset/24+1})
    return result.body
  }
  private async secretForQQ(){
    const saved=await this.vault.forPlatform('qq').read()
    return saved?JSON.parse(saved).secret:randomBytes(32).toString('hex')
  }
  cancel(owner:number,id?:string){
    const ticket=this.tickets.get(owner)
    if(ticket&&(!id||id===ticket.id)){
      this.tickets.delete(owner)
      if(ticket.key)ticket.appQr?.cancelSession(ticket.key)
    }
  }
  logout(platform:Platform){
    this.versions[platform]++
    for(const ticket of this.tickets.values())if(ticket.platform===platform)this.cancel(ticket.owner)
    if(platform==='qq')this.secret=undefined
    return this.vault.forPlatform(platform).clear()
  }
  async create(owner:number,platform:Platform){
    this.cancel(owner)
    const ticket:Login={dev:randomBytes(16).toString("hex"),owner,platform,id:randomUUID(),key:'',expires:Date.now()+180000}
    this.tickets.set(owner,ticket)
    let image:string
    if(platform==='qq'){
      this.secret??=this.secretForQQ()
      const service=ticket.appQr=await this.appQr(await this.secret)
      ticket.key=await service.createSession('qqmusic')
      if(this.tickets.get(owner)!==ticket){service.cancelSession(ticket.key);throw new LoginError('扫码已取消。')}
      try{image=await service.createQr(ticket.key)}
      catch{this.cancel(owner,ticket.id);throw new LoginError('QQ 音乐二维码暂不可用，请刷新重试。')}
    }else{
      const api=this.kg()
      ticket.key=(await api.login_qr_key({cookie:{KUGOU_API_DEV:ticket.dev}})).body.data.qrcode
      image=(await api.login_qr_create({key:ticket.key,qrimg:true})).body.data.base64
    }
    if(this.tickets.get(owner)!==ticket||!ticket.key||!/^data:image\/(png|jpeg|jpg);base64,/.test(image))throw new LoginError('二维码不可用，请刷新。')
    return {sessionId:ticket.id,image}
  }
  private async identity(platform:Platform,auth:Session):Promise<PlatformIdentity>{
    const qq='cookie' in auth
    if(qq!==(platform==='qq'))throw new LoginError('账号平台不匹配。')
    const body=qq?await this.qq('/login/status',auth.cookie):(await this.kg().user_detail({cookie:auth})).body
    const data=qq?body?.data?.profile:body?.data
    const info=data?.info??data?.user_info??data?.userInfo??data
    const label=qq?'QQ 音乐':'酷狗音乐'
    if(!data||typeof data!=='object'||(qq?body.code!==200:Number(body.status)!==1||Number(body.error_code||0)!==0))
      throw new LoginError(label+' 暂未返回有效的登录资料。')
    const value=(...items:unknown[])=>items.find((v):v is string=>typeof v==='string'&&!!v.trim())?.trim()||''
    const accountId=String(qq?data.str_musicid||data.musicid||info.str_musicid||info.musicid||'':auth.userid)
    if(!/^[1-9][0-9]*$/.test(accountId))throw new LoginError(label+' 未返回有效账号 ID。')
    if(!qq&&[data.userid,data.user_id,info.userid,info.user_id].some(id=>id!=null&&String(id)!==accountId))
      throw new LoginError('酷狗音乐账号与扫码授权不一致，请重新扫码。')
    const nickname=value(info.nickname,info.nick,info.nickName,info.user_nickname,data.nickname,data.nick,data.nickName)
    if(!nickname)throw new LoginError(label+' 暂未返回昵称。')
    const avatarUrl=value(info.avatarUrl,info.pic,info.image,info.logo,info.headpic,info.avatar,data.avatarUrl,data.pic,data.logo)
      .replace(/^http:/,'https:').replace('{size}','100')
    return {accountId,nickname,avatarUrl:/^https:\/\/([\w-]+\.)*(qq\.com|qpic\.cn|qlogo\.cn|kugou\.com|kugouimg\.com)\//i.test(avatarUrl)?avatarUrl:''}
  }
  private async authorized<T>(platform:Platform, read:(auth:any)=>Promise<T>):Promise<T>{
    const version=this.versions[platform]
    const raw=await this.vault.forPlatform(platform).read()
    if(!raw)throw new LoginError('登录已失效，请重新连接。')
    const auth=JSON.parse(raw)
    if(platform==='qq')this.secret??=Promise.resolve(auth.secret)
    const result=await read(auth)
    if(version!==this.versions[platform])throw new LoginError('账号已变更，请刷新。')
    return result
  }
  private async qqDaily(auth:{cookie:string}):Promise<PlaylistTrack[]>{
    const reply=await this.qq('/user/daily-songs',auth.cookie)
    if(reply.code!==200||!Array.isArray(reply.songs))throw new LoginError('每日推荐请求失败，状态码 '+Number(reply.code))
    return reply.songs.map((s:any)=>({
      id:s.id,ref:{platform:'qq',trackId:s.mid,mediaMid:s.file?.media_mid},
      name:s.name||s.title,artists:s.singer?.map((a:any)=>a.name).filter(Boolean).join(' / '),
      album:s.album?.name, duration:Number(s.interval)||0,
      cover:s.album?.mid?'https://y.gtimg.cn/music/photo_new/T002R300x300M000'+encodeURIComponent(s.album.mid)+'.jpg':''
    }))
  }
  private async kugouDaily(auth:Session):Promise<PlaylistTrack[]>{
    const {body}=await this.kg().everyday_recommend({cookie:auth})
    if(body.status!==1||!Array.isArray(body.data?.song_list))throw new LoginError('每日推荐请求失败，错误码 '+Number(body.error_code))
    return body.data.song_list.map((s:any)=>({
      id:Number(s.mixsongid)||s.songid,ref:{platform:'kugou',trackId:s.hash||s.hash_128,albumAudioId:s.mixsongid,mode:'standard'},
      name:s.songname||s.official_songname,artists:s.author_name,album:s.album_name,
      duration:Number(s.time_length)||0,cover:String(s.sizable_cover||'').replace('{size}','400').replace(/^http:/,'https:')
    }))
  }
  playback(ref:import('../shared/track-ref').TrackRef, quality:unknown = 'standard', preview = false){
    if(ref.platform==='netease')throw new LoginError('音源无效')
    if(typeof ref.trackId!=='string'||!ref.trackId||ref.trackId.length>128)throw new LoginError('歌曲标识无效')
    return this.authorized(ref.platform,async auth=>{
      let url=''
      let trial = false
      let code: number | string | undefined
      if(ref.platform==='qq'){
        const rate = quality === 'lossless' ? 'flac' : quality === 'exhigh' ? '320' : '128'
        const reply=await this.qq('/getMusicPlay?songmid='+encodeURIComponent(ref.trackId)+'&quality='+rate+(preview?'&preview=1':'')+
          (ref.mediaMid?'&mediaId='+encodeURIComponent(ref.mediaMid):''),auth.cookie)
        const entry=reply.data?.playUrl?.[ref.trackId]
        trial = preview || Boolean(entry?.trial || entry?.preview)
        code = entry?.code ?? entry?.restriction?.code ?? reply.code
        if (!entry?.restriction) url = entry?.url || ''
      }else{
        const response=await this.kg().song_url({cookie:auth,hash:ref.trackId,album_audio_id:ref.albumAudioId,quality:quality === 'lossless' ? 'flac' : quality === 'exhigh' ? '320' : '128'})
        const {body}=response
        console.log('[Playback] Kugou response', diagnosticJson({ url:'https://gateway.kugou.com/v5/url',
          mode: process.env.platform==='lite'?'lite':'standard', hash:ref.trackId, mixsongid:ref.albumAudioId,
          httpStatus:response.status, body }))
        trial = Number(body.is_free_part) === 1
        code = body.error_code || body.status
        if (body.status === 1) url = body.url?.[0] || ''
      }
      if(url&&!/^https?:\/\//.test(url))url=''
      return {url:url||null,trial,code,message:trial&&url?'当前账号仅可播放试听片段。':url?'':'平台未提供完整播放权限或播放地址'}
    })
  }
  daily(platform:Platform){
    return this.authorized(platform,auth=>platform==='qq'?this.qqDaily(auth):this.kugouDaily(auth))
  }
  async restore(platform:Platform){
    const version=this.versions[platform],raw=await this.vault.forPlatform(platform).read()
    if(!raw)return null
    const auth=JSON.parse(raw)
    if(platform==='qq')this.secret??=Promise.resolve(auth.secret)
    const identity=await this.identity(platform,auth)
    return version===this.versions[platform]?identity:null
  }
  async check(owner:number,id:string){
    const t=this.tickets.get(owner)
    if(!t||t.id!==id)return {code:800}
    if(Date.now()>t.expires){this.cancel(owner,id);return {code:800}}
    const platform=t.platform,version=this.versions[platform]
    let auth=t.pending
    if(!auth){
      if(platform==='qq'){
        if(!t.appQr)return {code:800}
        const r=await t.appQr.checkQr(t.key)
        if(r.code!==803)return {code:[801,802].includes(r.code)?r.code:800}
        if(!r.cookie)throw new LoginError('QQ 音乐未返回有效会话。')
        auth={cookie:r.cookie,secret:(await this.secret)!}
      }else{
        const r=(await this.kg().login_qr_check({key:t.key,cookie:{KUGOU_API_DEV:t.dev}})).body.data
        if(r.status!==4)return {code:r.status===1?801:r.status===2?802:800}
        if(!r.userid||!r.token)throw new LoginError('酷狗未返回有效会话。')
        auth={KUGOU_API_DEV:t.dev,userid:String(r.userid),token:r.token}
      }
      t.pending=auth
    }
    const profile=await this.identity(platform,auth)
    if(Date.now()>t.expires||this.tickets.get(owner)!==t||version!==this.versions[platform])return {code:800}
    this.versions[platform]++
    this.cancel(owner,id)
    await this.vault.forPlatform(platform).write(JSON.stringify(auth))
    return this.versions[platform]===version+1?{code:803,profile}:{code:800}
  }
}
