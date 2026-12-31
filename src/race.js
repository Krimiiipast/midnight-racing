import { directions } from './navigation.js'
import { roadsX, roadsZ, clamp, spawn } from './drive.js'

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
function route(id, name, kind, coords, unlock, limit) {
  const points = coords.map(([x, z]) => ({ x, z }))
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
  return { id, name, kind, points, total, unlock, limit, race: !limit, x: points[0].x, z: points[0].z }
}
function itinerary(id, name, kind, via, unlock, options = {}) {
  const coords = [via[0]]
  for (let i = 1; i < via.length; i++) {
    const [x, z] = via[i - 1],
      [u, v] = via[i]
    const path = directions({ x, z }, { x: u, z: v }).path
    for (const [a, b] of path) {
      const last = coords.at(-1)
      if (Math.hypot(a - last[0], b - last[1]) >= 12) coords.push([a, b])
    }
    const last = coords.at(-1)
    if (Math.hypot(u - last[0], v - last[1]) < 12) coords[coords.length - 1] = [u, v]
    else coords.push([u, v])
  }
  // Drop redundant gates on straight stretches, retaining bends and regular
  // intermediates. Each pilot uses the same continuous route as the GPS.
  const path = []
  for (const pt of coords) {
    if (path.length > 1) {
      const [x, z] = path.at(-2),
        [u, v] = path.at(-1)
      const dx = pt[0] - x,
        dz = pt[1] - z,
        len = Math.hypot(dx, dz)
      if (len > 12 && len < 220 && Math.abs((u - x) * dz - (v - z) * dx) / len < 0.85) path.pop()
    }
    path.push(pt)
  }
  return { ...route(id, name, kind, path, unlock, options.limit), ...options }
}
export function entrants(course, quality = 1) {
  if (course.police) return course.police
  if (!course.race) return 0
  if (course.duel) return 1
  const cap =
    course.id === 'sprint0' || course.id === 'final'
      ? 11
      : course.id === 'south' || course.id === 'bridges'
        ? 7
        : course.total > 950
          ? 5
          : 3
  return Math.min([3, 5, 11][quality], cap)
}
export const driverNames = [
  'Янтарь',
  'Индиго',
  'Грач',
  'Маяк',
  'Лира',
  'Феникс',
  'Комета',
  'Гром',
  'Иней',
  'Скат',
  'Вектор',
]
const lap = [
  [0, 267],
  [290, 267],
  [290, 425],
  [0, 425],
]
export const courses = [
  ...routes.map(([name, indices], i) =>
    route(
      'sprint' + i,
      name,
      'Спринт',
      indices.map(([a, b]) => [roadsX[a], roadsZ[b]]),
      i > 2 ? 'first' : null,
    ),
  ),
  route('circuit', 'Два круга', 'Кольцо', [...lap, ...lap, lap[0]], 'first'),
  route(
    'bridges',
    'Восточная дуга',
    'Спринт',
    [
      [565, -565],
      [695, -565],
      [850, -565],
      [1000, -565],
      [1000, -275],
      [1000, 0],
      [860, 0],
      [695, 0],
      [565, 0],
    ],
    'first',
  ),
  route(
    'express',
    'Экспресс',
    'Доставка',
    [
      [0, 565],
      [8, 780],
      [0, 950],
      [135, 959],
      [275, 968],
    ],
    null,
    41,
  ),
  route(
    'slide',
    'Боковой ход',
    'Дрифт',
    [
      [-565, 267],
      [-864, 267],
      [-913, 482],
      [-1010, 735],
    ],
    null,
    72,
  ),
  route(
    'timed',
    'Северное время',
    'На время',
    [
      [0, -565],
      [43, -730],
      [24, -939],
      [0, -1108],
      [-275, -1065],
      [-542, -1122],
    ],
    null,
    48,
  ),
  route(
    'rescue',
    'Ночная смена',
    'Доставка',
    [
      [695, 0],
      [695, 300],
      [695, 565],
      [578, 795],
      [275, 968],
    ],
    'courier',
    62,
  ),
  itinerary(
    'south',
    'Южный экспресс',
    'Спринт',
    [
      [290, 565],
      [565, 1125],
      [995, 1360],
      [2000, 4110],
    ],
    'first',
  ),
  itinerary(
    'return',
    'Из Вербовки',
    'Спринт',
    [
      [1880, 3790],
      [1420, 3650],
      [1190, 2650],
      [995, 1360],
      [1090, 830],
      [1000, 565],
      [565, 565],
    ],
    'series',
  ),
  itinerary(
    'ring',
    'Кольца Смоленска',
    'Спринт',
    [
      [-565, 0],
      [-864, 267],
      [-1020, 760],
      [-220, 1065],
      [0, 950],
      [0, 565],
      [0, 0],
    ],
    'known',
  ),
  itinerary(
    'final',
    'Финал · Р-120',
    'Чемпионат',
    [
      [0, 0],
      [565, 0],
      [1000, 0],
      [1000, 565],
      [1350, 926],
      [1850, 2010],
      [2210, 2290],
      [1890, 2800],
      [1880, 3790],
      [2160, 4560],
    ],
    'pro',
  ),
  itinerary(
    'duel1',
    'Искра',
    'Дуэль',
    [
      [0, -132],
      [0, -565],
      [-865, -565],
    ],
    null,
    { duel: 'Bison 440' },
  ),
  itinerary(
    'duel2',
    'Гранит',
    'Дуэль',
    [
      [1000, 565],
      [1000, 0],
      [1510, 0],
      [1510, -565],
    ],
    'rival',
    { duel: 'Adler M' },
  ),
  itinerary(
    'duel3',
    'Вьюга',
    'Дуэль',
    [
      [2210, 2290],
      [1890, 2800],
      [1510, 2700],
      [1510, 2930],
      [2000, 4230],
    ],
    'veteran',
    { duel: 'Fenix XR' },
  ),
  itinerary(
    'highway',
    'До рассвета',
    'На время',
    [
      [2000, 4230],
      [1510, 2700],
      [995, 1360],
      [565, 565],
    ],
    null,
    { limit: 182 },
  ),
  itinerary(
    'patrol1',
    'Синие огни',
    'Патруль',
    [
      [290, 0],
      [565, 0],
      [1000, 0],
      [1000, -565],
    ],
    null,
    { limit: 72, police: 1 },
  ),
  itinerary(
    'patrol2',
    'Предел',
    'Патруль',
    [
      [1510, 2930],
      [1880, 3790],
      [2000, 4230],
      [2160, 4560],
    ],
    'known',
    { limit: 76, police: 3 },
  ),
  itinerary(
    'hills',
    'За холмами',
    'Разведка',
    [
      [1190, 2650],
      [1220, 3270],
      [1420, 3650],
      [1700, 4170],
    ],
    null,
    { limit: 108 },
  ),
  itinerary(
    'r120',
    'До Починка',
    'Ночной спринт',
    [
      [2160, 4560],
      [2670, 5960],
      [3270, 6870],
      [3510, 7140],
      [3620, 7750],
    ],
    'first',
    { lighting: 'night' },
  ),
  itinerary(
    'reservoir',
    'По просёлкам',
    'На время',
    [
      [1190, 4140],
      [1235, 4280],
      [1380, 4310],
      [1380, 4210],
      [1700, 4170],
      [2000, 4230],
    ],
    null,
    { limit: 80 },
  ),
  itinerary(
    'deluge',
    'Ливень',
    'Мокрая трасса',
    [
      [2490, 5120],
      [3140, 5330],
      [3370, 5980],
      [3210, 6550],
      [3270, 6870],
    ],
    'first',
    { weather: 'rain', lighting: 'evening' },
  ),
  itinerary(
    'block',
    'Огни Починка',
    'Кольцо',
    [
      [3510, 7140],
      [4020, 7140],
      [3900, 7750],
      [3620, 7750],
      [3620, 7400],
      [3510, 7140],
    ],
    'series',
    { lighting: 'night' },
  ),
  itinerary(
    'duel4',
    'Север',
    'Дуэль',
    [
      [2870, 6280],
      [2450, 6440],
      [1910, 5840],
      [2320, 4910],
    ],
    'rival',
    { duel: 'Adler M', weather: 'drizzle' },
  ),
  itinerary(
    'west',
    'Западная дуга',
    'Спринт',
    [
      [-1510, -200],
      [-2680, 165],
      [-2350, 550],
      [-1850, 1130],
      [-1020, 760],
    ],
    'first',
  ),
  itinerary(
    'banks',
    'Огни набережной',
    'Спринт',
    [
      [-437, -415],
      [124, -415],
      [124, -303],
      [-275, -303],
      [-275, 0],
      [412, 0],
    ],
    'first',
    { minimum: 535, weather: 'drizzle' },
  ),
  itinerary(
    'carbon',
    'Кольцо S',
    'Кольцо',
    [
      [565, 267],
      [565, -415],
      [0, -415],
      [0, 565],
      [290, 565],
      [290, 267],
      [565, 267],
    ],
    'series',
    { minimum: 630, lighting: 'night' },
  ),
  itinerary(
    'rudnya',
    'Витебский тракт',
    'Закрытая трасса',
    [
      [-3080, 95],
      [-4360, -240],
      [-6110, -530],
      [-6920, -680],
      [-7850, -850],
      [-8490, -850],
    ],
    'series',
    { closed: true },
  ),
  itinerary(
    'bypass',
    'Западный обход',
    'Закрытая трасса',
    [
      [-8710, -850],
      [-8640, -1090],
      [-8020, -1080],
      [-6920, -680],
      [-6110, -530],
      [-4820, -240],
    ],
    'first',
    { closed: true },
  ),
  route('autodrome', 'Южный автодром', 'Два круга', [...circuitSouth, ...circuitSouth.slice(1)], 'series'),
]
const surprise = [
  route(
    'blitz',
    'На рассвете',
    'Вызов',
    [
      [124, 0],
      [124, 163],
      [124, 267],
      [124, 425],
      [124, 565],
    ],
    null,
    21,
  ),
  route(
    'dash',
    'Последний рейс',
    'Вызов',
    [
      [-154, -132],
      [-275, -132],
      [-437, -132],
      [-565, -132],
    ],
    null,
    18,
  ),
]
export function clock(seconds) {
  const t = Math.round(seconds * 100)
  return Math.floor(t / 6000) + ':' + ((t % 6000) / 100).toFixed(2).padStart(5, '0')
}
import { services, circuitSouth, secrets, badges, barn } from './roads.js'
import { award, earned, profile, parts, pay, money } from './profile.js'
import { match, gridSlot, eligibility } from './competition.js'
import { fleet, thrust } from './fleet.js'

