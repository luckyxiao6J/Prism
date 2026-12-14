import type { MusicSource } from '../../shared/search'
const labels:Record<MusicSource,string>={netease:'网易云音乐',qq:'QQ音乐',kugou:'酷狗音乐',spotify:'Spotify',apple:'Apple Music'}
const marks:Record<MusicSource,string>={netease:'N',qq:'Q',kugou:'K',spotify:'S',apple:'♪'}
export default function PlatformBadge({source,title,decorative=false}:{source:MusicSource;title?:string;decorative?:boolean}){
 const label=title||labels[source]
 return <span className={'platform-badge platform-badge-'+source} data-platform={source} title={label} role={decorative?undefined:'img'} aria-label={decorative?undefined:label} aria-hidden={decorative||undefined}>{marks[source]}</span>
}
