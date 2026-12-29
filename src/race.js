import { roadsX, roadsZ, clamp, spawn, damp } from './drive.js'

// Routes use intersections, never interpolated diagonals through buildings.
const routes = [
  [
    'Соборный проспект',
    [
      [4, 5],
      [4, 4],
      [4, 3],
      [4, 2],
      [4, 1],
    ],
  ],
  [
    'Южная дуга',
    [
      [2, 6],
      [3, 6],
      [4, 6],
      [4, 5],
      [4, 4],
      [5, 4],
      [6, 4],
    ],
  ],
  [
    'Вдоль стены',
    [
      [2, 2],
      [2, 3],
      [2, 4],
      [1, 4],
      [1, 5],
      [1, 6],
    ],
  ],
  [
    'Промзона',
    [
      [6, 7],
      [6, 6],
      [6, 5],
      [6, 4],
      [7, 4],
      [7, 3],
      [7, 2],
    ],
  ],
  [
    'Заднепровье',
    [
      [7, 1],
      [6, 1],
      [5, 1],
      [4, 1],
      [3, 1],
      [2, 1],
    ],
  ],
  [
    'Восточный рывок',
    [
      [1, 4],
      [2, 4],
      [3, 4],
      [4, 4],
      [5, 4],
      [6, 4],
      [7, 4],
    ],
  ],
]
export const courses = routes.map(([name, indices]) => {
  const points = indices.map(([a, b]) => ({ x: roadsX[a], z: roadsZ[b] }))
  let total = 0
  for (const [i, p] of points.entries()) {
    p.at = total
    const next = points[i + 1]
    if (!next) break
    p.length = Math.hypot(next.x - p.x, next.z - p.z)
    total += p.length
    p.dx = (next.x - p.x) / p.length
    p.dz = (next.z - p.z) / p.length
  }
  return { name, points, total }
})
export function clock(seconds) {
  const ticks = Math.round(seconds * 100)
  return Math.floor(ticks / 6000) + ':' + ((ticks % 6000) / 100).toFixed(2).padStart(5, '0')
}
function rival(points, lane, pace) {
  return {
    x: points[0].x - lane * points[0].dz,
    z: points[0].z + lane * points[0].dx,
    yaw: Math.atan2(points[0].dx, -points[0].dz),
    lane,
    pace,
    v: 0,
    at: 0,
    segment: 0,
    finish: null,
  }
}

// Rivals plan braking from the remaining straight and blend lanes over a turn.
function pilot(r, course, time, dt) {
  if (r.finish !== null) return
  const p = course.points[r.segment],
    next = course.points[r.segment + 1]
  const turn = next.length && (p.dx !== next.dx || p.dz !== next.dz)
  const remaining = next.at - r.at
  const limit = turn ? Math.min(r.pace, Math.sqrt(100 + 17 * remaining)) : r.pace
  r.v = clamp(limit, r.v - 10 * dt, r.v + dt * r.pace * 0.153)
  r.at = Math.min(course.total, r.at + r.v * dt)
  const u = r.at - p.at
  const before = course.points[r.segment - 1] ?? p
  const f = clamp(u / 9, 0, 1)
  const dx = before.dx + (p.dx - before.dx) * f,
    dz = before.dz + (p.dz - before.dz) * f
  r.x = p.x + p.dx * u - r.lane * dz
  r.z = p.z + p.dz * u + r.lane * dx
  const angle = Math.atan2(p.dx, -p.dz) - r.yaw
  r.yaw += damp(0, Math.atan2(Math.sin(angle), Math.cos(angle)), 11, dt)
  if (r.at >= next.at) {
    r.segment++
    if (r.at >= course.total) r.finish = time
  }
}

export class Events {
  constructor(random = Math.random) {
    this.random = random
    this.last = -1
    this.clear(11)
  }
  clear(delay = 38 + this.random() * 42) {
    this.phase = 'free'
    this.wait = delay
    this.course = null
    this.rivals = []
    this.time = 0
    this.next = 0
  }
  get active() {
    return ['countdown', 'running', 'results'].includes(this.phase)
  }
  get target() {
    return this.course?.points[this.next]
  }
  start(player) {
    if (this.phase !== 'offer') return
    const { points } = this.course,
      p = points[0]
    // Keep wear when moving onto the starting grid.
    const { damage, front, rear, sideDamage } = player
    Object.assign(player, spawn(player.spec), {
      x: p.x,
      z: p.z,
      yaw: Math.atan2(p.dx, -p.dz),
      damage,
      front,
      rear,
      sideDamage,
    })
    this.next = 1
    this.rivals = [rival(points, -3.3, 30 + this.random() * 4), rival(points, 3.3, 25 + this.random() * 4)]
    this.time = -3
    this.phase = 'countdown'
  }
  position(player) {
    const from = this.course.points[this.next - 1]
    const at = from.at + clamp((player.x - from.x) * from.dx + (player.z - from.z) * from.dz, 0, from.length)
    return 1 + this.rivals.filter((r) => r.finish !== null || r.at > at).length
  }
  advance(player, dt) {
    if (this.phase === 'results') return
    if (!this.active) {
      this.wait -= dt
      if (this.wait > 0) return
      if (this.phase === 'offer') {
        this.clear()
        return
      }
      const choices = courses.filter((_, i) => i !== this.last)
      this.course = choices[Math.floor(this.random() * choices.length)]
      this.last = courses.indexOf(this.course)
      this.phase = 'offer'
      this.wait = 32
      return
    }
    this.time += dt
    if (this.time < 0) return
    this.phase = 'running'
    for (const r of this.rivals) pilot(r, this.course, this.time, dt)
    if (Math.hypot(this.target.x - player.x, this.target.z - player.z) < 10) {
      if (this.next === this.course.points.length - 1) {
        this.rank = this.position(player)
        this.phase = 'results'
      } else this.next++
    }
  }
}
