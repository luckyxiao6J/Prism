import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { ListeningEntry } from '../../shared/listening-profile'
interface State { entries:ListeningEntry[]; record:(song:{id:number;name:string;artists:string;ref?:{platform:string}})=>void }
// Local taste history is independent of official scrobbling. Persist only
// metadata after ten actually heard seconds, within a 300-play window.
export const useListeningHistoryStore=create<State>()(persist(set=>({
  entries:[],record:song=>set(state=>({entries:[{id:song.id,name:song.name,artists:song.artists,platform:song.ref?.platform||'netease',playedAt:Date.now()},...state.entries].slice(0,300)}))
}),{name:'prism.listening-history',version:1,storage:createJSONStorage(()=>localStorage),partialize:s=>({entries:s.entries}),merge:(saved,current)=>{
  const entries=(saved as {entries?:unknown})?.entries
  return {...current,entries:Array.isArray(entries)?entries.filter(e=>e&&typeof e.name==='string'&&typeof e.artists==='string'&&Number.isFinite(e.playedAt)).slice(0,300):[]}
}}))
