import { motion } from 'motion/react'
import prismLogo from './assets/prism.svg'
export default function SplashScreen({reduced}:{reduced:boolean}){
 return <motion.div className="prism-splash" aria-hidden="true" initial={{opacity:1,scale:1}} exit={{opacity:0,scale:reduced?1:1.05}} transition={{duration:reduced?0:.45,ease:[.22,.8,.25,1]}}>
  <motion.img src={prismLogo} alt="" width={96} height={96} initial={{scale:reduced?1:.9,opacity:reduced?1:.65}} animate={{scale:1,opacity:1}} transition={{duration:reduced?0:.8,ease:'easeOut'}}/>
 </motion.div>
}
