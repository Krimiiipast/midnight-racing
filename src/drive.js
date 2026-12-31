import { approach, lift } from './overpass.js'
import {
  surfaceAt,
  surfaces,
  westHighway,
  rudnya,
  southernHighway,
  highway,
  circles,
  inCore,
  closest,
  outerDistrict,
} from './roads.js'
import { fleet, thrust } from './fleet.js'
export const roadsX = [-565, -437, -275, -154, 0, 124, 290, 412, 565]
export const roadsZ = [-565, -415, -303, -132, 0, 163, 267, 425, 565]
export const width = (n) => (!n || Math.abs(n) === 565 || n === -275 || n === 267 ? 21 : 12)
export const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x))
export const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt))
export const spawn = (spec = fleet[0]) => ({
  spec,
  nitro: 0,
  tank: 1,
  boost: false,
  recharge: 0,
  damage: 0,
  dirt: 0,
  bounce: 0,
  roll: 0,
  pitch: 0,
  rollRate: 0,
  pitchRate: 0,
  stroke: 0,
  flip: 0,
  spin: 0,
  lift: 0,
  vertical: 0,
  upsideDown: false,
  impactSide: 0,
  wet: 0,
  grit: 0,
  front: 0,
  rear: 0,
  sideDamage: 0,
  accel: 0,
  kmh: 0,
  x: 2.65,
  z: 92,
  v: 0,
  side: 0,
  yaw: 0,
  steer: 0,
  brake: false,
  impact: 0,
})
export const district = (x, z) =>
  !inCore(x, z)
    ? outerDistrict(x, z)
    : z < -303
      ? 'Заднепровье'
      : x < -154
        ? 'Крепостная стена'
        : x > 124
          ? 'Промышленный район'
          : z > 163
            ? 'Южный бульвар'
            : 'Соборная площадь'

export function randomSeed(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}

// Broad phase: a 32 m grid. Keep the narrow phase local even in dense courtyards.
export class Obstacles {
  cells = new Map()
  buildings = []
  add(x, z, w, d, building = false) {
    const box = { x, z, w: w / 2, d: d / 2, building }
    if (building) this.buildings.push(box)
    for (let i = Math.floor((x - w / 2 - 20) / 32); i <= Math.floor((x + w / 2 + 20) / 32); i++) {
      for (let j = Math.floor((z - d / 2 - 20) / 32); j <= Math.floor((z + d / 2 + 20) / 32); j++) {
        const key = i * 1000 + j
        if (!this.cells.has(key)) this.cells.set(key, [])
        this.cells.get(key).push(box)
      }
    }
  }
  near(x, z) {
    return this.cells.get(Math.floor(x / 32) * 1000 + Math.floor(z / 32)) || []
  }
}

function resolve(p, nx, nz, depth, car) {
  p.x += nx * depth
  p.z += nz * depth
  const s = Math.sin(p.yaw),
    c = Math.cos(p.yaw)
  const forward = nx * s - nz * c,
    lateral = nx * c + nz * s
  const moving = Number.isFinite(car?.v)
  const relative = moving ? car.v * (nx * Math.sin(car.yaw) - nz * Math.cos(car.yaw)) : 0
  const hit = forward * p.v + lateral * p.side - relative
  if (hit < 0) {
    if (-hit > p.impact) {
      p.impact = -hit
      p.impactSide = lateral
      p.contact = Math.abs(forward) < 0.55 ? 'sideDamage' : forward < 0 ? 'front' : 'rear'
    }
    const impulse = hit * (moving ? 0.57 : 1.12)
    p.v -= impulse * forward
    p.side -= impulse * lateral
    if (moving) {
      car.v = Math.max(0, car.v + impulse * (nx * Math.sin(car.yaw) - nz * Math.cos(car.yaw)))

      const axis = nx * Math.sin(car.yaw) - nz * Math.cos(car.yaw)
      const part = Math.abs(axis) < 0.55 ? 'sideDamage' : axis > 0 ? 'front' : 'rear'
      const severity = Math.max(0, -hit - 3) * 0.016
      if (severity) {
        car.contact = part
        car[part] = Math.min(1, (car[part] ?? 0) + severity)
        car.damage = Math.min(1, (car.damage ?? 0) + severity)
      }
    }
  }
}

