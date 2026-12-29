import { fleet, thrust } from './fleet.js'
export const roadsX = [-565, -437, -275, -154, 0, 124, 290, 412, 565]
export const roadsZ = [-565, -415, -303, -132, 0, 163, 267, 425, 565]
export const width = (n) => (!n || Math.abs(n) === 565 || n === -275 || n === 267 ? 21 : 12)
export const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x))
export const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt))
export const spawn = (spec=fleet[0]) => ({spec,damage:0,front:0,rear:0,sideDamage:0,accel:0,kmh:0, x: 2.65, z: 92, v: 0, side: 0, yaw: 0, steer: 0, brake: false, impact: 0 })
export const district = (x, z) =>
  z < -303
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
    for (let i = Math.floor((x - w / 2 - 10) / 32); i <= Math.floor((x + w / 2 + 10) / 32); i++) {
      for (let j = Math.floor((z - d / 2 - 10) / 32); j <= Math.floor((z + d / 2 + 10) / 32); j++) {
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

function resolve(p, nx, nz, depth) {
  p.x += nx * depth
  p.z += nz * depth
  const s = Math.sin(p.yaw),
    c = Math.cos(p.yaw)
  const forward = nx * s - nz * c,
    lateral = nx * c + nz * s
  const hit = forward * p.v + lateral * p.side
  if (hit < 0) {
    if(-hit>p.impact){
      p.impact=-hit
      p.contact=Math.abs(forward)<.55?'sideDamage':forward<0?'front':'rear'
    }
    p.v -= 1.12 * hit * forward
    p.side -= 1.12 * hit * lateral
  }
}

// Three overlapping discs approximate the coupe, including its bumpers.
function collide(p, world, traffic) {
  const nearby = world.near(p.x, p.z)
  const s = Math.sin(p.yaw),
    c = Math.cos(p.yaw)
  const extent=p.spec.length/2-.94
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
      if (Math.abs(p.x - car.x) > 6 || Math.abs(p.z - car.z) > 6) continue
      for (const end of [-1.1, 0, 1.1]) {
        const x = p.x + s * offset - car.x - end * Math.sin(car.yaw)
        const z = p.z - c * offset - car.z + end * Math.cos(car.yaw)
        const d = Math.hypot(x, z)
        if (d > 0 && d < 1.92) resolve(p, x / d, z / d, 1.92 - d)
      }
    }
  }
}

export function drive(p, input, dt, world, traffic = []) {
  const spec=p.spec
  const gas = Number(input.up) - Number(input.down)
  const speed = Math.abs(p.v)
  const turn = Number(input.right) - Number(input.left)
  p.steer = damp(p.steer, turn, turn ? 6.6 : 10, dt)
  p.brake = !!input.hand || gas * p.v < 0
  p.impact = 0
  const rolling = 1.12 + .00075*speed*speed
  const effort = input.hand ? -Math.sign(p.v)*13 :
    p.brake ? gas*spec.braking :
    gas>0 ? thrust(spec,speed)*(1-.24*p.damage) :
    gas<0 ? -4.8 : -Math.sign(p.v)*rolling
  p.accel=damp(p.accel,effort,p.brake?18:9,dt)
  if(p.brake||!gas){
    p.v=Math.sign(p.v)*Math.max(0,speed-Math.abs(p.accel)*dt)
    if(!p.v)p.accel=0
  }else{
    p.v=clamp(p.v+p.accel*dt,-13,spec.top/3.6)
  }
  const angle = p.steer*Math.tanh(p.v/6)*spec.turn/(1+speed*.026)*dt*(input.hand?1.7:1)
  p.yaw += angle
  // Rotate momentum into the new body frame before applying tyre grip.
  const forward=p.v*Math.cos(angle)+p.side*Math.sin(angle)
  p.side=damp(p.side*Math.cos(angle)-p.v*Math.sin(angle),0,input.hand?1.55:spec.grip,dt)
  p.v=forward
  const x=p.x,z=p.z
  p.x += (Math.sin(p.yaw) * p.v + Math.cos(p.yaw) * p.side) * dt
  p.z += (-Math.cos(p.yaw) * p.v + Math.sin(p.yaw) * p.side) * dt
  collide(p, world, traffic)
  if(p.impact>2.5){
    const severity=clamp((p.impact-2.5)**1.4*spec.mass/235000,0,1)
    p.damage=Math.min(1,p.damage+severity)
    p[p.contact]=Math.min(1,p[p.contact]+severity)
    p.accel=0
  }
  // Sample resolved displacement, including lateral slide. Recovery never contributes.
  const measured=3.6*Math.hypot(p.x-x,p.z-z)/dt
  p.kmh=damp(p.kmh,measured,15,dt)
  if(measured<.1&&p.kmh<.5)p.kmh=0
}

export function repair(p){
  p.damage=p.front=p.rear=p.sideDamage=0
}

export function resetToRoad(p, traffic) {
  const nearest = (list, n) => list.reduce((a, b) => (Math.abs(a - n) < Math.abs(b - n) ? a : b))
  const x = nearest(roadsX, p.x),
    z = nearest(roadsZ, p.z)
  const vertical = Math.abs(p.x - x) < Math.abs(p.z - z)
  const dir = (vertical ? Math.cos(p.yaw) : Math.sin(p.yaw)) >= 0 ? 1 : -1
  const spot = spawn(p.spec)
  for(const key of ['damage','front','rear','sideDamage'])spot[key]=p[key]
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
  return cars
}

export function moveTraffic(cars, player, dt) {
  for (const car of cars) {
    const [x, z] = car.path[car.step],
      dx = x - car.x,
      dz = z - car.z
    const dist = Math.hypot(dx, dz)
    const blocked = (other) => {
      const a = other.x - car.x,
        b = other.z - car.z
      const ahead = (a * dx + b * dz) / dist
      return ahead > 0 && ahead < 6 && Math.abs(a * dz - b * dx) < 2.2 * dist
    }
    if (blocked(player) || cars.some(blocked)) continue
    car.yaw = Math.atan2(dx, -dz)
    const step = Math.min(dist, car.speed * dt)
    car.x += (dx * step) / dist
    car.z += (dz * step) / dist
    if (dist <= step) car.step = (car.step + 1) % car.path.length
  }
}
