import { useRef, useState } from 'react'
import { Search, X } from 'lucide-react'
import { glassPanelClassName, floatingGlassPanelClassName } from './glassPanel'
import { useSearchHistoryStore } from './useSearchHistoryStore'

export default function SidebarSearch({value,onChange,onSubmit,disabled=false,compact=false}:{value:string;onChange:(value:string)=>void;onSubmit:(value:string)=>void;disabled?:boolean;compact?:boolean}) {
  const [focused,setFocused]=useState(false),composing=useRef(false)
  const history=useSearchHistoryStore(state=>state.searchHistory),clear=useSearchHistoryStore(state=>state.clearHistory)
  const submit=(text:string)=>{if(disabled||!text.trim()||composing.current)return;onSubmit(text.trim());setFocused(false)}
  return <div className={'sidebar-search-wrap'+(compact?' is-compact':'')} onFocusCapture={()=>setFocused(true)} onBlurCapture={event=>{if(!event.currentTarget.contains(event.relatedTarget as Node))setFocused(false)}}>
    <form role="search" aria-label="搜索音乐" className={'sidebar-search '+glassPanelClassName} onSubmit={event=>{event.preventDefault();submit(value)}}>
      <Search size={16} strokeWidth={1.7} aria-hidden="true"/>
      <input aria-label="搜索歌曲、歌手、歌单" type="search" autoComplete="off" placeholder="搜索音乐" maxLength={120} value={value} disabled={disabled} onChange={event=>onChange(event.target.value)} onCompositionStart={()=>{composing.current=true}} onCompositionEnd={()=>{composing.current=false}} onKeyDown={event=>{if(event.key==='Enter'&&(event.nativeEvent.isComposing||composing.current))event.preventDefault();if(event.key==='Escape'){setFocused(false);event.currentTarget.blur()}}}/>
      {value&&<button type="button" aria-label="清空搜索内容" disabled={disabled} onClick={()=>onChange('')}><X size={14}/></button>}
    </form>
    {focused&&!value.trim()&&history.length>0&&<div className={'sidebar-search-history '+floatingGlassPanelClassName}><div><span>最近搜索</span><button type="button" onClick={clear}>清除</button></div>{history.slice(0,6).map(item=><button type="button" key={item} onClick={()=>submit(item)}>{item}</button>)}</div>}
  </div>
}
