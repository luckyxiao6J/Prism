export type TrackRef =
  | { platform:'netease'; trackId:number }
  | { platform:'qq'; trackId:string; mediaMid?:string }
  | { platform:'kugou'; trackId:string; albumAudioId?:string; mode:'standard' }

export function trackKey(track:{id:number;ref?:TrackRef}) {
  const ref=track.ref
  return ref ? ref.platform+':'+(ref.platform==='kugou'?ref.mode+':'+ref.trackId.toLowerCase():ref.trackId) : 'netease:'+track.id
}
