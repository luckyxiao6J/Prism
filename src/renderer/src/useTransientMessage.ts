import { useCallback, useEffect, useState } from 'react'
export function useTransientMessage() {
  const [notice, setNotice] = useState<{ text: string } | null>(null)
  const notify = useCallback((text: string) => setNotice({ text }), [])
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(null), 2400)
    return () => clearTimeout(timer)
  }, [notice])
  return { message: notice?.text || '', notify }
}
