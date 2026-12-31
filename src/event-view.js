import { wear } from './wear.js'
import { badge } from './performance.js'
import { eligibility } from './competition.js'
import { prize, money, profile, buildFor } from './profile.js'
import { alignSlope, elevation, services, badges, barn } from './roads.js'
import * as T from 'three'
import { clock, entrants } from './race.js'
import { fleet } from './fleet.js'
import { roadCar, roll, patrol, buildCar } from './car.js'

const $ = (s) => document.querySelector(s)
export function raceView(scene, events, player, followCam, onShop) {
  const gate = new T.Group()
  const color = new T.MeshBasicMaterial({
    color: 0xd2ff28,
    transparent: true,
    opacity: 0.83,
    depthWrite: false,
  })
  for (const x of [-5, 5]) {
    const pillar = new T.Mesh(new T.CylinderGeometry(0.13, 0.35, 5, 8), color)
    pillar.position.set(x, 2.5, 0)
    gate.add(pillar)
  }
  const beam = new T.Mesh(new T.BoxGeometry(10.3, 0.16, 0.17), color)
  beam.position.y = 5
  const stripe = new T.Mesh(new T.PlaneGeometry(10, 1.4), color)
  stripe.rotation.x = -Math.PI / 2
  stripe.position.y = 0.068
  gate.add(beam, stripe)
  scene.add(gate)
  const bots = new Map()
  const tokens = badges.map((spot) => {
    const mesh = new T.Mesh(
      new T.OctahedronGeometry(0.84),
      new T.MeshStandardMaterial({ color: 0xffbc22, emissive: 0xd54d00, roughness: 0.27 }),
    )
    mesh.position.set(spot.x, elevation(spot.x, spot.z) + 1.55, spot.z)
    scene.add(mesh)
    return mesh
  })
  function stock(name) {
    const spec = fleet.find((c) => c.name === name)
    const car = buildCar(spec)
    car.customize(buildFor(profile(), spec.id))
    return car.root
  }
  let hiddenCar
  let lastGrid
  const rings = new Map()
  function marker(spot, color) {
    if (!rings.has(spot)) {
      const ring = new T.Mesh(
        new T.TorusGeometry(5, 0.16, 5, 48),
        new T.MeshBasicMaterial({ transparent: true, opacity: 0.85 }),
      )
      ring.rotation.x = Math.PI / 2
      ring.position.set(spot.x, elevation(spot.x, spot.z) + 0.24, spot.z)
      scene.add(ring)
      rings.set(spot, ring)
    }
    const ring = rings.get(spot)
    ring.visible = true
    ring.material.color.setHex(color)
  }
  const accept = () => {
    if (events.phase === 'shop') {
      onShop?.(events.shop)
      return
    }
    if (events.phase === 'offer') {
      if (!events.start(player)) return
      followCam.reset(player.yaw)
    } else if (events.phase === 'results') {
      events.dismiss()
      player.v = player.side = player.kmh = player.accel = 0
    }
  }
  const dismiss = () => {
    if (events.phase === 'results') accept()
    else if (events.phase !== 'free') events.dismiss()
  }
  $('#join').onclick = $('#continue').onclick = accept
  $('#skip').onclick = $('#quit').onclick = dismiss
  function update(dt = 0) {
    const { phase, target, course, rivals, time, next } = events
    const offer = phase === 'offer',
      racing = phase === 'running' || phase === 'countdown'
    for (const ring of rings.values()) ring.visible = false
    if (!events.active) {
      for (const s of services) marker(s, 0x52edce)
      for (const s of events.available)
        marker(s, eligibility(events.profile, s, player.spec) ? 0x858796 : s.race ? 0xff9635 : 0xca94ff)
    }
    $('#offer').hidden = !offer && phase !== 'shop'
    $('#notice').hidden = events.noticeTime <= 0 || events.active
    $('#notice').textContent = events.notice
    if (phase === 'shop') {
      $('#join').disabled = false
      $('#join').textContent = 'E　·　' + events.shop.name
    }
    $('#raceInfo').hidden = !racing
    const grid = $('#startingGrid')
    grid.hidden = phase !== 'countdown' || !rivals.length
    if (!grid.hidden && lastGrid !== rivals) {
      lastGrid = rivals
      grid.replaceChildren()
      const rows = [...rivals]
      rows.splice(events.playerSlot, 0, { spec: player.spec, name: 'ВЫ', character: 'Старт' })
      for (const [i, r] of rows.entries()) {
        const line = document.createElement('div')
        if (i === events.playerSlot) line.className = 'mine'
        for (const value of [i + 1, r.name, r.spec.name, badge(r.spec), r.character]) {
          const item = document.createElement('span')
          item.textContent = value
          line.append(item)
        }
        grid.append(line)
      }
    }
    $('#count').hidden = phase !== 'countdown'
    $('#results').hidden = phase !== 'results'
    gate.visible = offer || racing
    const wanted = racing && course.police
    $('#wanted').hidden = !wanted
    if (wanted) $('#wanted').textContent = 'Розыск ' + '★'.repeat(course.police)
    tokens.forEach((m, i) => {
      m.visible = !events.active && !events.profile.tokens.includes(badges[i].name)
      if (m.visible) m.rotation.y = performance.now() * 0.002
    })
    if (!hiddenCar && Math.hypot(player.x - barn.x, player.z - barn.z) < 125) {
      hiddenCar = stock('Nevsky 67')
      scene.add(hiddenCar)
      hiddenCar.position.set(barn.x, 0, barn.z)
      alignSlope(hiddenCar, { ...barn, yaw: 3 })
    }
    if (hiddenCar) hiddenCar.visible = !events.profile.discoveries.includes(barn.name)
    for (const car of bots.values()) car.visible = false
    if (offer && course.duel) {
      const key = course.duel + '0'
      if (!bots.has(key)) {
        const bot = stock(course.duel)
        bots.set(key, bot)
        scene.add(bot)
      }
      const bot = bots.get(key),
        p = course.points[0]
      bot.visible = true
      const x = p.x + p.dx * 7 + p.dz * 3,
        z = p.z + p.dz * 7 - p.dx * 3
      bot.position.set(x, 0, z)
      alignSlope(bot, { x, z, yaw: Math.atan2(p.dx, -p.dz) })
    }
    rivals.forEach((r, i) => {
      const dist = Math.hypot(player.x - r.x, player.z - r.z)
      if (r.finish !== null || dist > [100, 152, 190][events.quality]) return
      const far = dist > [34, 52, 84][events.modelQuality ?? 1]
      const key = course.police ? 'patrol' + i : [r.spec.id, r.color, r.kit, far].join('-')
      if (!bots.has(key)) {
        const bot = course.police ? patrol() : roadCar(r.spec, r.color, r.kit, far)
        bots.set(key, bot)
        scene.add(bot)
      }
      const car = bots.get(key)
      car.visible = true
      car.flash?.(time + i)
      wear(car, r, far)
      roll(car, r.v, dt)
      car.position.set(r.x, 0, r.z)
      alignSlope(car, r)
    })
    if (gate.visible) {
      gate.position.set(target.x, elevation(target.x, target.z), target.z)
      const prev = course.points[Math.max(0, next - 1)]
      gate.rotation.y = -Math.atan2(prev.dx, -prev.dz)
      color.color.setHex(offer ? 0xff9635 : 0xd2ff28)
    }
    if (offer) {
      const locked = eligibility(events.profile, course, player.spec)
      $('#join').disabled = locked
      const reward =
        {
          duel1: 'Bison 440',
          duel2: 'Подвеска «Трек»',
          duel3: 'Fenix XR',
          express: 'Astra L',
          slide: 'Zenit V8',
          timed: 'Пороги «Аэро»',
        }[course.id] ?? (course.race && !events.profile.wins.length ? 'Vektor R + нитро' : 'Репутация')
      const details = [
        badge(player.spec),
        (course.total / 1000).toFixed(2) + ' км',
        ['Лёгкая', 'Средняя', 'Сложная'][events.difficulty],
        course.duel ? '1 соперник · ' + course.duel : 'Соперники ' + entrants(course, events.quality),
      ].join(' · ')
      $('#join').textContent =
        course.name +
        ' · ' +
        course.kind +
        ' · ' +
        details +
        '\n' +
        money(prize(course, events.difficulty)) +
        ' + ' +
        (course.duel ? 'Доступ · ' : '') +
        reward +
        '\n' +
        (locked
          ? locked
          : course.race
            ? 'Нажмите E, чтобы начать гонку'
            : 'Нажмите E, чтобы начать · ' +
              course.limit +
              ' с' +
              (course.police ? ' · Финишируйте раньше патруля' : '') +
              (course.id === 'slide' ? ' · 80 очков' : ''))
    } else if (racing) {
      const dx = target.x - player.x,
        dz = target.z - player.z
      $('#count').textContent = Math.ceil(-time)
      $('#goal').textContent = course.race ? 'Позиция' : course.id === 'slide' ? 'Очки' : 'Лимит'
      $('#position').textContent = course.race
        ? events.position(player) + ' / ' + (rivals.length + 1)
        : course.id === 'slide'
          ? Math.floor(events.score) + ' / 80'
          : course.limit + ' с'
      $('#timer').textContent = clock(Math.max(0, time))
      $('#progress').textContent =
        next +
        ' / ' +
        (course.points.length - 1) +
        (course.id === 'circuit' ? ' · Круг ' + Math.ceil(next / 4) + '/2' : '')
      $('#distance').textContent = Math.round(Math.hypot(dx, dz)) + ' м'
      $('#direction').style.transform = 'rotate(' + (Math.atan2(dx, -dz) - player.yaw) + 'rad)'
    } else if (phase === 'results') {
      $('#raceTitle').textContent = course.name
      $('#rank').textContent = course.race ? events.rank + ' место' : events.won ? 'Успех' : 'Неудача'
      $('#resultTime').textContent = clock(time)
      $('#payout').textContent = events.payout
      $('#reward').textContent = events.reward
        ? 'Открыто · ' + events.reward
        : events.won
          ? 'Событие пройдено'
          : course.id === 'slide'
            ? 'Нужно 80 очков за 72 с · набрано ' + Math.floor(events.score)
            : ''
      $('#opponents').textContent = rivals
        .map(
          (r, i) =>
            r.name +
            ' · ' +
            r.spec.name +
            ' · ' +
            badge(r.spec) +
            '  ' +
            (r.finish === null ? 'на трассе' : clock(r.finish)),
        )
        .join('   ·   ')
    }
  }
  return { update, accept, dismiss }
}
