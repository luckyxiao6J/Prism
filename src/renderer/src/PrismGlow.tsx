import prismLogo from './assets/prism.svg'
export default function PrismGlow() {
  return <div className="prism-glow" aria-hidden="true"><span className="prism-glow-halo"/><img src={prismLogo} width={88} height={88} alt="" draggable={false}/></div>
}
