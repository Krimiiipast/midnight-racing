import { roads, places, workshops, river, circles, lots, border } from './roads.js'
import { roadsX, roadsZ, width, clamp } from './drive.js'
import { earned, condition } from './profile.js'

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
  canvas.width = border.x * 2
  canvas.height = border.z * 2
  const c = canvas.getContext('2d')
  c.translate(border.x, border.z)
  c.fillStyle = '#192c30'
  c.fillRect(-border.x, -border.z, canvas.width, canvas.height)
  c.fillStyle = '#111c29'
  c.fillRect(-576, -576, 1152, 1152)
  c.fillStyle = '#344349'
  for (const { x, z, w, d } of world.buildings) c.fillRect(x - w, z - d, w * 2, d * 2)
  c.lineJoin = c.lineCap = 'round'
  path(
    c,
    Array.from({ length: 151 }, (_, i) => [river(i * 20 - 1500), i * 20 - 1500]),
    123,
    '#184c68',
  )
  for (const { path: line, w } of roads) path(c, line, w, '#8f9ea3')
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
    hover
  function markers() {
    return [
      ...places.map((l) => ({ ...l, color: '#a6c4df', icon: profile.found.includes(l.name) ? '✓' : '◆' })),
      ...workshops.map((l) => ({ ...l, color: cyan, icon: 'С' })),
      ...events.available.map((c) => {
        const locked = !earned(profile, c.unlock)
        const done = profile.done.includes(c.id)
        return {
          ...c,
          color: locked ? '#8a8d98' : c.race ? amber : violet,
          icon: locked ? '×' : done ? '✓' : c.race ? '⚑' : '!',
          name:
            c.name +
            ' · ' +
            c.kind +
            (locked ? ' · ' + condition(profile, c.unlock) : done ? ' · Пройдено' : ''),
        }
      }),
    ]
  }
  function draw(c, scale = zoom) {
    if (c === mini) {
      const x = Math.floor(p.x) - 272,
        z = Math.floor(p.z) - 272
      c.drawImage(background, x + border.x, z + border.z, 544, 544, x, z, 544, 544)
    } else c.drawImage(background, -border.x, -border.z)
    if (mark) {
      c.setLineDash([6 / scale, 5 / scale])
      path(
        c,
        [
          [p.x, p.z],
          [mark.x, mark.z],
        ],
        2 / scale,
        pink,
      )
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
    for (const t of [mark, events.active && events.target])
      if (t) {
        const x = t.x - p.x,
          z = t.z - p.z,
          k = Math.min(1, 159 / Math.hypot(x, z))
        dot(c, p.x + x * k, p.z + z * k, 16, t === mark ? pink : green, t === mark ? '◆' : '⚑', p.yaw)
      }
    c.restore()
    arrow(c, 192, 192, 0, 21)
    if (mark && Math.hypot(p.x - mark.x, p.z - mark.z) < 12) mark = null
    $('#waypoint').textContent = mark ? '◆ ' + Math.round(Math.hypot(mark.x - p.x, mark.z - p.z)) + ' м' : ''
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
    $('#mapInfo').textContent =
      hover?.name ??
      (mark
        ? 'До отметки ' + Math.round(Math.hypot(mark.x - p.x, mark.z - p.z)) + ' м'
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
  function fit() {
    cx = cz = 0
    zoom = Math.min(canvas.clientWidth / 3500, canvas.clientHeight / 3020)
    hover = null
    full()
  }
  function local(e) {
    return { x: cx + (e.offsetX - canvas.width / 2) / zoom, z: cz + (e.offsetY - canvas.height / 2) / zoom }
  }
  function scale(k, e) {
    const a = e && local(e)
    zoom = clamp(zoom * k, 0.07, 3)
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
      cx = clamp(drag.cx - (e.clientX - drag.x) / zoom, -border.x, border.x)
      cz = clamp(drag.cz - (e.clientY - drag.y) / zoom, -border.z, border.z)
      hover = null
      full()
    } else {
      const a = local(e)
      const hit = markers().find((m) => Math.hypot(a.x - m.x, a.z - m.z) * zoom < 14)
      if (hit?.name !== hover?.name) {
        hover = hit
        full()
      }
    }
  }
  canvas.onpointerup = (e) => {
    if (drag && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) {
      const a = local(e)
      hover = markers().find((m) => Math.hypot(a.x - m.x, a.z - m.z) * zoom < 13)
      if (Math.abs(a.x) <= border.x && Math.abs(a.z) <= border.z) mark = hover ?? a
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
  return { small, fit }
}
