export function diagnosticJson(value: unknown): string {
  return JSON.stringify(value, (key, item) => {
    if (/cookie|authorization|token|csrf|music_u|music_a|password|secret|userid|user_id|musicid|uin/i.test(key)) return '[REDACTED]'
    if (typeof item === 'string' && /^https?:\/\//i.test(item)) {
      try {
        const url = new URL(item)
        for (const name of url.searchParams.keys()) {
          if (/key|sign|token|auth|uin|userid/i.test(name)) url.searchParams.set(name, '[REDACTED]')
        }
        return url.toString()
      } catch { return '[INVALID URL]' }
    }
    return item
  })
}
