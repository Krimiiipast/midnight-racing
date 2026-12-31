import { styleEditor } from './studio.js'
import { design } from './design.js'
import {
  career,
  buildFor,
  parts,
  earned,
  condition,
  save,
  money,
  carPrices,
  buyCar,
  quote,
  install,
  costs,
  item,
  repairCost,
  tuned,
  level,
} from './profile.js'
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { active } from './profile.js'
import { showcase } from './showcase.js'
import { badge } from './performance.js'
import { fleet as allCars, passport, sprint } from './fleet.js'
import { factoryCar, prepareCar } from './car.js'
import { spawn } from './drive.js'
import { paint } from './textures.js'

const $ = (s) => document.querySelector(s)
export function showroom(onChoose) {
  const renderer = new T.WebGLRenderer({ antialias: true })
  const canvas = renderer.domElement
  $('#studio').append(canvas)
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(36, 1, 0.1, 80)
  scene.background = new T.Color(0x101622)
  scene.fog = new T.Fog(0x121825, 10, 26)
  const room = new RoomEnvironment()
  const env = new T.PMREMGenerator(renderer)
  scene.environment = env.fromScene(room, 0.03).texture
  env.dispose()
  room.dispose()
  const controls = new OrbitControls(camera, canvas)
  controls.target.set(0, 0.72, 0)
  controls.minDistance = 3.35
  controls.maxDistance = 10.3
  controls.mouseButtons.MIDDLE = controls.mouseButtons.RIGHT = null
  controls.enableDamping = true
  controls.dampingFactor = 0.16
  controls.minPolarAngle = 0.22
  controls.maxPolarAngle = Math.PI / 2 - 0.025
  controls.enablePan = false
  const mesh = (g, m, y) => {
    const item = new T.Mesh(g, m)
    item.position.y = y
    scene.add(item)
    return item
  }
  const dark = new T.MeshStandardMaterial({ color: 0x18202d, metalness: 0.65, roughness: 0.36 })
  const strip = new T.MeshBasicMaterial({ color: 0x54f4e4 })
  const wall = paint(1024, 256, (c) => {
    c.fillStyle = '#192330'
    c.fillRect(0, 0, 1024, 256)
    for (let i = 0; i < 32; i++) {
      c.fillStyle = '#27313e'
      c.fillRect(i * 32, 0, 2, 256)
    }
    c.fillStyle = '#556677'
    c.font = 'italic 900 78px sans-serif'
    c.fillText('MIDNIGHT', 104, 154)
    c.fillStyle = '#51c1bd'
    c.fillText('RACING', 544, 154)
    c.fillStyle = '#bcced6'
    c.fillRect(0, 20, 1024, 3)
  })
  wall.repeat.x = 4
  mesh(
    new T.CylinderGeometry(11, 11, 5, 64, 1, true),
    new T.MeshBasicMaterial({ map: wall, side: T.BackSide }),
    2.4,
  ).scale.x = -1
  mesh(new T.CircleGeometry(14, 80), dark, -0.09).rotation.x = -Math.PI / 2
  mesh(
    new T.CylinderGeometry(3.83, 3.88, 0.085, 96),
    new T.MeshStandardMaterial({ color: 0x1b2537, roughness: 0.6, metalness: 0.66 }),
    -0.045,
  )
  for (const r of [3.65, 3.74, 5.2])
    mesh(new T.RingGeometry(r, r + (r === 3.65 ? 0.038 : 0.011), 120), strip, 0.003).rotation.x = -Math.PI / 2
  const tube = new T.MeshBasicMaterial({ color: 0xd9f6ff })
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12
    mesh(new T.BoxGeometry(0.115, 4.7, 0.115), i % 3 ? tube : strip, 2.4).position.set(
      10.73 * Math.sin(a),
      2.4,
      10.73 * Math.cos(a),
    )
  }
  const key = new T.DirectionalLight(0xffeed9, 1.9)
  key.position.set(-3, 6, 3)
  scene.add(key, new T.HemisphereLight(0xdce9ff, 0x53566b, 1.3))
  const rim = new T.PointLight(0x6daaff, 45, 11)
  rim.position.set(1, 3, -4)
  scene.add(rim)
  let index = 0,
    model,
    scheduled = false
  function render() {
    if (scheduled) return
    scheduled = true
    requestAnimationFrame(() => {
      scheduled = false
      if (!$('#garage').hidden) {
        controls.update()
        renderer.render(scene, camera)
        const id = fleet[index]?.id
        if (
          !workshop &&
          fleet[index]?.local &&
          model?.root.parent === scene &&
          $('#modelName').textContent === fleet[index].name
        )
          shop.thumbnail(id, canvas)
      }
    })
  }
  function resize() {
    if ($('#garage').hidden) return
    const { clientWidth: w, clientHeight: h } = $('#studio')
    camera.aspect = w / h
    camera.fov = Math.max(34, Math.min(68, 45 / camera.aspect))
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(1.6, devicePixelRatio))
    renderer.setSize(w, h)
    render()
  }
  controls.addEventListener('change', render)
  window.addEventListener('resize', resize)
  let workshop, draft, fix, look
  function updateQuote() {
    const base = fleet[index],
      id = base.id,
      before = tuned(base, buildFor(career, id)),
      after = tuned(base, draft)
    $('#className').textContent = badge(before) + ' → ' + badge(after)
    const total = quote(career, id, draft, fix, look)
    $('#choose').disabled = total > career.cash
    $('#choose').textContent = total
      ? total > career.cash
        ? 'Не хватает ' + money(total - career.cash)
        : 'Купить · ' + money(total)
      : 'Сохранить и выехать'
    const delta = (key, unit) => before[key].toFixed(1) + ' → ' + after[key].toFixed(1) + ' ' + unit
    $('#difference').textContent =
      delta('power', 'л. с.') +
      '　' +
      delta('top', 'км/ч') +
      '\nТорможение ' +
      delta('braking', 'м/с²') +
      ' · Сцепление ' +
      delta('grip', '')
    model.update(
      {
        ...spawn(after),
        dirt: workshop.player.dirt,
        x: 0,
        z: 0,
        ...(fix
          ? {}
          : {
              damage: workshop.player.damage,
              front: workshop.player.front,
              rear: workshop.player.rear,
              sideDamage: workshop.player.sideDamage,
            }),
      },
      1,
    )
    render()
  }
  function editor() {
    const panel = $('#parts')
    panel.replaceChildren()
    const categories = {
      Покраска: ['palette', 'body', 'metal'],
      Винилы: ['vinyl'],
      Кузов: ['wing', 'front', 'rear', 'skirts', 'hood', 'arches', 'grille', 'pipes', 'trim'],
      Колёса: ['wheels', 'stance'],
      Освещение: ['lights'],
      Стёкла: ['tint'],
      Производительность: ['engine', 'brakes', 'suspension', 'nitro'],
      Ремонт: ['repair'],
    }
    const tabs = document.createElement('div')
    tabs.className = 'tabs'
    const sheet = document.createElement('div')
    panel.append(tabs, sheet)
    for (const [name, keys] of Object.entries(categories)) {
      const tab = document.createElement('button')
      tab.textContent = name
      tab.onclick = () => {
        sheet.scrollTop = 0
        for (const el of sheet.children) el.hidden = !keys.includes(el.dataset.key)
        for (const b of tabs.children) b.classList.toggle('on', b === tab)
      }
      tabs.append(tab)
    }
    const redraw = styleEditor(
      sheet,
      look,
      (zone) =>
        zone === 'rims'
          ? parts.metal[1 + draft.metal][2]
          : zone === 'accent'
            ? 0x14161f
            : (parts.body[1 + draft.body][2] ?? fleet[index].color),
      () => {
        model.customize(draft, look)
        updateQuote()
      },
    )
    for (const [key, [title, ...list]] of Object.entries(parts)) {
      const label = document.createElement('label')
      label.textContent = title
      label.dataset.key = key
      const select = document.createElement('select')
      select.id = 'custom-' + key
      list.forEach(([name, lock], i) => {
        const locked = !earned(career, lock)
        const option = new Option(
          name +
            (locked
              ? ' — ' + condition(career, lock)
              : !i
                ? ''
                : career.purchases.includes(item(fleet[index].id, key, i))
                  ? ' · куплено'
                  : ' · ' + money(costs[key][i])),
          String(i),
        )
        option.disabled = locked
        select.add(option)
      })
      select.value = draft[key]
      select.onchange = () => {
        const i = Number(select.value)
        if (!earned(career, list[i][1])) return
        draft[key] = i
        if (key === 'body' || key === 'metal') {
          delete look.colors[key === 'body' ? 'body' : 'rims']
          redraw()
        }
        model.customize(draft, look)
        updateQuote()
      }
      label.append(select)
      sheet.append(label)
    }
    const repair = document.createElement('button')
    repair.id = 'repair'
    repair.dataset.key = 'repair'
    repair.textContent =
      'Ремонт · урон ' +
      Math.round(workshop.player.damage * 100) +
      '% · ' +
      money(repairCost(career, fleet[index].id))
    repair.disabled = !workshop.player.damage
    repair.onclick = () => {
      fix = true
      repair.disabled = true
      repair.textContent = 'Ремонт при сохранении'
      updateQuote()
      render()
    }
    sheet.append(repair)
    const info = document.createElement('div')
    info.id = 'difference'
    panel.append(info)
    tabs.firstChild.click()
    updateQuote()
  }
  let revision = 0
  async function show(n) {
    if (!fleet.length) return
    const request = ++revision
    index = (n + fleet.length) % fleet.length
    const car = tuned(fleet[index], buildFor(career, fleet[index].id))
    if (model) scene.remove(model.root)
    if (car.local) {
      $('#choose').disabled = true
      $('#modelName').textContent = 'Загрузка…'
      try {
        await prepareCar(car)
      } catch (e) {
        if (request === revision) $('#modelName').textContent = 'Проверьте GLB'
        console.error(e)
        return
      }
      if (request !== revision || $('#garage').hidden) return
    }
    model = factoryCar(car)
    draft = buildFor(career, car.id)
    look = design(career.designs?.[car.id])
    model.customize(draft, look)
    model.update(
      workshop
        ? { ...workshop.player, boost: false, steer: 0, v: 0, accel: 0 }
        : {
            ...spawn(car),
            damage: career.damage[car.id],
            dirt: career.dirt[car.id],
            front: career.panels[car.id][0],
            rear: career.panels[car.id][1],
            sideDamage: career.panels[car.id][2],
          },
      1,
    )
    model.root.rotation.set(0, 0, 0)
    const locked = !earned(career, car.unlock)
    $('#lock').textContent = locked ? condition(career, car.unlock) : ''
    $('#choose').disabled = locked
    $('#choose').textContent = workshop
      ? 'Сохранить и выехать　»'
      : locked
        ? 'Закрыто'
        : 'Выбрать и выехать　»'
    $('#funds').textContent =
      money(career.cash) + '　·　Ур. ' + level(career) + '　' + (career.rep % 300) + '/300 REP'
    if (!workshop && !locked && !career.owned.includes(car.id)) {
      const price = carPrices[car.id]
      $('#choose').disabled = career.cash < price
      $('#choose').textContent = 'Купить · ' + money(price)
      if (career.cash < price) $('#lock').textContent = 'Не хватает ' + money(price - career.cash)
    }
    $('#previous').hidden = $('#next').hidden = $('#specs').hidden = !!workshop
    $('#parts').hidden = !workshop
    if (workshop) editor()
    $('#passport').hidden = !!workshop
    $('#passport p').textContent = passport(fleet[index])
    model.root.position.set(0, 0, 0)
    scene.add(model.root)
    $('#serial').textContent = workshop ? 'Сервис' : String(index + 1).padStart(2, '0') + ' / ' + fleet.length
    $('#modelName').textContent = car.name
    $('#modelName').title = car.name
    if (!workshop) {
      $('#className').textContent = badge(car) + '　·　' + car.type
      shop.focus(car)
      if (!active && !locked) $('#choose').textContent = 'Создать профиль'
    }
    $('#specs').replaceChildren()
    $('#condition').textContent = workshop
      ? ''
      : 'Состояние ' +
        Math.round(100 - career.damage[car.id] * 100) +
        '%　·　Грязь ' +
        Math.round(100 * career.dirt[car.id]) +
        '%　·　' +
        (Object.entries(draft)
          .filter(([, n]) => n)
          .map(([k, n]) => parts[k][1 + n][0])
          .join(' · ') || 'Заводская сборка')
    const stats = [
      ['Мощность', car.power + ' л. с.', car.power / 400],
      ['Масса', car.mass + ' кг', car.mass / 2000],
      ['0 – 100 км/ч', sprint(car) + ' с', 4 / sprint(car)],
      ['Макс. скорость', car.top + ' км/ч', car.top / 300],
      ['Торможение', car.braking + ' м/с²', car.braking / 13],
      [
        'Управляемость',
        Math.min(100, Math.round(car.turn * car.grip * 4)) + '/100',
        Math.min(1, (car.turn * car.grip) / 25),
      ],
    ]
    for (const [name, value, fill] of stats) {
      const row = document.createElement('div')
      row.textContent = name
      const val = document.createElement('strong')
      val.textContent = value
      row.append(val)
      row.style.setProperty('--fill', fill * 100 + '%')
      $('#specs').append(row)
    }
    render()
  }
  $('#previous').onclick = () => show(index - 1)
  $('#next').onclick = () => show(index + 1)
  $('#choose').onclick = () => {
    const car = fleet[index]
    if (!car || !earned(career, car.unlock)) return
    if (!active) return onChoose(car.id)
    if (workshop) {
      if (!install(career, car.id, draft, fix, look)) return
      save()
      workshop.close(fix)
    } else if (buyCar(career, car.id)) onChoose(car.id)
  }
  const shop = showcase((list, n) => {
    fleet = list
    $('#catalog').hidden = !list.length
    if (!list.length) {
      revision++
      if (model) scene.remove(model.root)
      render()
    } else show(n)
  })
  let fleet = allCars
  return (id, service, ownedOnly) => {
    fleet = ownedOnly ? allCars.filter((c) => career.owned.includes(c.id)) : allCars
    workshop = service
    fix = false
    $('#catalog').scrollTop = 0
    $('#garage').hidden = false
    camera.position.set(5.05, 2.56, -6.11)
    controls.update()
    resize()
    $('#catalog').hidden = false
    $('#comparison').hidden = $('#ownership').hidden = !!service
    shop.open(fleet, id, service)
    if (service) show(fleet.findIndex((c) => c.id === id))
  }
}