// Blend incoming and outgoing tangents across a 16 m quadratic bend.
function pose(r, points) {
  const i = r.segment,
    p = points[i],
    next = points[i + 1]
  const u = r.at - p.at
  let x = p.x + p.dx * u,
    z = p.z + p.dz * u,
    dx = p.dx,
    dz = p.dz
  const radius = Math.min(8, p.length * 0.48)
  const corner = u < radius && i > 0 ? i : next.at - r.at < radius && next.length ? i + 1 : 0
  if (corner) {
    const b = points[corner],
      a = points[corner - 1],
      s = (r.at - b.at + radius) / (radius * 2),
      t = 1 - s
    x = b.x + radius * (s * s * b.dx - t * t * a.dx)
    z = b.z + radius * (s * s * b.dz - t * t * a.dz)
    dx = t * a.dx + s * b.dx
    dz = t * a.dz + s * b.dz
  }
  r.x = x - dz * r.lane
  r.z = z + dx * r.lane
  r.yaw = Math.atan2(dx, -dz)
}
function pilot(r, course, time, dt, others) {
  if (r.finish !== null) return
  const p = course.points[r.segment],
    next = course.points[r.segment + 1]
  let limit = r.pace * (1 - 0.12 * r.damage)
  for (let i = r.segment; i < course.points.length - 2; i++) {
    const a = course.points[i],
      b = course.points[i + 1],
      remaining = b.at - r.at
    if (remaining > 240) break
    const bend = Math.max(0, 1 - a.dx * b.dx - a.dz * b.dz)
    if (bend > 0.003) {
      const target =
        ([8.5, 11, 9.5, 11.5][r.style] * r.skill * Math.sqrt(r.spec.grip / 8)) / Math.pow(bend, 0.25)
      limit = Math.min(limit, Math.sqrt(target ** 2 + 1.75 * r.spec.braking * Math.max(0, remaining - 6)))
    }
  }
  const mistake = Math.max(0, Math.sin(time * 0.57 + r.seed) - 0.91) / 0.09
  limit *= 1 - (1 - r.skill) * (r.style === 2 ? 1.6 : 0.85) * mistake
  r.passTime = (r.passTime ?? 0) - dt
  let lane = r.passTime > 0 ? r.pass : r.home,
    gap = Infinity
  for (const other of others) {
    if (other === r || other.finish != null || Math.abs(other.x - r.x) > 35 || Math.abs(other.z - r.z) > 35)
      continue
    const x = other.x - r.x,
      z = other.z - r.z,
      a = x * p.dx + z * p.dz,
      side = z * p.dx - x * p.dz
    // A car already ahead has priority through a bend. Compare progress
    // along the course, since world-space projections reverse on hairpins.
    if (other.at != null && other.at < r.at) continue
    if (a > -6 && a < 30 && Math.abs(side) < 2.45) {
      if (r.passTime <= 0) {
        r.pass = r.lane + side > 0 ? -3.55 : 3.55
        r.passTime = 1.65
      }
      lane = r.pass
      if (a > 0 && Math.abs(side) < 2) gap = Math.min(gap, a)
    }
  }
  if (gap < 22) limit = Math.min(limit, Math.sqrt(Math.max(0, 20 * (gap - 4.9))))
  if (
    others.some(
      (o) =>
        o !== r &&
        (o.x - r.x) ** 2 + (o.z - r.z) ** 2 < 64 &&
        Math.abs((o.z - r.z) * p.dx - (o.x - r.x) * p.dz + r.lane - lane) < 2.15,
    )
  )
    lane = r.lane
  if (r.v < 0.5 && gap < 5) {
    r.blocked = (r.blocked ?? 0) + dt
    if (r.blocked > 0.65) {
      // A stopped player on a corner apex needs a tighter passing arc.
      const bend = p.dx * (next.dz ?? 0) - p.dz * (next.dx ?? 0)
      lane = next.at - r.at < 10 && Math.abs(bend) > 0.25 ? Math.sign(bend) * 4.25 : r.pass
      if (Math.abs(lane - r.lane) < 0.25) limit = Math.max(limit, 2.4)
    }
  } else r.blocked = 0
  const change = [3, 4.6, 4.1, 3.8][r.style] * dt
  if (gap === Infinity) lane -= Math.sign(lane) * mistake * (1 - r.skill) * 4
  r.lane = clamp(lane, r.lane - change, r.lane + change)
  r.v = clamp(
    limit,
    r.v - r.spec.braking * 1.1 * dt,
    r.v + dt * Math.max(0, thrust(r.spec, r.v)) * r.skill * (1 - 0.18 * r.damage),
  )
  // A hard contact dissipates energy. Once a lane opens, the same engine
  // curve accelerates the car back up to speed, irrespective of race order.
  if (gap < 4.4 && r.v > 5) {
    r.damage = Math.min(1, r.damage + (r.v - 5) * 0.003)
    r.v *= 0.42
    r.passTime = Math.max(r.passTime, 0.85)
  }
  r.at = Math.min(course.total, r.at + r.v * dt)
  pose(r, course.points)
  if (r.at >= next.at) {
    r.segment++
    if (r.at >= course.total) r.finish = time
  }
}
const near = (p, l, r = 13) => Math.hypot(p.x - l.x, p.z - l.z) < r
export class Events {
  constructor(random = Math.random, progress = profile(), persist = () => {}) {
    this.random = random
    this.profile = progress
    this.persist = persist
    this.difficulty = 1
    this.quality = 1
    this.bonus = null
    this.wait = 24
    this.last = null
    this.clear()
  }
  get available() {
    return this.bonus ? [...courses, this.bonus] : courses
  }
  clear() {
    this.phase = 'free'
    this.course = this.shop = null
    this.rivals = []
    this.time = this.next = this.score = 0
    this.reward = ''
    this.notice = ''
    this.noticeTime = 0
  }
  dismiss() {
    this.ignored = this.shop ?? this.course
    this.clear()
  }
  get active() {
    return this.phase === 'countdown' || this.phase === 'running' || this.phase === 'results'
  }
  get target() {
    return this.course?.points[this.next]
  }
  retry(player) {
    if (!['countdown', 'running'].includes(this.phase)) return false
    return this.launch(player)
  }
  start(player) {
    const c = this.course
    if (this.phase !== 'offer' || !near(player, c) || eligibility(this.profile, c, player.spec)) return false
    this.startDifficulty = this.difficulty
    const n = entrants(c, this.quality)
    this.playerSlot = c.police
      ? 0
      : c.duel
        ? 1
        : Math.min(n, Math.floor(n / 2) + (c.kind === 'Кольцо' ? 1 : 0))
    this.grid = Object.freeze(
      match(player.spec, c, n, this.difficulty, this.random).map((driver, i) =>
        Object.freeze({
          ...driver,
          slot: i >= this.playerSlot ? i + 1 : i,
          name: c.duel ? c.name : c.police ? 'Экипаж ' + (i + 1) : driverNames[i],
        }),
      ),
    )
    return this.launch(player)
  }
  launch(player) {
    const c = this.course,
      n = this.grid.length + 1
    const { damage, dirt, front, rear, sideDamage, nitro, tank, recharge } = player
    const { x, z, yaw } = gridSlot(c, n, this.playerSlot)
    Object.assign(player, spawn(player.spec), {
      x,
      z,
      yaw,
      damage,
      dirt,
      front,
      rear,
      sideDamage,
      nitro,
      tank,
      recharge,
    })
    this.rivals = this.grid.map((d) => {
      const pos = gridSlot(c, n, d.slot)
      return {
        ...d,
        ...pos,
        home: pos.lane,
        segment: 0,
        finish: null,
        v: 0,
        damage: 0,
        length: d.spec.length,
      }
    })
    this.next = 1
    this.score = 0
    this.time = -3
    this.phase = 'countdown'
    return true
  }
  position(player) {
    const from = this.course.points[this.next - 1]
    const at = from.at + clamp((player.x - from.x) * from.dx + (player.z - from.z) * from.dz, 0, from.length)
    return 1 + this.rivals.filter((r) => r.finish !== null || r.at > at).length
  }
  grant(id, category, event = null) {
    const p = this.profile,
      before = p.cash
    const keys = category ? award(p, id, category) : []
    if (!event) {
      p.cash += 450
      p.stats.income += 450
      p.rep += 35
    }
    const result = pay(
      p,
      event,
      this.startDifficulty,
      event ? (this.won ? 1 : event.race ? this.rank : 0) : 0,
    )
    keys.push(...result.keys)
    this.payout = money(p.cash - before) + ' · +' + (result.rep + (event ? 0 : 35)) + ' REP'
    if (result.bonuses.length) this.payout += ' · ' + result.bonuses.join(' / ')
    this.persist(this.profile)
    return [
      ...fleet.filter((c) => keys.includes(c.unlock)).map((c) => c.name),
      ...Object.values(parts).flatMap(([title, ...list]) =>
        list.filter(([, lock]) => keys.includes(lock)).map(([label]) => title + ' · ' + label),
      ),
    ].join(' / ')
  }
  explore(player, dt) {
    this.noticeTime -= dt
    this.wait -= dt
    if (this.wait <= 0) {
      if (this.bonus) {
        this.bonus = null
        this.wait = 48 + this.random() * 45
      } else {
        const pool = surprise.filter((c) => c !== this.last)
        this.bonus = this.last = pool[Math.floor(this.random() * pool.length)]
        this.wait = 100
        this.notice = 'Новый вызов на карте · ' + this.bonus.name
        this.noticeTime = 5
      }
    }
    if (!this.profile.discoveries.includes(barn.name) && near(player, barn, 18)) {
      const reward = this.grant(barn.name, 'discoveries')
      this.notice = 'Находка · ' + reward + ' · ' + this.payout
      this.noticeTime = 7
    }
    for (const spot of badges)
      if (!this.profile.tokens.includes(spot.name) && near(player, spot, 7)) {
        const reward = this.grant(spot.name, 'tokens')
        this.notice =
          'Значок «' +
          spot.name +
          '» · ' +
          this.profile.tokens.length +
          '/' +
          badges.length +
          ' · ' +
          this.payout +
          ' ' +
          reward
        this.noticeTime = 6
      }
    for (const spot of secrets)
      if (!this.profile.found.includes(spot.name) && near(player, spot, 21)) {
        const reward = this.grant(spot.name, 'found')
        this.notice = spot.name + ' · ' + this.profile.found.length + '/4 · ' + this.payout + ' ' + reward
        this.noticeTime = 6
      }
    if (this.ignored && !near(player, this.ignored, 16)) this.ignored = null
    this.shop = services.find((s) => s !== this.ignored && near(player, s))
    this.course = this.available.find((c) => c !== this.ignored && near(player, c))
    this.phase = this.shop ? 'shop' : this.course ? 'offer' : 'free'
  }
  advance(player, dt, traffic = []) {
    if (this.phase === 'results') return
    if (!this.active) return this.explore(player, dt)
    this.time += dt
    if (this.time < 0) return
    this.phase = 'running'
    const c = this.course
    const others = [player, ...this.rivals, ...traffic]
    for (const r of this.rivals) pilot(r, c, this.time, dt, others)
    if (c.id === 'slide' && Math.abs(player.v) > 6 && Math.abs(player.side) > 2)
      this.score += Math.abs(player.side) * dt * 10
    const expired =
      (c.limit && this.time > c.limit) || (c.police && this.rivals.some((r) => r.finish !== null))
    if (!expired) {
      if (!near(player, this.target, c.race ? 10 : 17)) return
      if (this.next < c.points.length - 1) {
        this.next++
        return
      }
    }
    this.rank = this.position(player)
    this.won = !expired && this.rank === 1 && (c.id !== 'slide' || this.score >= 80)
    this.reward = this.grant(c.id, this.won ? (c.race ? 'wins' : 'done') : null, c)
    this.phase = 'results'
  }
}
