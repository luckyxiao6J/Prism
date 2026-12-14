// Project release momentum in cover-width units, then snap to an album slot.
export function projectCoverRelease(anchor:number,offset:number,velocity:number,stride:number,reduced=false):number {
  const safeStride=Math.max(1,stride)
  const projected=anchor-offset-(reduced?0:velocity/safeStride*.22)
  const base=Math.round(anchor)
  return Math.max(base-5,Math.min(base+5,Math.round(projected)))
}
