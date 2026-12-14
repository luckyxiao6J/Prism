export const walletSpring = { type: 'spring' as const, stiffness: 260, damping: 34, mass: 1, restDelta: .1, restSpeed: .1 }
// Twenty-four pixels reserve the ten-pixel hover lift and the bottom shadow.
export function getWalletLayout(count: number, expanded: boolean, cardHeight: number, budget: number) {
  if (!count) return { height: 0, step: 0 }
  const space = Math.max(0, budget - cardHeight - 24)
  const step = count === 1 ? 0 : expanded ? Math.max(0, Math.min(cardHeight + 10, space / (count - 1))) : Math.min(5, space / (count - 1))
  return { height: cardHeight + 24 + step * (count - 1), step }
}
