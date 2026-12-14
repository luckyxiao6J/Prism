import { FolderOpen } from 'lucide-react'
import type { LocalPlaylist } from '../../shared/playlists'
export default function LocalPlaylistDetails({playlist}:{playlist:LocalPlaylist}){
 return <section className="local-playlist-detail" aria-label={playlist.name+'歌曲列表'}>{playlist.songs.length===0?<div className="local-playlist-empty"><FolderOpen size={28} strokeWidth={1.3}/><p>暂无歌曲</p></div>:playlist.songs.map(song=><div className="local-playlist-song" key={JSON.stringify([song.id,song.name,song.artists])}><strong>{song.name}</strong><span>{song.artists}</span></div>)}</section>
}
