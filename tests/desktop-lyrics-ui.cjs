// Run with Electron after building. Uses isolated app data and simulated playback.
const { app, BrowserWindow, ipcMain, screen } = require('electron')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const temporary = fs.mkdtempSync(path.join(__dirname, '../data/prism-desktop-lyrics-'))
app.setAppPath(temporary)
app.requestSingleInstanceLock = () => true
const pause = ms => new Promise(resolve => setTimeout(resolve, ms))
const checks = []
process.on('uncaughtException', error => { console.error(error); app.exit(1) })
const check = (condition, label) => { assert(condition, label); checks.push(label) }
const art = 'data:image/svg+xml;base64,' + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect width="80" height="80" fill="#be3618"/></svg>').toString('base64')
const song = { id: 750001, name: 'Desktop lyric fixture', artists: 'Prism', album: 'Prism', cover: art, duration: 180 }
const blockedSong = { ...song, id:750002, name:'VIP fixture' }
const handlers = {
  'auth:restore': { userId: 7001, nickname: 'Prism fixture', avatarUrl: '' },
  'auth:external-restore': null,
  'account:playlists': { uid: 7001, liked: { id: 7001, name: 'Fixture', trackCount: 1, isLiked: true, cover: art }, created: [] },
  'account:vip': { uid: 7001, membership: { kind: 'none', expiresAt: null }, raw: {}, fetchedAt: Date.now() },
  'music:playlist-theme-cover': art,
  'music:daily-recommendations': [song, blockedSong],
  'music:song-url': { url: 'https://example.com/fixture.mp3', message: '' },
  'music:lyrics': { lrc: '[00:00.00]First line\n[00:04.00]Second line\n[00:08.00]Third line', tlyric: '[00:00.00]第一句\n[00:04.00]第二句', instrumental: false }
}
const handle = ipcMain.handle.bind(ipcMain)
ipcMain.handle = (channel, fn) => handle(channel, (event, ...args) => Object.hasOwn(handlers, channel)
  ? { ok: true, data: channel === 'music:song-url' && args[0] === blockedSong.id ? { url:null, code:403, trial:false, message:'VIP' } : handlers[channel] } : fn(event, ...args))