// Three overlapping discs approximate the selected body, including its bumpers.
function collide(p, world, traffic) {
  const nearby = world.near(p.x, p.z)
  const s = Math.sin(p.yaw),
    c = Math.cos(p.yaw)
  const extent = p.spec.length / 2 - 0.94
  for (const offset of [-extent, 0, extent]) {
    for (const box of nearby) {
      const x = p.x + offset * s - box.x,
        z = p.z - offset * c - box.z
      const dx = x - clamp(x, -box.w, box.w),
        dz = z - clamp(z, -box.d, box.d)
      const r2 = dx * dx + dz * dz
      if (r2 >= 0.96 ** 2) continue
      if (r2 > 0) {
        const r = Math.sqrt(r2)
        resolve(p, dx / r, dz / r, 0.96 - r)
      } else if (box.w - Math.abs(x) < box.d - Math.abs(z)) {
        resolve(p, x >= 0 ? 1 : -1, 0, box.w - Math.abs(x) + 0.96)
      } else resolve(p, 0, z >= 0 ? 1 : -1, box.d - Math.abs(z) + 0.96)
    }
    for (const car of traffic) {
      if (car.finish != null || Math.abs(lift(car) - lift(p)) > 3) continue
      if (Math.abs(p.x - car.x) > 10 || Math.abs(p.z - car.z) > 10) continue
      const half = (car.length ?? 4.1) * 0.5 - 0.95
      const end = clamp(
        (p.x + s * offset - car.x) * Math.sin(car.yaw) - (p.z - c * offset - car.z) * Math.cos(car.yaw),
        -half,
        half,
      )
      {
        const x = p.x + s * offset - car.x - end * Math.sin(car.yaw)
        const z = p.z - c * offset - car.z + end * Math.cos(car.yaw)
        const d = Math.hypot(x, z)
        if (d > 0 && d < 1.92) resolve(p, x / d, z / d, 1.92 - d, car)
      }
    }
  }
}

