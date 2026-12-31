import { span } from './overpass.js'
import { roadsX, roadsZ, clamp } from './drive.js'
import { roads, circles, border } from './roads.js'

export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const project = (p, s) => clamp(((p.x - s.a.x) * s.dx + (p.z - s.a.z) * s.dz) / s.len2, 0, 1)
const point = (s, t) => ({ x: s.a.x + t * s.dx, z: s.a.z + t * s.dz })
const line = (a, b) => {
  const dx = b.x - a.x,
    dz = b.z - a.z
  return { a, b, dx, dz, len2: dx * dx + dz * dz, cuts: [0, 1] }
}

// Geometric intersections, including roads that end just inside a wider lane.
// Remove the spokes through traffic islands, leaving only the circular ring.
function network() {
  const segments = [],
    ends = []
  const paths = [
    ...roads.map((r) => r.path),
    ...roadsX.map((x) => [
      [x, -565],
      [x, 565],
    ]),
    ...roadsZ.map((z) => [
      [-565, z],
      [565, z],
    ]),
  ]
  for (const path of paths) {
    const pts = path.map(([x, z]) => ({ x, z }))
    ends.push(pts[0], pts.at(-1))
    for (let i = 1; i < pts.length; i++) segments.push(line(pts[i - 1], pts[i]))
  }
  for (const [i, s] of segments.entries()) {
    for (let j = 0; j < i; j++) {
      const t = segments[j],
        det = s.dx * t.dz - s.dz * t.dx
      if (Math.abs(det) < 1e-7) continue
      const x = t.a.x - s.a.x,
        z = t.a.z - s.a.z
      const u = (x * t.dz - z * t.dx) / det,
        v = (x * s.dz - z * s.dx) / det
      if (u >= 0 && u <= 1 && v >= 0 && v <= 1) {
        if (Math.abs(s.a.x + u * s.dx - span.x) < 1 && Math.abs(s.a.z + u * s.dz - span.z) < 1) continue
        s.cuts.push(u)
        t.cuts.push(v)
      }
    }
  }
  const nodes = new Map(),
    edges = []
  function vertex(p) {
    const k = Math.round(p.x * 100) + ',' + Math.round(p.z * 100)
    if (!nodes.has(k)) nodes.set(k, { ...p, links: [] })
    return nodes.get(k)
  }
  function join(a, b) {
    const length = distance(a, b)
    if (
      length < 0.01 ||
      circles.some(([x, z]) => Math.hypot((a.x + b.x) / 2 - x, (a.z + b.z) / 2 - z) < 25.9)
    )
      return
    const x = vertex(a),
      z = vertex(b)
    if (x === z) return
    x.links.push([z, length])
    z.links.push([x, length])
    edges.push(line(x, z))
  }
  for (const p of ends)
    for (const s of segments) {
      const t = project(p, s),
        q = point(s, t)
      if (distance(p, q) < 8 && distance(p, q) > 0.02) {
        s.cuts.push(t)
        join(p, q)
      }
    }
  for (const s of segments) {
    s.cuts.sort((a, b) => a - b)
    for (let i = 1; i < s.cuts.length; i++) join(point(s, s.cuts[i - 1]), point(s, s.cuts[i]))
  }
  return edges
}
let edges
function snap(p) {
  let best = { dist: Infinity }
  for (const s of (edges ??= network())) {
    const q = point(s, project(p, s)),
      dist = distance(p, q)
    if (dist < best.dist) best = { q, s, dist }
  }
  return best
}
// A* between projections, avoiding detours to the end of the current street.
export function directions(from, to) {
  const start = snap(from),
    goal = snap(to)
  let path = [start.q, goal.q]
  if (start.s !== goal.s) {
    const costs = new Map(),
      prev = new Map(),
      queue = []
    function visit(v, cost, parent) {
      if (cost >= (costs.get(v) ?? Infinity)) return
      costs.set(v, cost)
      prev.set(v, parent)
      const score = cost + distance(v, goal.q)
      let i = queue.length
      while (i > 0 && queue[i - 1].score < score) i--
      queue.splice(i, 0, { v, score, cost })
    }
    for (const v of [start.s.a, start.s.b]) visit(v, distance(v, start.q), null)
    let found = false
    while (queue.length) {
      let { v, cost } = queue.pop()
      if (cost > costs.get(v)) continue
      if (v === goal.s.a || v === goal.s.b) {
        path = [goal.q]
        while (v) {
          path.push({ x: v.x, z: v.z })
          v = prev.get(v)
        }
        path.push(start.q)
        path.reverse()
        found = true
        break
      }
      for (const [u, w] of v.links) visit(u, cost + w, v)
    }
    if (!found) return null
  }
  const length = path.slice(1).reduce((sum, p, i) => sum + distance(path[i], p), start.dist + goal.dist)
  return { path: path.map((p) => [p.x, p.z]), length }
}

