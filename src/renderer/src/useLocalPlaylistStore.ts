import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { PlaylistTrack } from '../../shared/auth'
import type { LocalPlaylist, PlaylistSource } from '../../shared/playlists'
import { playlistSources } from '../../shared/playlists'
interface LocalPlaylistState {
 source: PlaylistSource
 playlists: LocalPlaylist[]
 setSource: (source: PlaylistSource) => void
 addSongsToPlaylist: (id: string, songs: PlaylistTrack[]) => {added:number;duplicates:number}
 addSongToPlaylist: (id: string, song: PlaylistTrack) => boolean
 createLocalPlaylist: (name: string) => LocalPlaylist
}
export const useLocalPlaylistStore = create<LocalPlaylistState>()(persist((set) => ({
 source:'local', playlists:[],
 setSource: source => { if(playlistSources.includes(source))set({source}) },
 addSongsToPlaylist: (id, songs) => {
  let added=0
  set(state=>{
   const target=state.playlists.find(item=>item.id===id)
   if(!target)throw new Error('歌单已不存在，请重新选择。')
   const key=(song:PlaylistTrack)=>JSON.stringify([song.id,song.name,song.artists])
   const known=new Set(target.songs.map(key)),fresh=songs.filter(song=>{const identity=key(song);if(known.has(identity))return false;known.add(identity);return true})
   added=fresh.length
   return added?{playlists:state.playlists.map(item=>item.id===id?{...item,songs:[...item.songs,...fresh]}:item)}:state
  })
  return{added,duplicates:songs.length-added}
 },
 addSongToPlaylist: (id, song) => {
  let added=false
  set(state=>{
   const target=state.playlists.find(item=>item.id===id)
   if(!target)throw new Error('歌单已不存在，请重新选择。')
   if(target.songs.some(item=>item.id===song.id&&item.name===song.name&&item.artists===song.artists))return state
   added=true
   return {playlists:state.playlists.map(item=>item.id===id?{...item,songs:[...item.songs,song]}:item)}
  })
  return added
 },
 createLocalPlaylist: name => {
  const value=name.trim()
  if(!value||[...value].length>40)throw new Error('请输入 1–40 字的歌单名称。')
  const playlist:LocalPlaylist={id:crypto.randomUUID(),name:value,songs:[],source:'local'}
  set(state=>({playlists:[...state.playlists,playlist]}))
  return playlist
 }
}), {
 name:'prism.local-playlists',version:1,storage:createJSONStorage(()=>localStorage),
 partialize:state=>({playlists:state.playlists}),
 merge:(saved,current)=>{
  const stored=saved as {playlists?:unknown}|undefined
  const playlists=Array.isArray(stored?.playlists)?stored.playlists.filter((item):item is LocalPlaylist=>item&&typeof item.id==='string'&&typeof item.name==='string'&&item.source==='local'&&Array.isArray(item.songs)):[]
  return {...current,playlists}
 }
}))