// Damped suspension, advanced at the same fixed frequency as tyre forces.
function suspension(p, dt, angle, rough) {
  const k = 1 + (p.spec.suspension ?? 0) * 0.22
  const roll = (clamp((angle * p.v) / dt, -19, 19) * 0.0042) / k
  const pitch = (clamp(p.accel, -15, 12) * 0.004) / k
  p.rollRate += ((roll - p.roll) * 122 * k - p.rollRate * 13) * dt
  p.pitchRate += ((pitch - p.pitch) * 146 * k - p.pitchRate * 15) * dt
  p.roll = clamp(p.roll + p.rollRate * dt, -0.14, 0.14)
  p.pitch = clamp(p.pitch + p.pitchRate * dt, -0.12, 0.12)
  const excitation =
    rough *
    Math.min(0.072, Math.abs(p.v) * 0.004) *
    (Math.sin(0.81 * p.x + 1.6 * p.z) + 0.42 * Math.cos(2.4 * p.x - 0.72 * p.z))
  p.stroke += ((excitation - p.bounce) * 390 * k - 21 * p.stroke) * dt
  p.bounce = clamp(p.bounce + p.stroke * dt, -0.085, 0.095)
  if (p.impact > 12 && !p.lift && !p.spin && !p.upsideDown) {
    p.vertical = Math.min(4.4, (p.impact - 12) * 0.113)
    p.pitchRate = p.contact === 'front' ? -1.35 : 0.9
    p.rollRate = p.impactSide * 1.6
    if (p.impact > 33 && Math.abs(p.impactSide) > 0.46)
      p.spin = -Math.sign(p.impactSide) * Math.min(5.2, p.impact * 0.117)
  }
  if (p.lift > 0 || p.vertical > 0) {
    p.vertical -= 9.81 * dt
    p.lift = Math.max(0, p.lift + p.vertical * dt)
    if (!p.lift) {
      p.stroke = -0.6
      p.vertical = 0
    }
  }
  if (p.spin) {
    p.flip += p.spin * dt
    if (Math.abs(p.flip) >= Math.PI) {
      p.flip = Math.sign(p.spin) * Math.PI
      p.upsideDown = true
      p.spin = 0
    }
  }
}
export function drive(p, input, dt, world, traffic = []) {
  if (p.spin || p.upsideDown || p.lift > 0.08)
    input = { up: false, down: false, left: false, right: false, hand: p.upsideDown }

  const spec = p.spec
  if (
    !p.surface ||
    Math.abs(p.x - p.sampleX) + Math.abs(p.z - p.sampleZ) > 1 ||
    p.sampleWet !== p.wet > 0.45
  ) {
    p.surface = world.height ? surfaceAt(p.x, p.z, p.wet) : 'asphalt'
    p.sampleX = p.x
    p.sampleZ = p.z
    p.sampleWet = p.wet > 0.45
  }
  const [traction, drag, rough, soil] = surfaces[p.surface]
  const inertia = clamp(1350 / spec.mass, 0.76, 1.26)
  const grip = (p.gripFactor = damp(p.gripFactor ?? traction, traction * (1 - 0.055 * p.wet), 12, dt))
  p.grit = damp(p.grit, rough, 12, dt)
  const gas = Number(input.up) - Number(input.down)
  const speed = Math.abs(p.v)
  const turn = Number(input.right) - Number(input.left)
  p.steer = damp(p.steer, turn, turn ? 6.6 * inertia : 10 * inertia, dt)
  p.brake = !!input.hand || gas * p.v < 0
  p.impact = 0
  const rolling = 1.12 + 0.00075 * speed * speed
  p.boost = !!(p.nitro && input.boost && gas > 0 && !p.brake && p.v >= 0 && p.tank > 0)
  if (p.boost) {
    p.tank = Math.max(0, p.tank - dt / (p.nitro === 2 ? 6 : 4))
    p.recharge = 3
  } else if (p.recharge > 0) p.recharge -= dt
  else if (!input.boost) p.tank = Math.min(1, p.tank + dt / 17)
  const effort = input.hand
    ? -Math.sign(p.v) * 13
    : p.brake
      ? gas * spec.braking
      : gas > 0
        ? thrust(spec, speed) * (1 - 0.24 * p.damage) + (p.boost ? 7 : 0)
        : gas < 0
          ? -4.8
          : -Math.sign(p.v) * rolling
  p.accel = damp(p.accel, effort * grip - Math.sign(p.v) * drag * speed, (p.brake ? 18 : 9) * inertia, dt)
  if (p.brake || !gas) {
    p.v = Math.sign(p.v) * Math.max(0, speed - Math.abs(p.accel) * dt)
    if (!p.v) p.accel = 0
  } else {
    p.v = clamp(p.v + p.accel * dt, -13, Math.max(speed, (spec.top / 3.6) * (p.boost ? 1.18 : 1)))
  }
  const angle =
    ((p.steer * Math.sqrt(grip) * Math.tanh(p.v / 6) * spec.turn) / (1 + speed * 0.026)) *
    dt *
    (input.hand ? 1.7 : 1)
  p.yaw += angle
  // Rotate momentum into the new body frame before applying tyre grip.
  const forward = p.v * Math.cos(angle) + p.side * Math.sin(angle)
  p.side = damp(
    p.side * Math.cos(angle) - p.v * Math.sin(angle),
    0,
    input.hand
      ? 1.55
      : spec.grip * grip * (1 - 0.18 * p.sideDamage) * (1 - Math.min(0.14, Math.abs(p.pitch) * 2)),
    dt,
  )
  p.v = forward
  if (world.height) {
    const rise =
      world.height(p.x + Math.sin(p.yaw), p.z - Math.cos(p.yaw)) -
      world.height(p.x, p.z) +
      lift(p, p.x + Math.sin(p.yaw)) -
      lift(p)
    if (speed > 0.4) p.v -= 9.81 * rise * dt
  }
  const x = p.x,
    z = p.z
  p.x += (Math.sin(p.yaw) * p.v + Math.cos(p.yaw) * p.side) * dt
  p.z += (-Math.cos(p.yaw) * p.v + Math.sin(p.yaw) * p.side) * dt
  approach(p, x, z)
  collide(p, world, traffic)
  if (p.impact > 2.5) {
    const severity = clamp(((p.impact - 2.5) ** 1.4 * spec.mass) / 235000, 0, 1)
    p.damage = Math.min(1, p.damage + severity)
    p[p.contact] = Math.min(1, p[p.contact] + severity)
    p.accel = 0
  }
  suspension(p, dt, angle, rough)
  // Sample resolved displacement, including lateral slide. Recovery never contributes.
  const dy = world.height ? world.height(p.x, p.z) - world.height(x, z) + lift(p) - lift(p, x) : 0
  p.travel = Math.hypot(p.x - x, p.z - z, dy)
  p.dirt = Math.min(1, p.dirt + p.travel * soil)
  const measured = (3.6 * p.travel) / dt
  p.kmh = damp(p.kmh, measured, 15, dt)
  if (measured < 0.1 && p.kmh < 0.5) p.kmh = 0
}

