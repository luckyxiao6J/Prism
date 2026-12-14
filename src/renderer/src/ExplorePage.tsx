import { motion } from 'motion/react'
import { ChartNoAxesCombined, Sparkles } from 'lucide-react'
import PrismGlow from './PrismGlow'
import { glassPanelClassName, floatingGlassPanelClassName } from './glassPanel'
import { useReducedMotionPreference } from './useReducedMotionPreference'
import { useTransientMessage } from './useTransientMessage'
const previews = [
  { title: '全平台热榜聚合', description: '正在连接各家音源的高质量榜单...', icon: ChartNoAxesCombined },
  { title: 'AI 音乐品味分析', description: '通过你的听歌记录，生成专属雷达图与推荐...', icon: Sparkles }
]
export default function ExplorePage() {
  const reduced = useReducedMotionPreference()
  const { message, notify } = useTransientMessage()
  const transition = reduced ? { duration: 0 } : { type: 'spring' as const, stiffness: 150, damping: 20 }
  return <section className="explore-page" aria-labelledby="explore-title">
    <PrismGlow/>
    <h2 id="explore-title">探索音乐的边界</h2>
    <div className="explore-previews">{previews.map(({ title, description, icon: Icon }) => <motion.button type="button" key={title} className={'explore-card ' + glassPanelClassName} initial="rest" whileHover="hover" whileFocus="hover" variants={{ rest: { y: 0 }, hover: { y: reduced ? 0 : -3 } }} transition={transition} onClick={() => notify('模块正在内测，敬请期待')}>
      <span className="explore-card-rim" aria-hidden="true"><motion.span className="explore-card-light" variants={{ rest: { x: '-65%', opacity: 0 }, hover: { x: reduced ? 0 : '65%', opacity: 1 } }} transition={transition}/></span>
      <Icon size={23} strokeWidth={1.3} aria-hidden="true"/><h3>{title}</h3><p>{description}</p>
    </motion.button>)}</div>
    {message && <div className={'feature-toast ' + floatingGlassPanelClassName} role="status">{message}</div>}
  </section>
}
