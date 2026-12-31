import { eligibility } from './competition.js'
import { stops } from './transit.js'
import { directions, zoneAt, zones, streets, distance, inMap } from './navigation.js'
import { roads, places, services, circles, lots, border } from './roads.js'
import { roadsX, roadsZ, width, clamp } from './drive.js'

const $ = (s) => document.querySelector(s)
const green = '#d2ff28',
  amber = '#ffad51',
  violet = '#ca94ff',
  cyan = '#51ecde',
  pink = '#ff648e'
function path(c, points, w, color) {
  c.strokeStyle = color
  c.lineWidth = w
  c.beginPath()
  for (const [x, z] of points) c.lineTo(x, z)
  c.stroke()
}
function base(world) {
  const canvas = document.createElement('canvas')
  canvas.width = (border.x + border.east) / 3
  canvas.height = (border.z + border.south) / 3
  const c = canvas.getContext('2d')
  c.scale(1 / 3, 1 / 3)
  c.translate(border.x, border.z)
  c.fillStyle = '#192c30'
  for (const [i, [, x, z, a, b]] of zones.entries()) {
    c.fillStyle = ['#192e33', '#1f323b', '#24343b', '#203136'][i % 4]
    c.fillRect(x, z, a - x, b - z)
  }
  c.fillStyle = '#06132245'
  c.fillRect(-576, -576, 1152, 1152)
  c.fillStyle = '#344349'
  for (const { x, z, w, d } of world.buildings) c.fillRect(x - w, z - d, w * 2, d * 2)
  c.lineJoin = c.lineCap = 'round'
  c.fillStyle = '#17587c'
  c.fillRect(-565, -381, 1130, 44)
  for (const { path: line, w } of roads) path(c, line, w, w <= 8 ? '#dca360' : '#8f9ea3')
  path(
    c,
    [
      [-4750, -240],
      [-4430, -240],
    ],
    29,
    '#142d37',
  )
  path(
    c,
    [
      [-4750, -240],
      [-4430, -240],
    ],
    20,
    '#a4b4bf',
  )
  c.fillStyle = '#66767f'
  for (const l of lots) c.fillRect(l.x - l.w / 2, l.z - l.d / 2, l.w, l.d)
  for (const [x, z] of circles) {
    c.beginPath()
    c.arc(x, z, 19, 0, Math.PI * 2)
    c.fill()
  }
  c.fillStyle = '#8f9ea3'
  for (const n of roadsX) c.fillRect(n - width(n) / 2, -576, width(n), 1152)
  for (const n of roadsZ) c.fillRect(-576, n - width(n) / 2, 1152, width(n))
  c.fillStyle = '#495b66'
  for (const { x, z, w } of world.alleys) c.fillRect(x - w / 2, z - 3, w, 6)
  return canvas
}
function dot(c, x, z, r, color, letter, angle = 0) {
  c.save()
  c.translate(x, z)
  c.rotate(angle)
  c.beginPath()
  c.arc(0, 0, r, 0, Math.PI * 2)
  c.fillStyle = color
  c.fill()
  c.strokeStyle = '#0a1119'
  c.lineWidth = r * 0.21
  c.stroke()
  c.fillStyle = '#101820'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = 'bold ' + r * 1.25 + 'px sans-serif'
  c.fillText(letter, 0, 1)
  c.restore()
}
function arrow(c, x, z, yaw, r) {
  c.save()
  c.translate(x, z)
  c.rotate(yaw)
  c.scale(r, r)
  c.beginPath()
  c.moveTo(0, -1.2)
  c.lineTo(0.79, 1)
  c.lineTo(0, 0.64)
  c.lineTo(-0.79, 1)
  c.closePath()
  c.strokeStyle = '#101316'
  c.lineWidth = 0.25
  c.stroke()
  c.fillStyle = green
  c.fill()
  c.restore()
}
export function atlas(world, p, events) {
  const background = base(world),
    canvas = $('#chart'),
    mini = $('#map').getContext('2d'),
    profile = events.profile
  let zoom = 1,
    cx = 0,
    cz = 0,
    drag,
    mark,
    hover,
    zone,
    route,
    previous
  function navigate() {
    if (!mark) {
      route = null
      return
    }
    if (!route || route.to !== mark || distance(previous, p) > 10) {
      route = directions(p, mark)
      if (route) route.to = mark
      previous = { x: p.x, z: p.z }
    }
  }
  function areaText() {
    const area = zone ?? zoneAt(p)
    const all = events.available.filter((e) => zoneAt(e) === area)
    const open = all.filter((e) => !eligibility(profile, e, p.spec))
    const finished = all.filter((e) => profile.done.includes(e.id)).length
    const tasks = all.length + 1,
      done = finished + Number(profile.visited.includes(area))
    return (
      area +
      ' · ' +
      Math.round((done / tasks) * 100) +
      '%  /  Гонки ' +
      open.filter((e) => e.race).length +
      '　Задания ' +
      open.filter((e) => !e.race).length +
      '　Сервисы ' +
      services.filter((l) => zoneAt(l) === area).length +
      '　Пройдено ' +
      finished +
      '/' +
      all.length
    )
  }
  function caption(c, x, z, text, angle, color, size) {
    c.save()
    c.translate(x, z)
    c.rotate(angle)
    c.textAlign = 'center'
    c.font = 'bold ' + size / zoom + 'px sans-serif'
    c.strokeStyle = '#09131f'
    c.lineWidth = 3 / zoom
    c.strokeText(text, 0, 0)
    c.fillStyle = color
    c.fillText(text, 0, 0)
    c.restore()
  }
  function markers() {
    return [
      ...(zoom > 0.27 ? stops : []),
      ...places.map((l) => ({ ...l, color: '#a6c4df', icon: profile.found.includes(l.name) ? '✓' : '◆' })),
      ...services.map((l) => ({
        ...l,
        color: l.kind === 'fuel' ? amber : cyan,
        icon: l.kind === 'dealer' ? 'Д' : l.kind === 'fuel' ? 'А' : l.kind === 'wash' ? 'М' : 'С',
      })),
      ...events.available.map((c) => {
        const locked = eligibility(profile, c, p.spec)
        const done = profile.done.includes(c.id)
        return {
          ...c,
          color: locked ? '#8a8d98' : c.race ? amber : violet,
          icon: locked ? '×' : done ? '✓' : c.race ? '⚑' : '!',
          name: c.name + ' · ' + c.kind + (locked ? ' · ' + locked : done ? ' · Пройдено' : ''),
        }
      }),
    ]
  }
  function draw(c, scale = zoom) {
    if (c === mini) {
      const x = Math.floor(p.x) - 272,
        z = Math.floor(p.z) - 272
      c.drawImage(background, (x + border.x) / 3, (z + border.z) / 3, 544 / 3, 544 / 3, x, z, 544, 544)
    } else {
      c.drawImage(background, -border.x, -border.z, background.width * 3, background.height * 3)
      if (zoom < 0.12) {
        for (const r of roads)
          if (r.w > 9) path(c, r.path, (r.w > 14 ? 1.5 : 0.85) / zoom, r.w > 14 ? '#bdd0d3' : '#77939f')
      }
      for (const [name, x, z, a, b] of zones) {
        if (zone === name) {
          c.fillStyle = '#87dbff22'
          c.fillRect(x, z, a - x, b - z)
        }
        c.strokeStyle = '#8fd5ea66'
        c.lineWidth = 0.85 / zoom
        c.setLineDash([6 / zoom, 5 / zoom])
        c.strokeRect(x, z, a - x, b - z)
        c.setLineDash([])
        if (
          zoom >= 0.12 &&
          (zoom > 0.32 ||
            (a - x) * zoom > 98 ||
            ['Пригорское', 'Цыбульники', 'Починок', 'Рудня', 'Голынки'].includes(name))
        )
          caption(c, (x + a) / 2, z + (b - z) * 0.32, name.toUpperCase(), 0, '#a4ced2', zoom > 0.24 ? 13 : 10)
      }
      if (zoom < 0.12) {
        for (const [name, x, z] of [
          ['СМОЛЕНСК', 0, -650],
          ['ГОЛЫНКИ', -6110, -930],
          ['РУДНЯ', -8490, -1100],
          ['ПОЧИНОК', 3670, 7450],
          ['ПРИГОРСКОЕ', 2040, 4170],
        ])
          caption(c, x, z + (distance({ x, z }, p) * zoom < 45 ? 26 / zoom : 0), name, 0, '#92eee2', 11)
      }
      for (const [name, x, z, a] of streets)
        if (zoom > 0.46 || (zoom > 0.16 && (z > 1450 || x < -3100))) caption(c, x, z, name, a, '#f1e2bd', 11)
    }
    navigate()
    if (route && !events.active) {
      path(c, route.path, (c === mini ? 8 : 4) / scale, pink)
      c.setLineDash([4 / scale, 4 / scale])
      path(c, [route.path.at(-1), [mark.x, mark.z]], 2 / scale, pink)
      c.setLineDash([])
    }
    if (events.active) {
      path(
        c,
        [[p.x, p.z], ...events.course.points.slice(events.next).map((t) => [t.x, t.z])],
        4 / scale,
        green,
      )
      for (const r of events.rivals) dot(c, r.x, r.z, 6, violet, '')
    }
  }
  function small(traffic) {
    const c = mini
    c.fillStyle = '#101924'
    c.fillRect(0, 0, 384, 384)
    c.save()
    c.translate(192, 192)
    c.rotate(-p.yaw)
    c.translate(-p.x, -p.z)
    draw(c, 1)
    c.fillStyle = '#ff814b'
    for (const t of traffic) c.fillRect(t.x - 3, t.z - 3, 6, 6)
    if (!events.active)
      for (const m of markers())
        if (Math.hypot(m.x - p.x, m.z - p.z) < 180) dot(c, m.x, m.z, 19, m.color, m.icon, p.yaw)
    for (const t of [!events.active && mark, events.active && events.target])
      if (t) {
        const x = t.x - p.x,
          z = t.z - p.z,
          k = Math.min(1, 159 / Math.hypot(x, z))
        dot(c, p.x + x * k, p.z + z * k, 16, t === mark ? pink : green, t === mark ? '◆' : '⚑', p.yaw)
      }
    c.restore()
    arrow(c, 192, 192, 0, 21)
    if (mark && Math.hypot(p.x - mark.x, p.z - mark.z) < 12) mark = null
    $('#waypoint').textContent =
      mark && !events.active && route ? 'GPS　' + Math.round(route.length) + ' м' : ''
  }
  function full() {
    const w = (canvas.width = canvas.clientWidth),
      h = (canvas.height = canvas.clientHeight)
    const c = canvas.getContext('2d')
    c.translate(w / 2, h / 2)
    c.scale(zoom, zoom)
    c.translate(-cx, -cz)
    draw(c)
    for (const m of markers()) {
      if (zoom < 0.12 && hover?.name !== m.name) continue
      dot(c, m.x, m.z, (hover?.name === m.name ? 14 : 10) / zoom, m.color, m.icon)
      if (zoom > 0.82 || hover?.name === m.name) {
        c.font = 'bold ' + 13 / zoom + 'px sans-serif'
        c.fillStyle = '#fff'
        c.strokeStyle = '#101623'
        c.lineWidth = 4 / zoom
        c.strokeText(m.name, m.x + 15 / zoom, m.z + 4 / zoom)
        c.fillText(m.name, m.x + 15 / zoom, m.z + 4 / zoom)
      }
    }
    if (mark) dot(c, mark.x, mark.z, 11 / zoom, pink, '◆')
    arrow(c, p.x, p.z, p.yaw, 12 / zoom)
    $('#areaInfo').textContent = areaText()
    $('#mapInfo').textContent =
      hover?.name ??
      (mark
        ? 'До отметки ' + Math.round(route?.length ?? 0) + ' м'
        : 'ЛКМ · поставить метку　 ПКМ · убрать　 Колесо · масштаб')
    $('#statistics').textContent =
      'Побед ' +
      profile.wins.length +
      '　Событий ' +
      profile.done.length +
      '　Тайники ' +
      profile.found.length +
      '/4'
  }
  function focus() {
    cx = p.x
    cz = p.z
    zone = hover = null
    zoom = clamp(canvas.clientHeight / 1300, 0.34, 0.65)
    full()
  }
  function nearest(a) {
    return markers()
      .sort((u, v) => distance(u, a) - distance(v, a))
      .find((m) => distance(m, a) * zoom < 14)
  }
  function fit() {
    cx = (border.east - border.x) / 2
    cz = (border.south - border.z) / 2
    zone = null
    zoom = Math.min(
      canvas.clientWidth / (border.x + border.east + 420),
      canvas.clientHeight / (border.south + border.z + 450),
    )
    hover = null
    full()
  }
  function local(e) {
    return { x: cx + (e.offsetX - canvas.width / 2) / zoom, z: cz + (e.offsetY - canvas.height / 2) / zoom }
  }
  function scale(k, e) {
    const a = e && local(e)
    zoom = clamp(zoom * k, Math.min(0.035, canvas.clientWidth / (border.x + border.east + 420)), 3)
    if (a) {
      const b = local(e)
      cx += a.x - b.x
      cz += a.z - b.z
    }
    full()
  }
  $('#plus').onclick = () => scale(1.45)
  $('#minus').onclick = () => scale(1 / 1.45)
  $('#locate').onclick = () => {
    cx = p.x
    cz = p.z
    zoom = 0.88
    full()
  }
  $('#whole').onclick = fit
  canvas.onwheel = (e) => {
    e.preventDefault()
    scale(Math.exp(-e.deltaY * 0.0015), e)
  }
  canvas.onpointerdown = (e) => {
    if (e.button !== 0) return
    canvas.setPointerCapture(e.pointerId)
    drag = { x: e.clientX, y: e.clientY, cx, cz }
  }
  canvas.onpointermove = (e) => {
    if (drag) {
      cx = clamp(drag.cx - (e.clientX - drag.x) / zoom, -border.x, border.east)
      cz = clamp(drag.cz - (e.clientY - drag.y) / zoom, -border.z, border.south)
      hover = null
      full()
    } else {
      const a = local(e)
      const hit = nearest(a)
      if (hit?.name !== hover?.name || zone !== zoneAt(a)) {
        zone = zoneAt(a)
        hover = hit
        full()
      }
    }
  }
  canvas.onpointerup = (e) => {
    if (drag && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) {
      const a = local(e)
      hover = nearest(a)
      if (inMap(a.x, a.z)) mark = hover ?? a
      full()
    }
    drag = null
  }
  canvas.onlostpointercapture = () => (drag = null)
  canvas.oncontextmenu = (e) => {
    e.preventDefault()
    mark = null
    hover = null
    full()
  }
  window.addEventListener('resize', () => {
    if (!$('#atlas').hidden) full()
  })
  return {
    small,
    focus,
    fit,
    target(spot) {
      mark = spot
      route = null
    },
  }
}