export function repair(p) {
  p.damage = p.front = p.rear = p.sideDamage = 0
}

export function resetToRoad(p, traffic) {
  const nearest = (list, n) => list.reduce((a, b) => (Math.abs(a - n) < Math.abs(b - n) ? a : b))
  const x = nearest(roadsX, p.x),
    z = nearest(roadsZ, p.z)
  const vertical = Math.abs(p.x - x) < Math.abs(p.z - z)
  const dir = (vertical ? Math.cos(p.yaw) : Math.sin(p.yaw)) >= 0 ? 1 : -1
  const spot = spawn(p.spec)
  for (const key of ['damage', 'dirt', 'front', 'rear', 'sideDamage', 'nitro', 'tank', 'recharge'])
    spot[key] = p[key]
  if (!inCore(p.x, p.z)) {
    let r = closest(p.x, p.z)
    for (const [x, z] of circles)
      if (Math.hypot(r.x - x, r.z - z) < 22) {
        const a = Math.atan2(p.z - z, p.x - x)
        r = { x: x + 27 * Math.cos(a), z: z + 27 * Math.sin(a), yaw: a }
      }
    delete p.deck
    Object.assign(p, spot, { x: r.x, z: r.z, yaw: r.yaw + (Math.cos(r.yaw - p.yaw) < 0 ? Math.PI : 0) })
    return
  }
  spot.yaw = vertical ? (dir > 0 ? 0 : Math.PI) : (dir * Math.PI) / 2
  for (let i = 0; i < 30; i++) {
    const shift = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 6
    spot.x = vertical ? x + dir * 2.7 : clamp(p.x + shift, -560, 560)
    spot.z = vertical ? clamp(p.z + shift, -560, 560) : z + dir * 2.7
    if (traffic.every((t) => Math.hypot(t.x - spot.x, t.z - spot.z) > 7)) break
  }
  Object.assign(p, spot)
}

// Clockwise loops on right-hand lanes with rounded corners.
function loop(l, r, t, b) {
  const path = []
  const corners = [
    [l + 6, t + 6],
    [r - 6, t + 6],
    [r - 6, b - 6],
    [l + 6, b - 6],
  ]
  corners.forEach(([x, z], k) => {
    for (let j = 0; j <= 6; j++) {
      const a = Math.PI + ((k + j / 6) * Math.PI) / 2
      path.push([x + 6 * Math.cos(a), z + 6 * Math.sin(a)])
    }
  })
  return path
}

