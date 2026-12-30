import './style.css'
import { findCar } from './fleet.js'

const $ = (s) => document.querySelector(s)
const menu = $('#menu'),
  home = $('#home'),
  options = $('#options'),
  hud = $('#hud')
const buttons = [...document.querySelectorAll('#choices button')]
const keys = new Set()
let animation,
  selected = 0,
  mode = 'menu',
  game,
  last = 0,
  paused = false,
  hintTimer
let context, master, motor, engine, skid, crash
const quality = $('#quality'),
  volume = $('#volume')
let muted = false,
  selectedId = 'coupe',
  garage
try {
  const prefs = JSON.parse(localStorage.getItem('mr-settings'))
  if (prefs) {
    quality.value = prefs.quality
    $('#lighting').value = prefs.lighting ?? 'night'
    volume.value = prefs.volume
    muted = prefs.muted
    selectedId = findCar(prefs.car).id
  }
} catch {}
function preferences() {
  $('#audio use').setAttribute('href', muted || !Number(volume.value) ? '#mute' : '#sound')
  $('#audio').setAttribute('aria-pressed', String(!muted))
  if (master)
    master.gain.setTargetAtTime(
      mode === 'drive' && !muted ? Number(volume.value) / 100 : 0,
      context.currentTime,
      0.04,
    )
  try {
    localStorage.setItem(
      'mr-settings',
      JSON.stringify({
        quality: quality.value,
        volume: volume.value,
        muted,
        car: selectedId,
        lighting: $('#lighting').value,
      }),
    )
  } catch {}
}
function initAudio() {
  if (!window.AudioContext) return
  if (context) {
    context.resume()
    return
  }
  context = new AudioContext()
  master = context.createGain()
  master.gain.value = 0
  master.connect(context.destination)
  motor = context.createOscillator()
  motor.type = 'sawtooth'
  const filter = context.createBiquadFilter()
  filter.frequency.value = 245
  engine = context.createGain()
  motor.connect(filter).connect(engine).connect(master)
  motor.start()
  const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  const noise = context.createBufferSource()
  noise.buffer = buffer
  noise.loop = true
  function channel(hz) {
    const effect = context.createBiquadFilter()
    effect.type = 'bandpass'
    effect.frequency.value = hz
    const gain = context.createGain()
    gain.gain.value = 0
    noise.connect(effect).connect(gain).connect(master)
    return gain
  }
  skid = channel(1500)
  crash = channel(110)
  noise.start()
}
preferences()
volume.oninput = () => {
  muted = false
  preferences()
}
quality.onchange = preferences
$('#lighting').onchange = preferences
$('#audio').onclick = () => {
  if (Number(volume.value) === 0) {
    volume.value = 45
    muted = false
  } else muted = !muted
  preferences()
}
$('#fullscreen').hidden = !document.fullscreenEnabled
$('#fullscreen').onclick = () =>
  document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()

function select(n) {
  selected = n
  buttons.forEach((b, i) => b.classList.toggle('selected', i === n))
}
buttons.forEach((b, i) => (b.onpointerenter = () => select(i)))
function showMenu(pause) {
  cancelAnimationFrame(animation)
  mode = 'menu'
  paused = pause
  menu.hidden = home.hidden = false
  options.hidden = hud.hidden = true
  $('#play span').textContent = paused ? 'Продолжить' : 'Свободная езда'
  $('#exit').hidden = !paused
  $('#cars').hidden = paused
  $('#garage').hidden = true
  keys.clear()
  select(0)
  preferences()
}
$('#cars').onclick = async () => {
  if (mode !== 'menu' || paused) return
  mode = 'loading'
  $('#status').hidden = false
  $('#status').textContent = 'Загрузка гаража…'
  try {
    if (!garage) {
      const { showroom } = await import('./garage.js')
      garage = showroom((id) => {
        selectedId = id
        preferences()
        showMenu(false)
        $('#play').click()
      })
    }
    menu.hidden = true
    garage(selectedId)
    mode = 'garage'
  } catch (error) {
    console.error(error)
    showMenu(false)
    $('#status').textContent = 'Гараж недоступен. Проверьте WebGL 2.'
    return
  }
  $('#status').hidden = true
}
$('#leave').onclick = () => showMenu(false)
$('#settings').onclick = () => {
  mode = 'settings'
  home.hidden = true
  options.hidden = false
}
$('#back').onclick = () => showMenu(paused)
$('#exit').onclick = () => showMenu(false)
$('#pauseBtn').onclick = () => showMenu(true)

