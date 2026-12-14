import { useEffect, useState } from 'react'
import { Copy, Minus, Square, X } from 'lucide-react'
export default function TitleBar() {
 const [maximized,setMaximized] = useState(false)
 useEffect(()=>{
  let alive=true
  const unsubscribe=window.windowControls.onMaximizedChange(value=>{if(alive)setMaximized(value)})
  void window.windowControls.isMaximized().then(value=>{if(alive)setMaximized(value)}).catch(()=>{})
  return()=>{alive=false;unsubscribe()}
 },[])
 const run=(action:()=>Promise<unknown>)=>{void action().catch(()=>console.warn('窗口操作未完成。'))}
 return <header className="app-titlebar" aria-label="窗口标题栏">
  <span className="app-titlebar-brand">Prism</span>
  <div className="window-caption-buttons">
   <button type="button" aria-label="最小化窗口" title="最小化" onClick={()=>run(()=>window.windowControls.minimize())}><Minus size={13} strokeWidth={1.3}/></button>
   <button type="button" aria-label={maximized?'还原窗口':'最大化窗口'} title={maximized?'还原':'最大化'} onClick={()=>run(()=>window.windowControls.toggleMaximize())}>{maximized?<Copy size={11} strokeWidth={1.3}/>:<Square size={11} strokeWidth={1.3}/>}</button>
   <button type="button" className="window-close" aria-label="关闭窗口" title="关闭" onClick={()=>run(()=>window.windowControls.close())}><X size={15} strokeWidth={1.3}/></button>
  </div>
 </header>
}