export function makeTraffic() {
  const cars = []
  for (let i = 0; i < 26; i++) {
    const ix = i % 6,
      iz = (i * 5 + Math.floor(i / 6)) % 6
    const l = roadsX[ix] + 2.7,
      r = roadsX[ix + 2 + (i % 2)] - 2.7
    const t = roadsZ[iz] + 2.7,
      b = roadsZ[iz + 2 + (i % 3 === 0 ? 1 : 0)] - 2.7
    const path = loop(l, r, t, b)
    const step = (i * 7 + 6 + 7 * Math.floor(i / 6)) % path.length
    const [x, z] = path[step],
      [endX, endZ] = path[(step + 1) % path.length]
    const fraction = (i * 0.618 + 0.35) % 1
    cars.push({
      path,
      step: (step + 1) % path.length,
      x: x + (endX - x) * fraction,
      z: z + (endZ - z) * fraction,
      yaw: Math.atan2(endX - x, z - endZ),
      speed: 8 + (i % 6),
    })
  }
  // Approaching the central avenue from both directions.
  for (const [x, z, dir] of [
    [-2.7, 27, 1],
    [7.55, 36, -1],
    [-7.55, -63, 1],
    [2.7, -103, -1],
  ]) {
    const path = dir < 0 ? loop(x, 287.3, -300.3, 264.3) : loop(-272.3, x, -300.3, 264.3)
    cars.push({
      path,
      step: dir < 0 ? 0 : 14,
      x,
      z,
      yaw: dir < 0 ? 0 : Math.PI,
      speed: 9 + (cars.length % 5),
    })
  }
  // Spread additional loops across the network without spawning overlapping cars.
  const rand = randomSeed(3654)
  for (let n = 0; cars.length < 112 && n < 400; n++) {
    const i = Math.floor(rand() * 7),
      j = Math.floor(rand() * 7)
    const lane = (v) => (width(v) > 14 && rand() > 0.42 ? 7.4 : 2.7)
    const l = roadsX[i],
      r = roadsX[Math.min(8, i + 1 + Math.floor(rand() * 3))]
    const t = roadsZ[j],
      b = roadsZ[Math.min(8, j + 1 + Math.floor(rand() * 3))]
    const path = loop(l + lane(l), r - lane(r), t + lane(t), b - lane(b))
    const step = Math.floor(rand() * 4) * 7
    const [x0, z0] = path[(step + 27) % 28],
      [x1, z1] = path[step]
    const fraction = rand()
    const x = x0 + (x1 - x0) * fraction,
      z = z0 + (z1 - z0) * fraction
    if (Math.hypot(x - 2.65, z - 92) < 20 || cars.some((c) => Math.hypot(c.x - x, c.z - z) < 11)) continue
    cars.push({ path, step, x, z, yaw: Math.atan2(x1 - x0, z0 - z1), speed: 8 + rand() * 6 })
  }
  // Less frequent shuttles along the river, across the bridges and on the western bypass.
  for (const [l, r, t, b] of [
    [-861, -568, -562, -306],
    [568, 692, -562, -3],
    [568, 692, 3, 562],
    [698, 997, -562, -3],
  ]) {
    const path = loop(l, r, t, b)
    for (let n = 0; n < 4; n++) {
      const step = n * 7
      const [a, c] = path[(step + 27) % 28],
        [b, d] = path[step]
      cars.push({
        path,
        step,
        x: (a + b) / 2,
        z: (c + d) / 2,
        yaw: Math.atan2(b - a, c - d),
        speed: 12 + rand() * 5,
        rural: true,
      })
    }
  }
  function flow(path, count, speed) {
    for (let i = 0; i < count; i++) {
      const n = Math.floor((i * path.length) / count),
        step = (n + 1) % path.length
      const [x, z] = path[n],
        [u, v] = path[step]
      cars.push({ x, z, step, path, rural: true, cruise: true, speed, yaw: Math.atan2(u - x, z - v) })
    }
  }
  for (const [x, z] of circles)
    flow(
      Array.from({ length: 48 }, (_, i) => {
        const a = (-i * Math.PI) / 24
        return [x + 27 * Math.cos(a), z + 27 * Math.sin(a)]
      }),
      2,
      8,
    )
  const spine = highway.filter(([, z]) => z > 2220 && z < 4320)
  function lane(points) {
    return points.flatMap(([x, z], i) => {
      const [u, v] = points[i + 1] ?? points[i],
        [a, b] = points[i - 1] ?? points[i]
      const theta = Math.atan2(v - b, u - a)
      // Semicircular turnaround in the paved shoulder at either end.
      return Array.from({ length: i === points.length - 1 ? 10 : 1 }, (_, k) => {
        const angle = theta + Math.PI / 2 - (k * Math.PI) / 10
        return [x + 3 * Math.cos(angle), z + 3 * Math.sin(angle)]
      })
    })
  }
  const route = lane(spine).concat(lane([...spine].reverse()))
  flow(route, 8, 18)
  flow(lane(southernHighway).concat(lane([...southernHighway].reverse())), 14, 19)
  flow(lane(westHighway).concat(lane([...westHighway].reverse())), 6, 15)
  const west = rudnya.filter(([x]) => x < -3100)
  flow(lane(west).concat(lane([...west].reverse())), 22, 20)
  cars.forEach((car, id) => {
    if (id % 19 === 9) {
      car.type = 'truck'
      car.length = 6.5
    }
    car.id = id
    car.v = car.speed
  })
  return cars
}

