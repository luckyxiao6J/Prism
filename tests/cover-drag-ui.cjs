const { app, BrowserWindow } = require('electron')
const fs = require('node:fs'), path = require('node:path')
const root = process.cwd()
app.getAppPath = () => root
console.log = () => {}
const report = {}
function finish(error) {
  if (error) report.error = error.message || String(error)
  fs.writeFileSync(path.join(root, 'data/cover-drag-ui.json'), JSON.stringify(report, null, 2))
  app.exit(error ? 1 : 0)
}
setTimeout(() => finish('timeout'), 55000)
app.on('browser-window-created', (_, win) => win.webContents.setBackgroundThrottling(false))
require(path.join(root, 'out/main/index.js'))
const delay = ms => new Promise(resolve => setTimeout(resolve, ms))
;(async () => {
  await app.whenReady()
  let win
  async function wait(expression) {
    for (let i = 0; i < 150; i++) {
      if (await win.webContents.executeJavaScript(expression)) return
      await delay(100)
    }
    throw new Error('Condition failed: ' + expression)
  }
  const js = code => win.webContents.executeJavaScript(code)
  for (let i = 0; i < 100; i++) {
    win = BrowserWindow.getAllWindows()[0]
    if (win && !win.webContents.isLoading()) break
    await delay(100)
  }
  await wait("Boolean(document.querySelector('.sidebar-playlist'))")
  await js(`const NativeAudio=window.Audio; window.Audio=function(...args){const audio=new NativeAudio(...args);window.actualAudio=audio;return audio};document.querySelector('.sidebar-playlist').click()`)
  await wait("Boolean(document.querySelector('.track-play-button'))")
  await js("document.querySelector('.track-play-button').click()")
  await wait("Boolean(document.querySelector('[aria-label=展开正在播放]'))")
  await js("document.querySelector('[aria-label=展开正在播放]').click()")
  await delay(900)
  report.depthAtRest = await js(`({
    perspective:getComputedStyle(document.querySelector('.cover-flow')).perspective,
    neighbor:getComputedStyle(document.querySelector('.cover-flow-neighbor[data-side="1"]').closest('.flow-record')).transform,
    filter:getComputedStyle(document.querySelector('.cover-flow-neighbor[data-side="1"]')).filter,
    controls:getComputedStyle(document.querySelector('dialog .live-player')).backgroundColor
  })`)
  report.selectionDisabled = await js("getComputedStyle(document.body).userSelect === 'none'")
  fs.writeFileSync(path.join(root,'data/cover-depth-preview.png'),(await win.webContents.capturePage()).toPNG())
  async function drag(distance, steps, pause) {
    const p = await js(`(() => { const r = document.querySelector('.cover-flow-card:not(:disabled)').getBoundingClientRect(); return {x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2)} })()`)
    win.webContents.sendInputEvent({ type:'mouseMove', x:p.x, y:p.y })
    win.webContents.sendInputEvent({ type:'mouseDown', x:p.x, y:p.y, button:'left', clickCount:1 })
    for(let i=1;i<=steps;i++) {
      win.webContents.sendInputEvent({ type:'mouseMove', x:Math.round(p.x+distance*i/steps), y:p.y, modifiers:['leftButtonDown'] })
      await delay(pause)
    }
    await delay(180)
    report.dragTransform = await js("getComputedStyle(document.querySelector('.cover-flow-object')).transform")
    if (distance < 0) report.neighborDuringDrag = await js(`({
      transform:getComputedStyle(document.querySelector('.cover-flow-neighbor[data-side="1"]').closest('.flow-record')).transform,
      filter:getComputedStyle(document.querySelector('.cover-flow-neighbor[data-side="1"]')).filter,
      opacity:getComputedStyle(document.querySelector('.cover-flow-neighbor[data-side="1"]')).opacity
    })`)
    await js(`window.releaseFrames=[];window.releaseStart=performance.now();
      function sampleRelease(t){
        const cards=[...document.querySelectorAll('.cover-flow-object')].map(e=>({x:new DOMMatrix(getComputedStyle(e).transform).m41,opacity:Number(getComputedStyle(e).opacity)}));
        window.releaseFrames.push({t:t-window.releaseStart,cards});
        if(t-window.releaseStart<650)requestAnimationFrame(sampleRelease);
      }requestAnimationFrame(sampleRelease);`)
    win.webContents.sendInputEvent({ type:'mouseUp', x:Math.round(p.x+distance), y:p.y, button:'left', clickCount:1 })
    await delay(900)
    if(distance===-300) report.releaseContinuity = await js(`(() => {
      const f=window.releaseFrames;
      return {frames:f.length,maxFrameGapMs:Math.max(...f.slice(1).map((x,i)=>x.t-f[i].t)),
        outgoingFadesInPlace:f.some(x=>x.cards.some(c=>Math.abs(c.x)>100&&c.opacity>0.05&&c.opacity<0.9)),
        centeredNewCover:f.some(x=>x.cards.some(c=>Math.abs(c.x)<1&&c.opacity>0.05))};
    })()`)
  }
  await drag(-45, 8, 30)
  report.smallDragReturns = await js("document.querySelector('.now-playing-metadata h3').textContent === 'The Glory' && document.querySelector('#now-playing-lyrics').getAttribute('aria-hidden') === 'true'")
  report.settledTransform = await js("getComputedStyle(document.querySelector('.cover-flow-object')).transform")
  await drag(-300, 12, 20)
  await wait("document.querySelector('.now-playing-metadata h3')?.textContent === 'Everything I Am'")
  report.leftDragNext = true
  report.noAccidentalLyrics = await js("document.querySelector('#now-playing-lyrics').getAttribute('aria-hidden') === 'true'")
  await drag(300, 12, 20)
  await wait("document.querySelector('.now-playing-metadata h3')?.textContent === 'The Glory'")
  report.rightDragPrevious = true
  await js("document.querySelector('dialog [aria-label=下一首]').click()")
  await wait("document.querySelector('.now-playing-metadata h3')?.textContent === 'Everything I Am'")
  await delay(900)
  report.noLingeringCover = await js("document.querySelectorAll('.cover-flow-object').length === 1 && document.querySelectorAll('.flow-record').length <= 15")
  report.centeredNewCover = await js(`(() => {
    const object=new DOMMatrix(getComputedStyle(document.querySelector('.cover-flow-object')).transform);
    return Math.abs(object.m41)<1;
  })()`)
  report.ambient = await js(`({neutral:!document.querySelector('.album-ambient-glow'),background:getComputedStyle(document.querySelector('.now-playing-surface')).backgroundColor})`)
  await js("document.querySelector('.cover-flow-card:not(:disabled)').click()")
  await wait("document.querySelector('#now-playing-lyrics').getAttribute('aria-hidden') === 'false'")
  await delay(700)
  await wait("document.querySelectorAll('[data-lyric-time]').length > 5 && window.actualAudio?.duration > 0")
  report.lyricSeek = await js(`(() => {
    const row=[...document.querySelectorAll('[data-lyric-time]')].find(x=>Number(x.dataset.lyricTime)>30);
    window.expectedLyricTime=Number(row.dataset.lyricTime);
    row.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));return {target:window.expectedLyricTime};
  })()`)
  await wait("Math.abs(window.actualAudio.currentTime-window.expectedLyricTime)<2 && !window.actualAudio.paused")
  report.lyricSeek.actual = await js('window.actualAudio.currentTime')
  report.expanded = await js(`(() => {
    const cover=document.querySelector('.cover-flow-card').getBoundingClientRect();
    const lyrics=document.querySelector('#now-playing-lyrics').getBoundingClientRect();
    window.savedLyrics=document.querySelector('#now-playing-lyrics');
    return { rightOfCover:lyrics.left > cover.right, coverWidth:cover.width };
  })()`)
  await js(`window.savedFlow=document.querySelector('.flow-scene');window.savedRecords=[...document.querySelectorAll('.flow-record')];window.modeFrames=[];
    const modeStart=performance.now();function modeFrame(){
      const scene=document.querySelector('.flow-scene');const side=document.querySelector('.flow-side');
      const matrix=new DOMMatrix(getComputedStyle(side).transform);
      window.modeFrames.push({perspective:getComputedStyle(scene).perspective,trackStyle:getComputedStyle(document.querySelector('.flow-track')).transformStyle,sideTilt:Math.abs(matrix.m13)});
      if(performance.now()-modeStart<650)requestAnimationFrame(modeFrame);
    }requestAnimationFrame(modeFrame);
    document.querySelector('[aria-label=隐藏歌词]').click();`)
  await delay(700)
  report.lyricsPreserved = await js("window.savedLyrics === document.querySelector('#now-playing-lyrics') && document.querySelector('#now-playing-lyrics').inert")
  report.modeContinuity=await js("({sceneRetained:window.savedFlow===document.querySelector('.flow-scene'),recordsRetained:window.savedRecords.every(e=>e.isConnected),frames:window.modeFrames.length,allFrames3D:window.modeFrames.every(f=>f.perspective==='1000px'&&f.trackStyle==='preserve-3d'&&f.sideTilt>.8)})")
  if(!report.modeContinuity.sceneRetained||!report.modeContinuity.recordsRetained||!report.modeContinuity.allFrames3D)throw new Error('Mode transition flattened the persistent scene')
  win.setSize(900,620)
  await delay(500)
  report.minimumWindow = await js(`(() => { const cover=document.querySelector('.cover-flow-card').getBoundingClientRect();const controls=document.querySelector('.now-playing-controls').getBoundingClientRect();return {coverAboveControls:cover.bottom<controls.top,noOverflow:document.querySelector('dialog').scrollWidth<=innerWidth};})()`)
  fs.writeFileSync(path.join(root,'data/night-stage-preview.png'),(await win.webContents.capturePage()).toPNG())
  report.lyricsStillWorks = true
  await js("document.querySelector('dialog [aria-label=下一首]').click()")
  await wait("document.querySelector('.now-playing-metadata h3')?.textContent === 'Hey Mama'")
  await delay(900)
  report.differentAlbumCentered = await js("document.querySelectorAll('.cover-flow-object').length===1 && Math.abs(new DOMMatrix(getComputedStyle(document.querySelector('.cover-flow-object')).transform).m41)<1")
  report.mesh = await js("({orbs:document.querySelectorAll('.ambient-mesh-orb').length,noiseOpacity:getComputedStyle(document.querySelector('.now-playing-noise')).opacity,metadataBackground:getComputedStyle(document.querySelector('.now-playing-metadata')).backgroundColor})")
  report.staticIsolation = await js(`(() => {
    const glow=document.querySelector('.now-playing-backdrop');
    const reflection=getComputedStyle(document.querySelector('.cover-flow-reflection'));
    return {backgroundAnimations:glow.getAnimations({subtree:true}).length,
      backgroundPosition:getComputedStyle(glow).position,backgroundZ:getComputedStyle(glow).zIndex,
      backgroundPointerEvents:getComputedStyle(glow).pointerEvents,
      reflectionMask:reflection.maskImage,reflectionFilter:reflection.filter,
      gradientOverlay:!!document.querySelector('.reflection-shade')};
  })()`)
  await js("document.querySelector('.cover-flow-neighbor[data-side=\"1\"]').click()")
  await wait("document.querySelector('.now-playing-metadata h3')?.textContent === '秘密'")
  await delay(900)
  await js("document.querySelector('.cover-flow-neighbor[data-side=\"-1\"]').click()")
  await wait("document.querySelector('.now-playing-metadata h3')?.textContent === 'Hey Mama'")
  await delay(900)
  report.neighborClicks = true
  report.reflectionLayout = await js(`(() => {
    const reflection=document.querySelector('.cover-flow-reflection');
    const metadata=document.querySelector('.now-playing-metadata');
    return {textBelowReflection:metadata.getBoundingClientRect().top>reflection.getBoundingClientRect().bottom,
      mask:getComputedStyle(reflection).maskImage,
      imageFilter:getComputedStyle(reflection.querySelector('img')).filter};
  })()`)
  report.filterCount = await js("[...document.querySelectorAll('.now-playing-surface,.now-playing-surface *')].filter(e=>{const s=getComputedStyle(e);return s.filter!=='none'||s.backdropFilter!=='none'}).length")
  report.materials=await js(`(()=>{
    const panel=document.querySelector('.now-playing-controls .live-player'),s=getComputedStyle(panel),r=panel.getBoundingClientRect();
    const orb=document.querySelector('.album-glow-orb');
    return {radius:s.borderRadius,blur:s.backdropFilter,border:s.borderTopWidth,background:s.backgroundColor,
      bottomGap:innerHeight-r.bottom,width:r.width,viewport:innerWidth,orbs:document.querySelectorAll('.album-glow-orb').length,
      orbFilter:getComputedStyle(orb).filter,glowOpacity:getComputedStyle(document.querySelector('.album-ambient-glow')).opacity,
      backgroundAnimations:document.querySelector('.album-ambient-glow').getAnimations({subtree:true}).length};
  })()`)
  if(report.materials.radius!=='32px'||report.materials.bottomGap<15||report.materials.width>=report.materials.viewport||report.materials.orbs!==2)throw new Error('Floating glass material invariant failed')
  win.webContents.debugger.attach('1.3')
  await win.webContents.debugger.sendCommand('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-transparency',value:'reduce'}]})
  report.reducedTransparency=await js("({blur:getComputedStyle(document.querySelector('.now-playing-controls .live-player')).backdropFilter,glow:getComputedStyle(document.querySelector('.album-ambient-glow')).opacity})")
  if(report.reducedTransparency.blur!=='none')throw new Error('Reduced transparency fallback failed')
  await win.webContents.debugger.sendCommand('Emulation.setEmulatedMedia',{features:[]})
  win.webContents.debugger.detach()
  if (!report.smallDragReturns || !report.noAccidentalLyrics || !report.noLingeringCover || !report.centeredNewCover) throw new Error('Gesture invariant failed')
  finish()
})().catch(finish)
