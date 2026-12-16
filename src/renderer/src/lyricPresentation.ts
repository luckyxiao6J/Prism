import { activeLyricIndex } from './lyrics.ts'
import type { LyricLine, LyricWord } from './lyrics'

// Anchor the first line, not the center of a possibly tall bilingual paragraph.
export function lyricReadingOffset(height:number):number {
  return Math.min(144,Math.max(52,height*.18))
}

const intervals=new WeakMap<LyricLine[],{start:number;end:number}[]>()
export function lyricPresentation(lines:LyricLine[],time:number){
  const latest=activeLyricIndex(lines,time)
  if(latest<0)return {index:-1,active:[] as number[]}
  let spans=intervals.get(lines)
  if(!spans){spans=lines.map(line=>{const words=[...(line.words||[]),...(line.background||[]).flatMap(bg=>bg.words||[])];return{start:words.reduce((start,w)=>w.duration>0?Math.min(start,w.time):start,Infinity),end:words.reduce((end,w)=>Math.max(end,w.time+w.duration),-Infinity)}});intervals.set(lines,spans)}
  const active:number[]=[]
  for(let row=0;row<=latest;row++){
    // Only actual overlapping sung words retain a second bright line.
    // Header duration alone may include instrumental silence.
    if(row===latest||(spans[row].start<=time&&spans[row].end>time))active.push(row)
  }
  return {index:active[0],active}
}

// One audio-time envelope: syllables rise and hold until the phrase finishes.
// No repeating spring, wall-clock timer or layout-dependent measurement.
export function timedWordEmphasis(word:LyricWord,time:number,phraseEnd=word.time+word.duration):number {
  if(word.duration<=0||!Number.isFinite(time)||time<=word.time)return 0
  const strength=.45+.55*Math.min(1,Math.max(0,(word.duration-.25)/1.25))
  const attack=Math.min(.36,word.duration*.42)
  const start=Math.min(1,(time-word.time)/attack)
  const release=Math.max(0,Math.min(1,(phraseEnd+.32-time)/.32))
  const ease=(p:number)=>p*p*(3-2*p)
  return strength*ease(start)*ease(release)
}

// Give even staccato syllables a gentle rise without delaying the ink mask.
export function wordLift(word:LyricWord,time:number,phraseEnd:number):number {
  if(time<=word.time||time>=phraseEnd+.32||word.duration<=0)return 0
  const rise=Math.min(.44, .22+word.duration*.16)
  const t=Math.min(1,(time-word.time)/rise)
  const smooth=t*t*t*(10+t*(-15+6*t))
  return smooth*timedWordEmphasis(word,time,phraseEnd)
}