// A short all-red interval lets cars already crossing clear the junction.
export function green(vertical, time) {
  const cycle = time % 20
  return vertical ? cycle < 8.5 : cycle >= 10 && cycle < 18.5
}

function allowedSpeed(car, dx, dz, time) {
  if (car.cruise) {
    const [x, z] = car.path[car.step],
      [a, b] = car.path[(car.step + 1) % car.path.length]
    const bend = (dx * (a - x) + dz * (b - z)) / Math.hypot(a - x, b - z)
    return bend < 0.96
      ? Math.min(car.speed, Math.sqrt(16 + 12 * Math.hypot(car.x - x, car.z - z)))
      : car.speed
  }
  const vertical = Math.abs(dz) > 0.99
  if (!vertical && Math.abs(dx) < 0.99) return 7.5
  const streets = vertical ? roadsZ : roadsX
  const sign = Math.sign(vertical ? dz : dx)
  const pos = vertical ? car.z : car.x
  let limit = car.speed
  if (!car.rural && !green(vertical, time)) {
    for (const n of streets) {
      const gap = (n - pos) * sign - width(n) / 2 - 7.3
      if (gap >= -0.35 && gap < 23) limit = Math.min(limit, Math.sqrt(Math.max(0, 10 * gap)))
    }
  }
  return limit
}

export function moveTraffic(cars, player, stepTime, time = 0, frame = 0, rivals = null) {
  // Spatial buckets prevent quadratic work as traffic density grows.
  const cells = new Map()
  for (const car of cars) {
    const key = Math.floor(car.x / 24) * 512 + Math.floor(car.z / 24)
    if (!cells.has(key)) cells.set(key, [])
    cells.get(key).push(car)
    car.cell = key
  }
  for (const car of cars) {
    // Nearby cars run at 30 Hz. Integrate accumulated time at 10 Hz beyond
    // the longest drawing distance, even when crossing the threshold.
    car.pending = (car.pending ?? 0) + stepTime
    if (frame % 3 && (Math.abs(player.x - car.x) > 245 || Math.abs(player.z - car.z) > 245)) continue
    const dt = car.pending
    car.pending = 0
    if (car.wait > 0) {
      car.wait -= dt
      car.v = 0
      continue
    }
    const [x, z] = car.path[car.step],
      dx = x - car.x,
      dz = z - car.z
    const dist = Math.hypot(dx, dz)
    if (dist < 1e-6) {
      car.step = (car.step + 1) % car.path.length
      continue
    }
    const ux = dx / dist,
      uz = dz / dist
    let limit = allowedSpeed(car, ux, uz, time)
    const stop = car.path[car.step][2]
    if (stop) limit = Math.min(limit, Math.sqrt(dist * 8) + 0.3)
    function yieldTo(other) {
      if (other === car) return
      const a = other.x - car.x,
        b = other.z - car.z
      const ahead = a * ux + b * uz,
        lateral = Math.abs(a * uz - b * ux)
      if (ahead <= 0 || ahead > 23 || lateral > 2.35) return
      const gap = ahead - 1.2 - ((car.length ?? 4.1) + (other.length ?? 4.1)) / 2
      limit = Math.min(limit, Math.sqrt(Math.max(0, gap * 10)))
    }
    if (Math.abs(lift(player) - lift(car)) < 3) yieldTo(player)
    if (rivals) for (const r of rivals) if (r.finish === null) yieldTo(r)
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const group = cells.get(car.cell + i * 512 + j)
        if (group) for (const other of group) yieldTo(other)
      }
    car.v = limit < 0.2 ? 0 : clamp(limit, car.v - 7 * dt, car.v + 3 * dt)
    const heading = Math.atan2(dx, -dz)
    car.yaw = car.cruise
      ? car.yaw + Math.atan2(Math.sin(heading - car.yaw), Math.cos(heading - car.yaw)) * Math.min(1, dt * 12)
      : heading
    const step = Math.min(dist, car.v * dt)
    car.dirt = Math.min(1, (car.dirt ?? 0) + step * (player.wet > 0.3 ? 0.00022 : 0.00005))
    car.x += ux * step
    car.z += uz * step
    if (step >= dist) {
      car.step = (car.step + 1) % car.path.length
      if (stop) {
        car.wait = 4
        car.v = 0
      }
    }
  }
}
