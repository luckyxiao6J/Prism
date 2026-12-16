import { glassPanelClassName } from './glassPanel'
import { useEffect, useRef, useState } from 'react'
import { LoaderCircle, QrCode, RefreshCw } from 'lucide-react'
import type {PlatformIdentity} from '../../shared/platform-auth'

export default function NeteaseQrLogin({ platform,onSuccess }: { platform:'netease'|'qq'|'kugou'; onSuccess: (profile: PlatformIdentity) => void }) {
  const scanner=platform==='qq'?'QQ 音乐 App':platform==='kugou'?'酷狗音乐 App':'网易云音乐 App'
  const [image, setImage] = useState('')
  const [status, setStatus] = useState('正在生成二维码…')
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)
  const [canRefresh, setCanRefresh] = useState(false)
  const onSuccessRef = useRef(onSuccess)
  onSuccessRef.current = onSuccess

  useEffect(() => {
    let cancelled = false
    let sessionId = ''
    let timer: ReturnType<typeof setTimeout> | undefined
    let failures = 0
    const bridge = window.musicAuth
    setImage(''); setError(''); setStatus('正在生成二维码…'); setCanRefresh(false)

    const schedule = () => { if (!cancelled) timer = setTimeout(() => { void poll() }, 3000) }
    async function poll() {
      try {
        const result = platform==='netease'?await bridge.checkQr(sessionId):await bridge.checkExternal(sessionId)
        if (cancelled) return
        if (!result.ok) throw new Error(result.error)
        failures = 0
        setError('')
        switch (result.data.code) {
          case 800:
            setImage(''); setStatus('二维码已过期'); setCanRefresh(true); return
          case 801: setStatus('打开'+scanner+'，扫一扫'); break
          case 802: setStatus('已扫码，请在手机上确认授权'); break
          case 803:
            setStatus('授权成功')
            const p=result.data.profile
            onSuccessRef.current('userId' in p?{...p,accountId:String(p.userId)}:p)
            return
        }
        schedule()
      } catch (cause) {
        if (cancelled) return
        failures += 1
        setError(cause instanceof Error ? cause.message : '连接失败，请重试。')
        if (failures < 3 && !(cause instanceof Error && cause.message.includes('重新扫码'))) { setStatus(platform==='netease'?'连接暂时中断，正在重试…':'正在重试登录…'); schedule() }
        else { setImage(''); setStatus('暂时无法完成登录'); setCanRefresh(true) }
      }
    }
    async function start() {
      try {
        if (!bridge) throw new Error('登录桥接未加载，请关闭窗口并重新启动桌面程序。')
        const ticket = platform==='netease'?await bridge.createQr():await bridge.externalQr(platform)
        if (!ticket.ok) throw new Error(ticket.error)
        sessionId = ticket.data.sessionId
        if (cancelled) { void bridge.cancelQr(sessionId).catch(() => {}); return }
        setImage(ticket.data.image)
        setStatus('打开'+scanner+'，扫一扫')
        schedule()
      } catch (cause) {
        if (cancelled) return
        setStatus('二维码加载失败'); setCanRefresh(true)
        setError(cause instanceof Error ? cause.message : '连接失败，请重试。')
      }
    }
    void start()
    return () => {
      cancelled = true
      if (timer) clearTimeout(timer)
      if (sessionId) void bridge.cancelQr(sessionId).catch(() => {})
    }
  }, [refresh,platform])

  return <>
    <div className="qr-live-frame">
      {image ? <img src={image} alt={scanner+'扫码登录'} width={184} height={184} /> :
        canRefresh ? <QrCode size={38} strokeWidth={1.2} /> : <LoaderCircle className="qr-loading" size={30} />}
    </div>
    <p className="login-status" role="status" aria-live="polite"><span />{status}</p>
    {error && <p className="qr-error" role="alert">{error}</p>}
    {canRefresh && <button type="button" className={'qr-refresh '+glassPanelClassName} onClick={() => setRefresh(value => value + 1)}><RefreshCw size={13} />重新获取二维码</button>}
    <p className="dialog-hint">在手机上确认后即可连接。<br />登录凭证仅加密保存在本机。</p>
  </>
}
