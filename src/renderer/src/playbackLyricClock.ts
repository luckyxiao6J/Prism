// The lyric renderer samples the existing media element without increasing store updates.
let source: { audio: HTMLAudioElement; songId: number } | undefined
export function bindLyricAudio(audio: HTMLAudioElement, songId: number) { source = { audio, songId } }
export function releaseLyricAudio(audio: HTMLAudioElement) { if (source?.audio === audio) source = undefined }
export function readLyricTime(songId: number, fallback: number): number {
  return source?.songId === songId && source.audio.readyState >= 1 && Number.isFinite(source.audio.currentTime)
    ? source.audio.currentTime : fallback
}