export const inMap = (x, z) =>
  x >= -border.x &&
  z >= -border.z &&
  x <= (z > 4500 ? border.east : z > 1000 ? 2590 : 1700) &&
  z <= (x > 820 ? border.south : border.z)
export const zones = [
  ['Рудня', -9000, -1460, -7500, -490],
  ['Рудня · Слобода', -9000, -490, -7500, 1460],
  ['Голынки', -6550, -1050, -5800, 0],
  ['Витебское направление', -7500, -1460, -3100, 1460],
  ['Южный автодром', 4080, 6500, 4800, 7260],
  ['Починок', 3050, 6500, 4800, 8350],
  ['Тракт на Починок', 900, 4720, 4800, 8350],
  ['Цыбульники', 900, 3890, 1550, 4720],
  ['Южная застава', -850, 565, -275, 980],
  ['Северный выезд', 410, -1460, 930, -710],
  ['Пригорское', 900, 3890, 2590, 4720],
  ['Вербовка', 900, 3440, 2590, 3890],
  ['Богородицкое', 1740, 1640, 2590, 2700],
  ['Рославльское шоссе', 900, 2700, 2590, 3440],
  ['Южный выезд', 900, 1450, 1740, 2700],
  ['Восточный обход', 1740, 1000, 2590, 1640],
  ['Северная промзона', 930, -1460, 1700, 0],
  ['Сосновый бор', 930, 0, 1700, 1450],
  ['Восточный бульвар', 620, -710, 930, 1450],
  ['Гнёздово', -3100, -1460, -1700, 450],
  ['Михновка', -3100, 840, -1700, 1460],
  ['Краснинский выезд', -3100, 450, -1700, 840],
  ['Северные высоты', -1700, -1460, 620, -565],
  ['Красный тракт', -1700, -565, -565, 370],
  ['Малиновка', -1700, 370, -565, 1460],
  ['Южные холмы', -565, 565, 620, 1460],
  ['Заднепровский район', -565, -565, 620, -359],
  ['Ленинский район', -565, -359, -154, 565],
  ['Промышленный район', 124, -359, 620, 565],
  ['Южный бульвар', -154, 163, 124, 565],
  ['Соборная площадь', -154, -359, 124, 163],
]
export const zoneAt = (p) =>
  zones.find(([, x, z, a, b]) => p.x >= x && p.z >= z && p.x <= a && p.z <= b)?.[0] ?? 'Окрестности'
export const streets = [
  ['Р-120 · Рудня', -4220, -220, 0.13],
  ['Р-120 · Смоленск', -6890, -661, 0.39],
  ['Западный обход', -7460, -1200, -0.1],
  ['Рудня · Торговая площадь', -8490, -835, 0],
  ['Починок', 3700, 7400, 0],
  ['Цыбульники', 1280, 4180, 0.25],
  ['Р-120 · на Починок', 2645, 5660, 1.48],
  ['Южный автодром', 4460, 6780, 0],
  ['проспект Гагарина', 0, 240, Math.PI / 2],
  ['ул. Николаева', -321, 163, 0],
  ['ул. Кирова', -88, 425, 0],
  ['ул. Крупской', 290, 350, Math.PI / 2],
  ['ул. Дзержинского', -214, -66, -0.83],
  ['Витебское шоссе', -1900, -106, -0.46],
  ['Красный тракт', -1780, 426, -0.46],
  ['Колхозная площадь', 47, -415, 0],
  ['Днепр', -99, -359, 0],
  ['ул. Соболева', 220, -303, 0],
  ['ул. Большая Советская', 0, -201, Math.PI / 2],
  ['Московское шоссе', 1260, -565, 0],
  ['Краснинское шоссе', -1080, 26, -0.1],
  ['Рославльское шоссе', 1160, 1610, 1.22],
  ['Р-120 · на Рославль', 1680, 3350, 1.12],
  ['Пригорское', 2105, 4200, 0],
]

export function districtAt(p) {
  if (Math.abs(p.x) > 1700 || p.z > 1450) return zoneAt(p)
  if (p.z < -359) return 'Заднепровский район'
  return p.x > 124 ? 'Промышленный район' : 'Ленинский район'
}
