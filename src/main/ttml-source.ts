type Fetcher=(url:string,signal:AbortSignal)=>Promise<Response>
// Public song IDs only. A bounded cache avoids a full lyric database or polling.
export function createTtmlLoader(fetcher:Fetcher){
  const cache=new Map<number,{text:string|null;expires:number}>(),pending=new Map<number,Promise<string|null>>()
  let characters=0
  return async(id:number):Promise<string|null>=>{
    if(!Number.isSafeInteger(id)||id<=0)return null
    const saved=cache.get(id)
    if(saved&&saved.expires>Date.now())return saved.text
    if(pending.has(id))return pending.get(id)!
    if(pending.size>=8)return null
    const task=(async()=>{
      let text:string|null=null
      try{
        const response=await fetcher(`https://raw.githubusercontent.com/amll-dev/amll-ttml-db/refs/heads/main/ncm-lyrics/${id}.ttml`,AbortSignal.timeout(1800))
        if(response.ok&&Number(response.headers.get('content-length')||0)<256000){
          const reader=response.body?.getReader();let total=0;const chunks:Uint8Array[]=[]
          if(reader){while(true){const value=await reader.read();if(value.done)break;total+=value.value.length;if(total>256000){await reader.cancel();throw Error('TTML limit')}chunks.push(value.value)}
            const result=new TextDecoder().decode(Buffer.concat(chunks))
            const ids=(result.match(/<(?:\w+:)?meta\b[^>]*>/g)||[]).filter(tag=>/key=["']ncmMusicId["']/.test(tag)).map(tag=>Number(tag.match(/value=["'](\d+)["']/)?.[1]))
            if(result.length<=128000&&/<(?:\w+:)?tt\b/.test(result)&&!/<!(?:DOCTYPE|ENTITY)/i.test(result)&&(!ids.length||ids.includes(id)))text=result
          }
        }else await response.body?.cancel()
      }catch{/* Provider absence never prevents normal NetEase lyrics. */}
      const old=cache.get(id);characters-=old?.text?.length||0;cache.delete(id)
      cache.set(id,{text,expires:Date.now()+(text?3600000:600000)});characters+=text?.length||0
      while(cache.size>64||characters>500000){const key=cache.keys().next().value!;characters-=cache.get(key)?.text?.length||0;cache.delete(key)}
      return text
    })().finally(()=>pending.delete(id))
    pending.set(id,task);return task
  }
}