const pointerChanges = new WeakMap()
const setIgnored = BrowserWindow.prototype.setIgnoreMouseEvents
BrowserWindow.prototype.setIgnoreMouseEvents = function(ignore, options) {
  pointerChanges.set(this, { ignore, options })
  return setIgnored.call(this, ignore, options)
}
const execute = (window, source) => window.webContents.executeJavaScript(source)
async function until(condition, label) {
  for (let attempt = 0; attempt < 100; attempt++) {
    if (await condition()) return
    await pause(75)
  }
  throw Error('Timed out: ' + label)
}
require('electron').dialog.showErrorBox = (title, content) => console.error(title, content)
const mainEntry = process.env.PRISM_UI_ENTRY || '../out/main/index.js'
app.once('browser-window-created', (_event, main) => main.webContents.once('did-finish-load', async () => {
  try {
    const page = source => execute(main, source)
    const click = selector => page('document.querySelector(' + JSON.stringify(selector) + ').click(); void 0')
    await until(() => page('!!document.querySelector(".daily-song")'), 'library')
    await page(`
      window.Audio = class {
        constructor() { window.fixtureAudio = this; this.duration = 180; this.readyState = 4; this.currentTime = 0; this.played = { length: 0 }; }
        play() { queueMicrotask(() => this.onplaying?.()); return Promise.resolve() }
        pause() {}
        load() { if (this.src) queueMicrotask(() => this.onloadedmetadata?.()) }
        removeAttribute() { this.src = '' }
      }; void 0
    `)
    await page('document.querySelector(".sidebar-search input").focus(); void 0')
    check(await page('(()=>{const s=getComputedStyle(document.querySelector(".sidebar-search"));return s.outlineStyle==="none" && parseFloat(s.borderRadius)>=20 && parseFloat(s.borderWidth)>0})()'), 'search focus preserves one complete capsule')
    await click('.sidebar-expanded-content .sidebar-toggle')
    await until(() => page('!!document.querySelector(".mini-settings")'), 'collapsed settings')
    await click('.mini-settings')
    await until(() => page('!!document.querySelector(".desktop-lyric-settings [role=switch]")'), 'desktop lyrics settings')
    check(await page('document.querySelector(".appearance-dialog").open'), 'collapsed sidebar settings opens')
    await click('.desktop-lyric-switches [role=switch]')
    await until(() => BrowserWindow.getAllWindows().length === 2, 'separate window')
    const overlay = BrowserWindow.getAllWindows().find(window => window !== main)
    const lyric = source => execute(overlay, source)
    await until(() => overlay.isVisible() && lyric('!!document.querySelector(".original")'), 'overlay ready')
    check(overlay.isAlwaysOnTop() && !overlay.isResizable() && overlay.getParentWindow() === null, 'independent always-on-top non-resizable window')
    check(overlay.getBounds().width <= 250 && overlay.getBounds().y === screen.getDisplayMatching(overlay.getBounds()).workArea.y, 'idle island is compact at screen top')
    check(pointerChanges.get(overlay)?.ignore && pointerChanges.get(overlay)?.options?.forward, 'overlay begins click-through with forwarding')
    await click('.appearance-close')
    await page('[...document.querySelectorAll(".daily-song")].find(b=>b.getAttribute("aria-label").includes("VIP fixture")).click();void 0')
    await until(() => page('!!document.querySelector(".daily-song .daily-track-meta small")'), 'unavailable mark')
    check(await page('document.querySelector(".daily-song .daily-track-meta small").textContent === "当前账号不可播"'), 'unavailable recommendation is marked and skipped')
    await until(() => lyric('document.querySelector(".original").textContent === "First line"'), 'initial lyric sync')
    await pause(350)
    await page('window.fixtureAudio.currentTime=5;window.fixtureAudio.ontimeupdate();void 0')
    await until(() => lyric('document.querySelector(".original").textContent === "Second line"'), 'time update sync')
    check(await lyric('document.querySelector(".secondary").textContent === "第二句" && document.querySelector("#overlay").dataset.playing === "true"'), 'current line, translation and play state synchronize')
    await pause(350)
    await page('window.fixtureAudio.currentTime=9;window.fixtureAudio.ontimeupdate();void 0')
    await until(() => lyric('document.querySelector(".original").textContent === "Third line"'), 'third line')
    await pause(300)
    await page('window.fixtureAudio.currentTime=5;window.fixtureAudio.ontimeupdate();void 0')
    await until(() => lyric('document.querySelector(".original").textContent === "Second line"'), 'return to bilingual line')

    check(await lyric('document.querySelector("#controls").querySelectorAll("button").length===5 && document.querySelector("#unlock").nextElementSibling.id==="close" && document.querySelectorAll(".island-wave i").length===5 && !!document.querySelector("#cover").getAttribute("src")'), 'island media and lock before close')
    const baseWidth = overlay.getBounds().width
    check(baseWidth <= 720 && await lyric('document.querySelector("#controls").inert && !document.querySelector("#progress")'), 'island rests with lyrics alone and stable width')
    const surface = () => lyric('document.querySelector("#surface").getBoundingClientRect().toJSON()')
    const move = async (x, y) => {
      overlay.webContents.sendInputEvent({ type: 'mouseMove', x, y })
      await pause(100)
    }
    const region = await surface()
    const center = { x: Math.round(region.x + region.width / 2), y: Math.round(region.y + region.height / 2) }
    await move(center.x, center.y)
    check(await lyric('document.querySelector("#overlay").dataset.hovered === "true"') && pointerChanges.get(overlay)?.ignore === false, 'hover activates controls and pointer')
    const playingBounds = overlay.getBounds()
    const togglePoint = await lyric('(()=>{const b=document.querySelector("#toggle").getBoundingClientRect();return {x:Math.round(b.x+b.width/2),y:Math.round(b.y+b.height/2)}})()')
    await move(togglePoint.x, togglePoint.y)
    overlay.webContents.sendInputEvent({ type:'mouseDown', ...togglePoint, button:'left', clickCount:1 })
    overlay.webContents.sendInputEvent({ type:'mouseUp', ...togglePoint, button:'left', clickCount:1 })
    await until(() => lyric('document.querySelector("#toggle").getAttribute("aria-label")==="播放"'), 'desktop pause')
    assert.deepEqual(overlay.getBounds(), playingBounds, 'pausing preserves desktop lyric bounds')
    check(await lyric('getComputedStyle(document.querySelector(".secondary")).display !== "none" && getComputedStyle(document.querySelector(".island-wave i")).animationPlayState === "paused"'), 'pause retains translation and stops the waveform')
    await lyric('document.querySelector("#toggle").click(); void 0')
    await until(() => lyric('document.querySelector("#toggle").getAttribute("aria-label")==="暂停"'), 'desktop resume')
    check(true, 'desktop playback actions reach the existing player')
    await move(1, 1)
    check(pointerChanges.get(overlay)?.ignore, 'outside lyric region restores click-through')

    const nativeCursor = screen.getCursorScreenPoint.bind(screen)
    const [left, top] = overlay.getPosition()
    const display = screen.getDisplayMatching(overlay.getBounds())
    let cursor = { x: left + center.x, y: top + center.y }
    screen.getCursorScreenPoint = () => cursor
    try {
      await move(center.x, center.y)
      overlay.webContents.sendInputEvent({ type: 'mouseDown', ...center, button: 'left', clickCount: 1 })
      overlay.webContents.sendInputEvent({ type: 'mouseMove', x: center.x+10, y: center.y })
      await until(() => lyric('document.querySelector("#overlay").dataset.dragging === "true"'), 'drag capture')
      cursor = { x: display.workArea.x + 130, y: display.workArea.y + 38 }
      overlay.webContents.sendInputEvent({ type: 'mouseMove', ...center, movementX: 3, movementY: -3 })
      await pause(100)
      overlay.webContents.sendInputEvent({ type: 'mouseUp', ...center, button: 'left', clickCount: 1 })
      for (let frame = 0; frame < 12; frame++) {
        await pause(30)
        assert(Math.abs(overlay.getBounds().width - baseWidth) <= 1, 'snap width ' + overlay.getBounds().width + ' vs ' + baseWidth)
        assert.equal(await lyric('getComputedStyle(document.querySelector("#surface")).transform'), 'none')
        assert(Math.abs((await surface()).width - region.width) <= 1, 'capsule width stays fixed')
      }
      await until(() => overlay.getPosition()[1] === display.workArea.y, 'spring snap')
      check(pointerChanges.get(overlay)?.ignore, 'top snap keeps size fixed and releases pointer')
    } finally { screen.getCursorScreenPoint = nativeCursor }

    const unlockedRegion = await surface()
    await move(Math.round(unlockedRegion.x+unlockedRegion.width/2), Math.round(unlockedRegion.y+unlockedRegion.height/2))
    await move(1,1)
    await move(Math.round(unlockedRegion.x+unlockedRegion.width/2), Math.round(unlockedRegion.y+unlockedRegion.height/2))
    await lyric('document.querySelector("#unlock").click(); void 0')
    await until(() => lyric('document.querySelector("#overlay").dataset.locked === "true"'), 'lock')
    await move(1, 1)
    await move(center.x, center.y)
    check(pointerChanges.get(overlay)?.ignore, 'locked lyrics pass pointer through')
    const lockedRegion = await surface()
    const edge = { x:Math.round(lockedRegion.right-28), y:Math.round(lockedRegion.top+15) }
    await move(edge.x,edge.y)
    check(await lyric('!document.querySelector("#controls").inert && getComputedStyle(document.querySelector("#close")).visibility==="hidden"') && pointerChanges.get(overlay)?.ignore, 'edge reveals toolbar unlock and preserves lyric click-through')
    const lockPoint = await lyric('(()=>{const b=document.querySelector("#unlock").getBoundingClientRect();return {x:Math.round(b.x+b.width/2),y:Math.round(b.y+b.height/2)}})()')
    await move(lockPoint.x,lockPoint.y)
    check(pointerChanges.get(overlay)?.ignore===false, 'locked toolbar only captures over the lock')
    await lyric('document.querySelector("#unlock").click();void 0')
    await until(() => lyric('document.querySelector("#overlay").dataset.locked === "false"'), 'edge unlock')
    await page('window.desktopLyrics.configure({mode:"clear"})')
    await until(() => lyric('document.querySelector("#overlay").dataset.mode === "clear"'), 'transparent mode')
    await page('window.desktopLyrics.configure({font:"serif",size:44,color:"#ffd3de"})')
    await until(() => lyric('document.querySelector("#overlay").dataset.font === "serif"'), 'font preferences')
    check(await lyric('getComputedStyle(document.querySelector("#surface")).backgroundColor === "rgba(0, 0, 0, 0)" && getComputedStyle(document.querySelector(".original")).fontSize === "44px"'), 'transparent mode applies independent typography')
    check(await lyric('getComputedStyle(document.querySelector("#cover")).display==="none" && getComputedStyle(document.querySelector(".island-wave")).display==="none"'), 'transparent mode is text only')
    if (process.env.PRISM_UI_CAPTURES) fs.writeFileSync(path.join(process.env.PRISM_UI_CAPTURES, 'prism-overlay-clear.png'), (await overlay.webContents.capturePage()).toPNG())
    await lyric('document.querySelector("#close").click(); void 0')
    await until(() => overlay.isDestroyed(), 'destroyed overlay')
    check(!(await page('window.desktopLyrics.status()')).open, 'close releases window and updates owner')

    check(await page('(()=>{const b=document.querySelector(".library-content [data-prism-player-bar]"),a=b.querySelector(".volume-control").getBoundingClientRect(),q=b.querySelector(".queue-trigger").getBoundingClientRect();return b.querySelector(".volume-slider input").getBoundingClientRect().width>=85 && a.right<=q.left && getComputedStyle(b.querySelector(".queue-trigger")).backgroundColor==="rgba(0, 0, 0, 0)"})()'), 'homepage volume precedes clear queue button')
    await click('.playing-song-entry')
    await until(() => page('!!document.querySelector(".cover-layout .volume-slider")'), 'cover flow')
    const coverVolume = '.cover-layout .volume-control'
    await until(() => page('document.querySelector(".now-playing-dialog")?.open'), 'immersive dialog')
    await pause(800)
    check(await page('document.querySelector(".cover-layout .volume-slider").inert'), 'Cover Flow volume starts icon-only')
    const rect = await page('document.querySelector(' + JSON.stringify(coverVolume + ' button') + ').getBoundingClientRect().toJSON()')
    main.webContents.sendInputEvent({ type: 'mouseMove', x: Math.round(rect.x + rect.width/2), y: Math.round(rect.y + rect.height/2) })
    await until(() => page('!document.querySelector(".cover-layout .volume-slider").inert'), 'hover reveals volume')
    check(await page('getComputedStyle(document.querySelector(".cover-layout .queue-trigger")).backgroundColor === "rgba(0, 0, 0, 0)"'), 'Cover Flow queue has no center fill')
    await pause(450)
    const slider = await page('document.querySelector(".cover-layout input[aria-label=音量]").getBoundingClientRect().toJSON()')
    check(slider.left >= rect.right - 1 && slider.width >= 95 && slider.right <= await page('innerWidth'), 'Cover Flow volume expands to the right inside the console')
    const moveVolume = (fraction, type) => main.webContents.sendInputEvent({
      type, x:Math.round(slider.left+slider.width*fraction), y:Math.round(slider.top+slider.height/2), button:'left', clickCount:1
    })
    moveVolume(.32,'mouseMove')
    moveVolume(.32,'mouseDown')
    moveVolume(.77,'mouseMove')
    moveVolume(.77,'mouseUp')
    await until(() => page('Number(document.querySelector(".cover-layout input[aria-label=音量]").value)>.65'), 'drag right')
    moveVolume(.77,'mouseDown')
    moveVolume(.27,'mouseMove')
    moveVolume(.27,'mouseUp')
    await until(() => page('Number(document.querySelector(".cover-layout input[aria-label=音量]").value)<.4'), 'drag left')
    main.webContents.sendInputEvent({ type:'mouseMove', x:95,y:90 })
    await until(() => page('document.querySelector(".cover-layout .volume-slider").inert'), 'slider retracts')
    check(true,'native volume drag works in both directions and retracts')
    await click('.now-playing-header button[aria-pressed]')
    await until(() => page('!!document.querySelector(".playlist-add-trigger")'), 'lyric playlist button')
    await click('.playlist-add-trigger')
    check(await page('!!document.querySelector("dialog.now-playing-dialog .add-playlist-menu[role=menu]")'), 'lyric view opens the playlist menu inside its dialog')
    console.log(JSON.stringify({ displays: screen.getAllDisplays().length, checks }))
    app.exit(0)
  } catch (error) {
    console.error(JSON.stringify(checks), error)
    app.exit(1)
  }
}))
require(mainEntry)
