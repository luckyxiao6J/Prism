import type {LyricLine,LyricWord} from './lyrics'

function timestamp(value:string|null):number|undefined{
  if(!value)return undefined
  if(/^\d+(\.\d+)?s?$/.test(value))return Number(value.replace(/s$/,''))
  const pieces=value.split(':')
  if(pieces.length<2||pieces.length>3||pieces.some(p=>!/^\d+(\.\d+)?$/.test(p)))return undefined
  const time=pieces.reduce((sum,p)=>sum*60+Number(p),0)
  return Number.isFinite(time)?time:undefined
}
const role=(e:Element)=>e.getAttribute('ttm:role')||e.getAttributeNS('http://www.w3.org/ns/ttml#metadata','role')||''
const agent=(e:Element)=>e.getAttribute('ttm:agent')||''

export function parseTtml(source:string):LyricLine[]{
  if(typeof DOMParser==='undefined'||source.length>256000||/<!DOCTYPE|<!ENTITY/i.test(source))return[]
  try{
    const doc=new DOMParser().parseFromString(source,'application/xml')
    if(doc.getElementsByTagName('parsererror').length)return[]
    const all=Array.from(doc.getElementsByTagName('*'))
    const agents=all.filter(e=>e.localName==='agent').map(e=>e.getAttribute('xml:id')).filter(Boolean)
    const sidecars=new Map(all.filter(e=>e.localName==='text'&&e.hasAttribute('for')).map(e=>[e.getAttribute('for'),e.textContent||'']))
    const read=(container:Element,begin:number,end:number):LyricLine=>{
      const words:LyricWord[]=[],fragments:string[]=[];let prefix=''
      const walk=(node:Node,start:number,stop:number,timed:boolean)=>{
        if(node.nodeType===3){
          let text=node.textContent||'';fragments.push(text)
          if(timed){const last=words.at(-1);const space=text.match(/^[ \t]+/)?.[0];if(last&&space&&last.time!==start){last.text+=space;text=text.slice(space.length)}if(last&&last.time===start&&last.duration===stop-start)last.text+=text;else{words.push({time:start,duration:Math.max(0,stop-start),text:prefix+text});prefix=''}}
          else if(words.length)words[words.length-1].text+=text;else prefix+=text
          return
        }
        if(node.nodeType!==1)return
        const el=node as Element,r=role(el)
        if(['x-bg','x-translation','x-roman'].includes(r))return
        if(el.localName==='br'){fragments.push('\n');if(words.length)words[words.length-1].text+='\n';else prefix+='\n';return}
        const from=timestamp(el.getAttribute('begin')),to=timestamp(el.getAttribute('end')),duration=timestamp(el.getAttribute('dur'))
        for(const child of Array.from(el.childNodes))walk(child,from??start,to??(duration!==undefined?(from??start)+duration:stop),timed||from!==undefined)
      }
      for(const child of Array.from(container.childNodes))walk(child,begin,end,false)
      const translation=Array.from(container.children).find(e=>role(e)==='x-translation')?.textContent||sidecars.get(container.getAttribute('itunes:key'))
      return{time:begin,endTime:Math.max(end,...words.map(w=>w.time+w.duration)),text:fragments.join('').trim(),...(words.length?{words}:{}),...(translation?{translation}:{}),...(agent(container)?{agent:agent(container),alignment:agents.indexOf(agent(container))>0?'right' as const:'left' as const}:{})}
    }
    const lines:LyricLine[]=[]
    for(const p of all.filter(e=>e.localName==='p')){
      const begin=timestamp(p.getAttribute('begin')),end=timestamp(p.getAttribute('end'))
      if(begin===undefined||end===undefined||end<begin)continue
      const line=read(p,begin,end)
      const backgrounds=Array.from(p.getElementsByTagName('*')).filter(e=>role(e)==='x-bg').map(e=>{
        const from=timestamp(e.getAttribute('begin'))??begin,to=timestamp(e.getAttribute('end'))??end
        const bg=read(e,from,to)
        // The explicit backing role carries the parenthetical meaning itself.
        if(/^[（(].*[)）]$/s.test(bg.text)){
          bg.text=bg.text.slice(1,-1)
          if(bg.words?.length){bg.words[0].text=bg.words[0].text.replace(/^([\s]*)[（(]/,'$1');const last=bg.words.at(-1)!;last.text=last.text.replace(/[)）](\s*)$/,'$1')}
        }
        return bg
      }).filter(l=>l.text)
      if(backgrounds.length){line.background=backgrounds;line.endTime=Math.max(line.endTime!,...backgrounds.map(b=>b.endTime!))}
      if(line.text)lines.push(line)
    }
    return lines.sort((a,b)=>a.time-b.time)
  }catch{return[]}
}
