export const walletSpring = { type: 'spring' as const, stiffness: 260, damping: 34, mass: 1, restDelta: .1, restSpeed: .1 }
export const walletFanTransition = { type:'tween' as const, duration:.28, ease:[.22, 1, .36, 1] as const }
// The front card stays full height. Rear cards reveal their identity area.
export function getWalletLayout(count: number, expanded: boolean, cardHeight: number, budget: number) {
  const edges = Math.min(3, Math.max(0, count - 1))
  if (!count) return { height: 0, step: 0, edges }
  const step = expanded ? Math.min(cardHeight, 52) : 9
  const naturalHeight = expanded ? cardHeight + (count - 1) * step + 12 : cardHeight + edges * 9 + 12
  return { height: Math.min(naturalHeight, Math.max(cardHeight + 12, budget)), step, edges }
}
