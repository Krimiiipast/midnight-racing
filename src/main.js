import { sound } from './audio.js'
import { records } from './records.js'
import { career, earned, save, replaceCareer } from './profile.js'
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
    for (const id of ['engine', 'ambient', 'effects', 'difficulty', 'sensitivity', 'weather'])
      if (prefs[id] != null) $('#' + id).value = prefs[id]
  }
} catch {}
for (const el of document.querySelectorAll('#options select'))
  if (el.selectedIndex < 0) el.selectedIndex = el.id === 'quality' || el.id === 'difficulty' ? 1 : 0
const initial = findCar(career.selected ?? selectedId)
selectedId = career.owned.includes(initial.id) && earned(career, initial.unlock) ? initial.id : 'coupe'
function preferences() {
  $('#audio use').setAttribute('href', muted || !Number(volume.value) ? '#mute' : '#sound')
  $('#audio').setAttribute('aria-pressed', String(!muted))
  audio?.settings(
    mode === 'drive' && !muted ? volume.value / 100 : 0,
    $('#engine').value / 100,
    $('#ambient').value / 100,
    $('#effects').value / 100,
  )
  try {
    localStorage.setItem(
      'mr-settings',
      JSON.stringify({
        quality: quality.value,
        ambient: $('#ambient').value,
        engine: $('#engine').value,
        effects: $('#effects').value,
        difficulty: $('#difficulty').value,
        volume: volume.value,
        muted,
        car: selectedId,
        weather: $('#weather').value,
        sensitivity: $('#sensitivity').value,
        lighting: $('#lighting').value,
      }),
    )
  } catch {}
}
let audio
preferences()
volume.oninput = () => {
  muted = false
  preferences()
}
for (const id of ['ambient', 'engine', 'effects', 'difficulty', 'sensitivity', 'weather'])
  $('#' + id).oninput = preferences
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
window.addEventListener('pagehide', () => save())
function showMenu(pause) {
  $('#saveWarning').hidden = save()
  $('#records').hidden = true
  $('#fresh').hidden = pause
  cancelAnimationFrame(animation)
  mode = 'menu'
  paused = pause
  menu.hidden = home.hidden = false
  options.hidden = hud.hidden = true
  $('#play span').textContent = paused ? 'Продолжить' : 'Продолжить игру'
  $('#exit').hidden = !paused
  $('#cars').hidden = paused
  $('#garage').hidden = true
  keys.clear()
  select(0)
  preferences()
}
let destination
$('#stats').onclick = () => {
  mode = 'records'
  home.hidden = true
  $('#records').hidden = false
  records((spot) => {
    destination = spot
    showMenu(paused)
    $('#play').click()
  }, paused && game.events.active)
}
$('#closeRecords').onclick = () => showMenu(paused)
function replace(raw) {
  try {
    replaceCareer(raw)
    location.reload()
  } catch (e) {
    alert('Не удалось изменить карьеру. ' + e.message)
  }
}
$('#fresh').onclick = () => {
  if (confirm('Начать новую игру? Текущий прогресс будет сброшен. Копию можно скачать в настройках.'))
    replace(null)
}
$('#export').onclick = () => {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([JSON.stringify(career, null, 2)], { type: 'application/json' }))
  link.download = 'Midnight-Racing-v4.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 5000)
}
$('#import').onclick = () => $('#file').click()
$('#file').onchange = async (e) => {
  const file = e.target.files[0]
  e.target.value = ''
  if (!file) return
  if (file.size > 500000) return alert('Слишком большой файл')
  try {
    const raw = await file.text()
    if (confirm('Заменить текущую карьеру сохранением из файла?')) replace(raw)
  } catch {
    alert('Файл недоступен')
  }
}
$('#cars').onclick = () => openGarage(false)
async function openGarage(workshop) {
  if (workshop) {
    if (mode !== 'drive') return
    cancelAnimationFrame(animation)
    keys.clear()
    hud.hidden = true
  } else if (mode !== 'menu' || paused) return
  mode = 'loading'
  $('#status').hidden = false
  preferences()
  $('#status').textContent = 'Загрузка гаража…'
  try {
    if (!garage) {
      const { showroom } = await import('./garage.js')
      garage = showroom((id) => {
        selectedId = id
        career.selected = id
        save()
        preferences()
        showMenu(false)
        $('#play').click()
      })
    }
    menu.hidden = true
    garage(selectedId, workshop ? { player: game.player, close: closeWorkshop } : null)
    mode = workshop ? 'workshop' : 'garage'
  } catch (error) {
    console.error(error)
    showMenu(workshop)
    $('#status').textContent = 'Гараж недоступен. Проверьте WebGL 2.'
    return
  }
  $('#status').hidden = true
}
function resume() {
  mode = 'drive'
  keys.clear()
  hud.hidden = false
  last = performance.now()
  preferences()
  animation = requestAnimationFrame(frame)
}
function closeWorkshop(fix = false) {
  $('#garage').hidden = true
  game.applyBuild(fix)
  game.player.v = game.player.side = game.player.accel = game.player.kmh = 0
  resume()
}
$('#leave').onclick = () => (mode === 'workshop' ? closeWorkshop() : showMenu(false))
function toggleMap() {
  if (mode === 'drive') {
    cancelAnimationFrame(animation)
    mode = 'map'
    keys.clear()
    $('#atlas').hidden = false
    hud.hidden = true
    preferences()
    game.showMap()
  } else if (mode === 'map') {
    $('#atlas').hidden = true
    resume()
  }
}
$('#closeMap').onclick = $('#map').onclick = toggleMap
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
    boost: keys.has('ShiftLeft') || keys.has('ShiftRight'),
  }
  const state = game.tick(dt, input)
  audio?.update(state, input)
  animation = requestAnimationFrame(frame)
}
$('#play').onclick = async () => {
  if (mode !== 'menu') return
  mode = 'loading'
  $('#choices').hidden = true
  $('#status').hidden = false
  $('#status').textContent = 'Загрузка города…'
  try {
    if (window.AudioContext) {
      audio ??= sound()
      audio.resume()
    }
    if (!game) {
      const { createGame } = await import('./game.js')
      game = await createGame(() => openGarage(true))
    }
    game.configure(
      Number(quality.value),
      $('#lighting').value,
      Number($('#difficulty').value),
      $('#weather').value,
    )
    if (!paused) {
      if(findCar(selectedId).local)await (await import('./car.js')).prepareCar(findCar(selectedId))
      game.restart(findCar(selectedId))
      audio?.start()
    }
    if (destination) {
      game.waypoint(destination)
      destination = null
    }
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
    if (code === 'KeyM') toggleMap()
    if (code === 'KeyX') game.dismiss()
    if (code === 'KeyF') game.repair()
    if (code === 'KeyR') game.reset()
    if (code === 'KeyC') game.changeView()
  } else if (mode === 'map') {
    if (!e.repeat && (code === 'KeyM' || code === 'Escape')) toggleMap()
  } else if (mode === 'workshop') {
    if (code === 'Escape') closeWorkshop()
  } else if (mode === 'garage') {
    if (code === 'Escape') showMenu(false)
    if (code === 'ArrowLeft') $('#previous').click()
    if (code === 'ArrowRight') $('#next').click()
    if (code === 'Enter') {
      e.preventDefault()
      $('#choose').click()
    }
  } else if ((mode === 'settings' || mode === 'records') && code === 'Escape') showMenu(paused)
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
window.addEventListener('pointerdown', (e) => {
  if (mode === 'drive' && e.button === 0 && e.target.matches('body>canvas'))
    e.target.setPointerCapture(e.pointerId)
})
window.addEventListener('pointermove', (e) => {
  if (
    mode === 'drive' &&
    e.buttons & 1 &&
    e.target.matches('body>canvas') &&
    e.target.hasPointerCapture(e.pointerId)
  )
    game.drag((e.movementX * $('#sensitivity').value) / 100, (e.movementY * $('#sensitivity').value) / 100)
})
window.addEventListener(
  'wheel',
  (e) => {
    if (mode === 'drive') {
      e.preventDefault()
      game.zoom(e.deltaY * (e.deltaMode === 1 ? 16 : 1))
    }
  },
  { passive: false },
)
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
