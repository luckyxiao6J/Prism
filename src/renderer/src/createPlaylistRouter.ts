import type { AuthBridge } from '../../shared/auth'
import { playlistSources } from '../../shared/playlists'
import type { PlaylistSource, PlaylistCreationResult } from '../../shared/playlists'
import { useLocalPlaylistStore } from './useLocalPlaylistStore'
interface CreateContext { signal?: AbortSignal; bridge?: Pick<AuthBridge,'createPlaylist'>; refreshCloud?: () => void }
interface CreateRequest { name: string; source: PlaylistSource }
interface PlaylistAdapter { create(name: string, context: CreateContext): Promise<PlaylistCreationResult> }
function delay(signal?: AbortSignal): Promise<void> {
 return new Promise((resolve,reject)=>{
  if(signal?.aborted){reject(new DOMException('Cancelled','AbortError'));return}
  const abort=()=>{clearTimeout(timer);signal?.removeEventListener('abort',abort);reject(new DOMException('Cancelled','AbortError'))}
  const timer=setTimeout(()=>{signal?.removeEventListener('abort',abort);resolve()},1000)
  signal?.addEventListener('abort',abort,{once:true})
 })
}
const localAdapter:PlaylistAdapter={async create(name){return{kind:'local',playlist:useLocalPlaylistStore.getState().createLocalPlaylist(name)}}}
const neteaseAdapter:PlaylistAdapter={async create(name,context){
 const result=await(context.bridge||window.musicAuth).createPlaylist({name,isPrivate:true})
 if(!result.ok)throw new Error(result.error)
 context.refreshCloud?.()
 return{kind:'netease',playlist:result.data}
}}
const pendingAdapter:PlaylistAdapter={async create(_name,context){await delay(context.signal);return{kind:'pending',message:'平台接口正在接入中，敬请期待'}}}
const adapters:Record<PlaylistSource,PlaylistAdapter>={local:localAdapter,netease:neteaseAdapter,qq:pendingAdapter,kugou:pendingAdapter,spotify:pendingAdapter,apple:pendingAdapter}
export function createPlaylistRouter(request:CreateRequest,context:CreateContext={}):Promise<PlaylistCreationResult>{
 const name=request.name.trim()
 if(!name||[...name].length>40)return Promise.reject(new Error('请输入 1–40 字的歌单名称。'))
 if(!playlistSources.includes(request.source))return Promise.reject(new Error('请选择保存位置。'))
 if(context.signal?.aborted)return Promise.reject(new DOMException('Cancelled','AbortError'))
 return adapters[request.source].create(name,context)
}
