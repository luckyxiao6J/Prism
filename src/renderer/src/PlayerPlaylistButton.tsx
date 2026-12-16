import { useCallback, useRef, useState } from 'react'
import { Plus } from 'lucide-react'
import { createPortal } from 'react-dom'
import AddToPlaylistMenu from './AddToPlaylistMenu'
import type { PlaylistDestination, PlaylistMenuContext } from './AddToPlaylistMenu'
import { addSongsToPlaylist } from './addSongsToPlaylist'
import { usePlayerStore } from './usePlayerStore'
import { useTransientMessage } from './useTransientMessage'
import { floatingGlassPanelClassName } from './glassPanel'
import { trackKey } from '../../shared/track-ref'

export default function PlayerPlaylistButton(destinations: PlaylistMenuContext) {
  const song = usePlayerStore(state => state.currentSong)
  const queueTrack = usePlayerStore(state => state.playQueue[state.currentIndex])
  const anchor = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  const { message, notify } = useTransientMessage()

  async function add(target: PlaylistDestination) {
    if (!song) return
    const track = queueTrack ?? { id:song.id, ref:song.ref, name:song.name, artists:song.artists, cover:song.cover, album:'', duration:0 }
    const availableSources = { ...song.availableSources }
    if ((!track.ref || track.ref.platform === 'netease') && !availableSources.netease) {
      availableSources.netease = { platform:'netease', track, demo:false }
    }
    try {
      const result = await addSongsToPlaylist([{ ...track, key:trackKey(track), availableSources }], target)
      if (result.failed.length) throw new Error(result.failed[0].error)
      notify(result.added ? '已添加到「' + target.name + '」' : '这首歌已在歌单中')
    } catch (error) {
      notify(error instanceof Error ? error.message : '添加到歌单失败')
      throw error
    }
  }

  const host = anchor.current?.closest('dialog')
  return <>
    <button ref={anchor} type="button" className="transport-button playlist-add-trigger" aria-label="添加到歌单" title="添加到歌单"
      aria-haspopup="menu" aria-expanded={open} disabled={!song} onClick={() => setOpen(value => !value)}><Plus size={18} strokeWidth={1.5}/></button>
    {open && song && anchor.current && <AddToPlaylistMenu {...destinations} anchor={anchor.current} onClose={close} onAdd={add}/>}
    {message && host && createPortal(<div className={'music-toast ' + floatingGlassPanelClassName} role="status">{message}</div>, host)}
  </>
}