function frame(now) {
  if (mode !== 'drive') return
  const dt = Math.max(0, Math.min((now - last) / 1000, 0.1))
  last = now
  const input = {
    up: keys.has('KeyW') || keys.has('ArrowUp'),
    down: keys.has('KeyS') || keys.has('ArrowDown'),
    left: keys.has('KeyA') || keys.has('ArrowLeft'),
    right: keys.has('KeyD') || keys.has('ArrowRight'),
    hand: keys.has('Space'),
  }
  const { rpm, impact, slip } = game.tick(dt, input)
  if (context) {
    const t = context.currentTime
    motor.frequency.setTargetAtTime(33 + rpm * 126, t, 0.052)
    engine.gain.setTargetAtTime(input.up || input.down ? 0.24 : 0.11, t, 0.08)
    skid.gain.setTargetAtTime(Math.min(0.22, Math.max(0, slip - 2) * 0.025), t, 0.07)
    if (impact > 3) {
      crash.gain.setValueAtTime(Math.min(1, impact * 0.05), t)
      crash.gain.setTargetAtTime(0, t, 0.11)
    }
  }
  animation = requestAnimationFrame(frame)
}
$('#play').onclick = async () => {
  if (mode !== 'menu') return
  mode = 'loading'
  $('#choices').hidden = true
  $('#status').hidden = false
  $('#status').textContent = 'Загрузка города…'
  try {
    initAudio()
    if (!game) {
      const { createGame } = await import('./game.js')
      game = await createGame()
    }
    game.configure(Number(quality.value), $('#lighting').value)
    if (!paused) game.restart(findCar(selectedId))
    keys.clear()
    mode = 'drive'
    menu.hidden = true
    hud.hidden = false
    $('#hint').hidden = paused
    clearTimeout(hintTimer)
    hintTimer = setTimeout(() => ($('#hint').hidden = true), 7500)
    preferences()
    last = performance.now()
    frame(last)
    $('#status').hidden = true
  } catch (error) {
    console.error(error)
    showMenu(false)
    $('#status').textContent = 'Не удалось запустить игру. Проверьте поддержку WebGL 2 и обновите страницу.'
  } finally {
    $('#choices').hidden = false
  }
}

window.addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey) return
  const code = e.code
  if (mode === 'drive') {
    e.preventDefault()
    keys.add(code)
    if (e.repeat) return
    if (code === 'Escape') showMenu(true)
    if (code === 'KeyE' || code === 'Enter') game.accept()
    if (code === 'KeyX') game.dismiss()
    if (code === 'KeyF') game.repair()
    if (code === 'KeyR') game.reset()
    if (code === 'KeyC') game.changeView()
  } else if (mode === 'garage') {
    if (code === 'Escape') showMenu(false)
    if (code === 'ArrowLeft') $('#previous').click()
    if (code === 'ArrowRight') $('#next').click()
    if (code === 'Enter') {
      e.preventDefault()
      $('#choose').click()
    }
  } else if (mode === 'settings' && code === 'Escape') showMenu(paused)
  else if (mode === 'menu') {
    const visible = buttons.filter((b) => !b.hidden)
    const count = visible.length
    if (['ArrowDown', 'KeyS', 'ArrowUp', 'KeyW'].includes(code)) {
      e.preventDefault()
      select(
        buttons.indexOf(
          visible[
            (visible.indexOf(buttons[selected]) + (['ArrowDown', 'KeyS'].includes(code) ? 1 : count - 1)) %
              count
          ],
        ),
      )
      buttons[selected].focus({ preventScroll: true })
    }
    if (code === 'Enter' && document.activeElement === document.body) buttons[selected].click()
    if (code === 'Escape' && paused && !e.repeat) $('#play').click()
  }
})
window.addEventListener('pointerdown',e=>{
  if(mode==='drive'&&e.button===0&&e.target.matches('body>canvas'))e.target.setPointerCapture(e.pointerId)
})
window.addEventListener('pointermove',e=>{
 if(mode==='drive'&&e.buttons&1&&e.target.matches('body>canvas')&&e.target.hasPointerCapture(e.pointerId))game.drag(e.movementX,e.movementY)
})
window.addEventListener('wheel',e=>{
 if(mode==='drive'){e.preventDefault();game.zoom(e.deltaY*(e.deltaMode===1?16:1))}
},{passive:false})
window.addEventListener('keyup', (e) => keys.delete(e.code))
window.addEventListener('blur', () => {
  keys.clear()
  if (mode === 'drive') showMenu(true)
})
for (const b of document.querySelectorAll('[data-key]')) {
  b.onpointerdown = (e) => {
    b.setPointerCapture(e.pointerId)
    keys.add(b.dataset.key)
  }
  b.onlostpointercapture = () => keys.delete(b.dataset.key)
  b.oncontextmenu = (e) => e.preventDefault()
}
