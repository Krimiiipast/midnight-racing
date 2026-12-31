import { sound } from './audio.js'
import { records } from './records.js'
import { career, earned, save, active } from './profile.js'
import './style.css'
import { profiles, download, hasLegacy } from './slots.js'
import { installModels } from './imports.js'
import { findCar, extras } from './fleet.js'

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

const graphics = [
  'mirror',
  'mirrorQuality',
  'reflection',
  'headlightQuality',
  'modelQuality',
  'textureQuality',
  'trees',
  'shadows',
  'drops',
  'distance',
  'density',
  'raceDensity',
  'consumption',
]
const settings = () => Object.fromEntries(graphics.map((id) => [id, Number($('#' + id).value)]))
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
    for (const id of [...graphics, 'engine', 'ambient', 'effects', 'difficulty', 'sensitivity', 'weather'])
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
        ...settings(),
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
for (const id of [...graphics, 'ambient', 'engine', 'effects', 'difficulty', 'sensitivity', 'weather'])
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
let inside = false,
  back,
  clickAudio
const refresh = () => showMenu(paused)
function panel(title, close = refresh) {
  mode = 'panel'
  back = close
  home.hidden = options.hidden = $('#records').hidden = true
  menu.hidden = $('#panel').hidden = false
  $('#panelTitle').textContent = title
  const body = $('#panelBody')
  body.replaceChildren()
  $('#panel').scrollTop = 0
  return body
}
$('#panelBack').onclick = () => back()
const profilesUI = profiles(
  panel,
  () => {
    destination = null
    inside = !!active
    const current = findCar(career.selected)
    selectedId = career.owned.includes(current.id) && earned(career, current.unlock) ? current.id : 'coupe'
    showMenu(false)
  },
  refresh,
)
window.addEventListener('pagehide', () => {
  if (inside) save()
})
function showMenu(pause) {
  if (inside && active) $('#saveWarning').hidden = save()
  for (const id of ['panel', 'options', 'records', 'garage', 'hud', 'status']) $('#' + id).hidden = true
  cancelAnimationFrame(animation)
  mode = 'menu'
  paused = pause
  menu.hidden = home.hidden = false
  const page = paused ? 'a' : inside ? 'p' : 'h'
  home.dataset.page = page
  for (const b of buttons) b.hidden = !b.dataset.mode.includes(page)
  $('#play span').textContent = paused ? 'Продолжить' : inside ? 'Свободная езда' : 'Продолжить игру'
  $('#retry').hidden = !(paused && ['running', 'countdown'].includes(game.events.phase))
  $('#skyMenu').hidden = !paused || game.events.active
  $('#manual').hidden = !active
  $('#slots').title = paused ? 'Загрузить или сохранить' : 'Сохранения'
  $('#owned').disabled = !!(paused && game.events.active)
  $('#identity').textContent =
    (paused ? 'Пауза　/　' : '') + (active ? career.name + '　·　' + findCar(selectedId).name : '')
  $('#garage').hidden = true
  keys.clear()
  select(buttons.findIndex((b) => !b.hidden))
  preferences()
}
let destination
$('#stats').onclick = () => {
  if (!active) return profilesUI.list()
  mode = 'records'
  home.hidden = true
  $('#records').hidden = false
  records((spot) => {
    destination = spot
    inside = true
    refresh()
    $('#play').click()
  }, paused && game.events.active)
}
$('#closeRecords').onclick = refresh
$('#fresh').onclick = () => profilesUI.fresh()
$('#slots').onclick = profilesUI.list
$('#manual').onclick = () => {
  $('#manual').textContent = save() ? 'Сохранено · ' + new Date().toLocaleTimeString() : 'Ошибка сохранения'
  $('#saveWarning').hidden = !$('#manual').textContent.startsWith('Ошибка')
  if ($('#saveWarning').hidden)
    $('#identity').textContent = career.name + ' · Сохранено ' + new Date().toLocaleTimeString()
}
$('#export').onclick = () => (active ? download(career) : profilesUI.list())
$('#import').onclick = () => $('#file').click()
$('#authors').onclick = () => {
  const body = panel('Авторы', () => {
    $('#panel').hidden = true
    $('#settings').click()
  })
  body.innerHTML =
    '<p>Midnight Racing · Krimiiipast</p><p>Карта · <a target="_blank" rel="noopener" href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a> · ODbL</p><p>Пользовательские модели · Sketchfab<br><a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">Creative Commons Attribution (CC BY)</a> по данным игрока. Авторство и версия лицензии требуют подтверждения. Адаптация для игры — конвертация в GLB, материалы, масштаб и раздельные колёса.</p>'
  for (const c of extras) {
    const el = document.createElement('article')
    el.textContent =
      c.name + ' · автор не указан · ' + (findCar(c.id).id === c.id ? 'подключено' : c.id + '.glb')
    body.append(el)
  }
  const b = document.createElement('button')
  b.textContent = 'Подключить локальные GLB'
  b.onclick = () => $('#models').click()
  body.append(b)
}
$('#models').onchange = async (e) => {
  const files = [...e.target.files]
  e.target.value = ''
  if (!files.length || !confirm('Подключить модели на этом устройстве и перезагрузить игру?')) return
  try {
    if (inside && !save()) throw Error('Сначала экспортируйте карьеру')
    await installModels(files)
    location.reload()
  } catch (e) {
    alert(e.message)
  }
}
$('#about').onclick = () => {
  const body = panel('Midnight Racing 0.7')
  body.innerHTML =
    '<p>CARBON · Custom &amp; World · Смоленск и южные трассы</p><p>Выбери профиль и автомобиль. На карте M отметь событие, доедь до флага и нажми E. Победы открывают новые машины и детали для мастерских.</p><p>Карьера хранится в этом браузере. Экспорт JSON доступен в сохранениях.</p><button>Авторы и модели</button>'
  body.querySelector('button').onclick = () => $('#authors').click()
}
document.addEventListener('click', (e) => {
  if (muted || !window.AudioContext || !e.target.closest('button')) return
  try {
    const a = (clickAudio ??= new AudioContext()),
      osc = a.createOscillator(),
      gain = a.createGain()
    osc.frequency.setValueAtTime(740, a.currentTime)
    osc.frequency.exponentialRampToValueAtTime(340, a.currentTime + 0.06)
    gain.gain.value = (volume.value * $('#effects').value) / 100000
    gain.gain.setTargetAtTime(0, a.currentTime, 0.018)
    osc.connect(gain).connect(a.destination)
    osc.start()
    osc.stop(a.currentTime + 0.085)
  } catch {}
})
$('#owned').onclick = () => (active ? openGarage(false, true) : profilesUI.list())
$('#mapPause').onclick = () => {
  mode = 'drive'
  menu.hidden = true
  toggleMap()
}
$('#cars').onclick = () => openGarage(false)
function service(shop) {
  if (!shop.kind) return openGarage(true)
  if (mode !== 'drive') return
  cancelAnimationFrame(animation)
  keys.clear()
  hud.hidden = true
  paused = true
  if (shop.kind === 'dealer') {
    mode = 'menu'
    return openGarage(false)
  }
  const close = () => {
    menu.hidden = $('#panel').hidden = true
    resume()
  }
  const body = panel(shop.name, close)
  preferences()
  const wash = shop.kind === 'wash',
    id = game.player.spec.id
  const amount = wash ? career.dirt[id] : 1 - career.fuel[id]
  const price = wash ? 90 : Math.ceil(amount * 640)
  body.innerHTML = '<p></p><button id="payService"></button>'
  body.firstChild.textContent =
    findCar(id).name +
    '　·　' +
    (wash ? 'Грязь ' + Math.round(amount * 100) + '%' : 'Бак ' + Math.round((1 - amount) * 100) + '%') +
    '　·　' +
    career.cash +
    ' ₽'
  const pay = $('#payService')
  pay.disabled = amount <= 0 || price > career.cash
  pay.textContent =
    amount <= 0
      ? wash
        ? 'Машина чистая'
        : 'Полный бак'
      : (wash ? 'Вымыть' : 'Заправить') + ' · ' + price + ' ₽'
  pay.onclick = () => {
    career.cash -= price
    if (wash) {
      game.player.washing = 1.6
      career.dirt[id] = 0
    } else career.fuel[id] = 1
    save()
    close()
  }
  if (!wash) {
    const b = document.createElement('button')
    b.textContent = 'Сменить автомобиль'
    b.onclick = () => {
      $('#panel').hidden = true
      mode = 'menu'
      openGarage(false, true)
    }
    body.append(b)
  }
}
$('#switchCar').onclick = () => {
  game.applyBuild(false)
  paused = true
  mode = 'menu'
  openGarage(false, true)
}
async function openGarage(workshop, ownedOnly = false) {
  if (workshop) {
    if (mode !== 'drive') return
    cancelAnimationFrame(animation)
    keys.clear()
    hud.hidden = true
  } else if (mode !== 'menu') return
  mode = 'loading'
  $('#status').hidden = false
  preferences()
  $('#status').textContent = 'Загрузка гаража…'
  try {
    if (!garage) {
      const { showroom } = await import('./garage.js')
      garage = showroom((id) => {
        if (!active) {
          $('#garage').hidden = true
          profilesUI.fresh()
          return
        }
        inside = true
        selectedId = id
        career.selected = id
        save()
        preferences()
        if (paused) game.swap(findCar(id))
        refresh()
        $('#play').click()
      })
    }
    menu.hidden = true
    $('#switchCar').hidden = !workshop
    garage(selectedId, workshop ? { player: game.player, close: closeWorkshop } : null, ownedOnly)
    mode = workshop ? 'workshop' : 'garage'
  } catch (error) {
    console.error(error)
    showMenu(workshop || paused)
    $('#status').hidden = false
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
$('#leave').onclick = () => (mode === 'workshop' ? closeWorkshop() : refresh())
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
function settingsPage(tab) {
  for (const el of options.querySelectorAll('[data-section]')) el.hidden = el.dataset.section !== tab
  for (const el of options.querySelectorAll('[data-tab]'))
    el.setAttribute('aria-pressed', String(el.dataset.tab === tab))
  options.scrollTop = 0
}
for (const btn of options.querySelectorAll('[data-tab]')) btn.onclick = () => settingsPage(btn.dataset.tab)
$('#skyMenu').onclick = () => {
  $('#settings').click()
  settingsPage('environment')
}
$('#retry').onclick = () => {
  if (paused && game.retry()) $('#play').click()
}
$('#settings').onclick = () => {
  settingsPage('graphics')
  mode = 'settings'
  home.hidden = true
  options.hidden = false
}
$('#back').onclick = () => showMenu(paused)
$('#exit').onclick = () => {
  if (!save() && !confirm('Не удалось сохранить прогресс. Всё равно выйти?')) return
  inside = false
  destination = null
  showMenu(false)
}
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
  if (!inside) {
    if (!active) return profilesUI.list()
    inside = true
    return showMenu(false)
  }
  $('#choices').hidden = true
  $('#status').hidden = false
  $('#status').textContent = 'CARBON　/　Загрузка города…'
  try {
    if (window.AudioContext) {
      audio ??= sound()
      audio.resume()
    }
    if (!game) {
      const { createGame } = await import('./game.js')
      game = await createGame(service)
    }
    game.configure(
      Number(quality.value),
      $('#lighting').value,
      Number($('#difficulty').value),
      $('#weather').value,
      settings(),
    )
    if (paused) game.applyBuild(false)
    if (!paused) {
      if (findCar(selectedId).local) await (await import('./car.js')).prepareCar(findCar(selectedId))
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
    $('#status').hidden = false
    $('#status').textContent = findCar(selectedId).local
      ? 'Не удалось загрузить машину. Проверьте GLB в разделе «Авторы» или выберите другую модель.'
      : 'Не удалось запустить игру. Проверьте поддержку WebGL 2 и обновите страницу.'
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
    const driver = game.player
    if (code === 'KeyH') driver.hazards = !driver.hazards
    if (code === 'KeyL') driver.lights = driver.lights == null ? !driver.autoLights : undefined
    if (code === 'KeyG') driver.fogLamps = !driver.fogLamps
    if (code === 'BracketLeft' || code === 'BracketRight') {
      const turn = code === 'BracketLeft' ? -1 : 1
      driver.turn = driver.turn === turn ? 0 : turn
    }
    if (code === 'KeyE' || code === 'Enter') game.accept()
    if (code === 'KeyM') toggleMap()
    if (code === 'KeyX') game.dismiss()
    if (code === 'KeyF') game.repair()
    if (code === 'KeyR') game.reset()
    if (code === 'KeyV') {
      $('#mirror').value = String(1 - settings().mirror)
      game.mirror(settings().mirror)
      preferences()
    }
    if (code === 'KeyC') game.changeView()
  } else if (mode === 'map') {
    if (!e.repeat && (code === 'KeyM' || code === 'Escape')) toggleMap()
  } else if (mode === 'workshop') {
    if (code === 'Escape') closeWorkshop()
  } else if (mode === 'garage') {
    if (e.target.matches('select') && code !== 'Escape') return
    if (code === 'Escape') refresh()
    if (code === 'ArrowLeft') $('#previous').click()
    if (code === 'ArrowRight') $('#next').click()
    if (code === 'Enter' && !e.target.matches('button')) {
      e.preventDefault()
      $('#choose').click()
    }
  } else if (mode === 'panel' && code === 'Escape') back()
  else if ((mode === 'settings' || mode === 'records') && code === 'Escape') showMenu(paused)
  else if (mode === 'menu') {
    const visible = buttons.filter((b) => !b.hidden && !b.disabled)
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

showMenu(false)
if (hasLegacy() && !active) profilesUI.list()
