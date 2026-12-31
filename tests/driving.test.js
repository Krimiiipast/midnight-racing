import { fleet, sprint } from '../src/fleet.js'
import { chase, boom } from '../src/camera.js'
import { PerspectiveCamera } from 'three'

import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  repair,
  spawn,
  drive,
  makeTraffic,
  moveTraffic,
  Obstacles,
  resetToRoad,
  roadsX,
  roadsZ,
  width,
} from '../src/drive.js'

const empty = new Obstacles()
function step(p, seconds, input, world = empty, cars = []) {
  const keys = { up: false, down: false, left: false, right: false, hand: false, ...input }
  for (let i = 0; i < seconds * 120; i++) drive(p, keys, 1 / 120, world, cars)
}

test('accelerates, coasts and brakes into reverse', () => {
  const p = spawn()
  step(p, 3.25, { up: true })
  const speed = p.v
  assert.ok(speed > 18 && p.z < 75)
  step(p, 0.25, {})
  assert.ok(p.v < speed && p.v > 16)
  step(p, 0.9, { down: true })
  assert.ok(p.v > 0 && p.v < 11 && p.brake)
  step(p, 1, { down: true })
  assert.ok(p.v < 0)
  const z = p.z
  step(p, 3, { down: true })
  assert.ok(p.z > z && p.v >= -13)
})

test('turning is mirrored and reverses with direction', () => {
  for (const sign of [-1, 1]) {
    const p = spawn()
    p.v = 12
    step(p, 0.6, { left: sign < 0, right: sign > 0 })
    assert.ok(sign * p.yaw > 0.5 && (p.x - 2.65) * sign > 1)
    p.v = -7
    const yaw = p.yaw
    step(p, 0.3, { left: sign < 0, right: sign > 0 })
    assert.ok((p.yaw - yaw) * sign < 0)
  }
})

test('handbrake slides and comes to rest', () => {
  const p = { ...spawn(), v: 22 }
  const other = { ...p }
  step(p, 0.45, { hand: true, right: true })
  step(other, 0.45, { right: true })
  assert.ok(Math.abs(p.side) > Math.abs(other.side) * 2)
  step(p, 2, { hand: true })
  assert.equal(p.v, 0)
  assert.ok(Math.abs(p.side) < 1)
})

test('thin barriers stop the bumper at top speed from either side', () => {
  const world = new Obstacles()
  world.add(0, 32, 15, 0.1, true)
  for (const dir of [-1, 1]) {
    const p = { ...spawn(), z: 32 + dir * 6, v: 54, yaw: dir > 0 ? 0 : Math.PI }
    step(p, 1, { up: true }, world)
    assert.ok((p.z - 32) * dir > 2.25 && Math.abs(p.v) < 5)
  }
})

test('player cannot drive through a stationary traffic car', () => {
  const p = spawn()
  step(p, 2, { up: true }, empty, [{ x: p.x, z: 80, yaw: 0 }])
  assert.ok(p.z >= 84 && p.v < 1)
})

test('recovery chooses a clear lane and stops the player', () => {
  const p = { ...spawn(), v: 41, x: 100, z: 35 }
  const cars = [{ x: 126.7, z: 35 }]
  resetToRoad(p, cars)
  assert.equal(p.x, 126.7)
  assert.ok(Math.abs(p.z - 35) > 7)
  assert.equal(p.v, 0)
})

test('traffic follows the street grid and yields to the player', () => {
  const cars = makeTraffic()
  const t = cars[0],
    x = t.x,
    z = t.z
  moveTraffic(cars, { x: x + 4, z }, 1 / 60)
  assert.equal(t.x, x)
  const p = { x: 999, z: 999 }
  for (let i = 0; i < 6000; i++) {
    moveTraffic(cars, p, 1 / 60, i / 60)
    if (i % 20 === 0)
      for (const car of cars) {
        assert.ok(
          car.rural ||
            roadsX.some((n) => Math.abs(n - car.x) < width(n) / 2) ||
            roadsZ.some((n) => Math.abs(n - car.z) < width(n) / 2),
        )
      }
  }
  assert.ok(Math.hypot(t.x - x, t.z - z) > 10)
})

test('factory cars reach distinct 0-100 times and respect individual top speeds', () => {
  const results = new Set()
  for (const spec of fleet) {
    const p = spawn(spec)
    let t = 0
    while (p.v < 100 / 3.6 && t < 18) {
      step(p, 1 / 120, { up: true })
      t += 1 / 120
    }
    assert.ok(Math.abs(t - Number(sprint(spec))) < 0.2 && t < 12)
    results.add(t)
    step(p, 95, { up: true })
    assert.ok(Math.abs(p.kmh - spec.top) < 1)
  }
  assert.equal(results.size, fleet.length)
})
test('speedometer measures both axes in metres per second, including drifting', () => {
  const p = { ...spawn(), v: 18, side: 7 }
  const dt = 1 / 120
  step(p, dt, { hand: true })
  const distance = Math.hypot(p.x - 2.65, p.z - 92)
  assert.ok(Math.abs(p.kmh - ((distance * 3.6) / dt) * (1 - Math.exp(-15 * dt))) < 0.001)
})
test('damage depends on collision energy, persists through recovery and can be repaired', () => {
  const world = new Obstacles()
  world.add(0, 89, 20, 1, true)
  const impacts = [6, 25].map((v) => {
    const p = { ...spawn(), v }
    step(p, 0.2, {}, world)
    const damage = p.damage
    assert.ok(p.front === damage && damage > 0)
    resetToRoad(p, [])
    assert.equal(p.damage, damage)
    repair(p)
    assert.equal(p.damage + p.front, 0)
    return damage
  })
  assert.ok(impacts[1] > impacts[0] * 2)
})
test('camera stops before walls and clears parallel obstacles', () => {
  const boxes = [{ x: 2, z: 5, w: 2, d: 0.1, building: true }]
  assert.ok(Math.abs(boom(0, 0, 0, 1, 7, boxes) - 4.58) < 0.001)
  assert.equal(boom(-1, 0, 0, 1, 7, boxes), 7)
  assert.ok(boom(0, 0, 0.4, 0.92, 7, boxes) < 5)
})

test('traffic stops at a red light, clears on green and follows an obstacle at a safe gap', () => {
  const car = { x: 2.7, z: 35, v: 12, speed: 12, path: [[2.7, -120]], step: 0 }
  const p = { x: 80, z: 10 }
  for (let i = 0; i < 180; i++) moveTraffic([car], p, 1 / 30, 12)
  assert.ok(car.z > 16 && car.z < 19 && car.v === 0)
  for (let i = 0; i < 90; i++) moveTraffic([car], p, 1 / 30, 1)
  assert.ok(car.z < 10 && car.v > 6)
  for (let i = 0; i < 120; i++) moveTraffic([car], { x: 2.7, z: -10 }, 1 / 30, 2)
  assert.ok(car.z > -5 && car.v === 0)
})

test('traffic density and collision avoidance hold over multiple light cycles', () => {
  const cars = makeTraffic()
  assert.equal(cars.length, 184)
  assert.equal(cars.filter((c) => c.x < -1500).length, 28)
  for (let n = 0; n < 3600; n++) {
    moveTraffic(cars, { x: 2.65, z: 92 }, 1 / 30, n / 30)
    if (n % 12 === 0) {
      for (const a of cars)
        for (const b of cars) {
          if (a.id >= b.id) continue
          assert.ok((a.x - b.x) ** 2 + (a.z - b.z) ** 2 > 4)
        }
    }
  }
  assert.ok(cars.filter((c) => c.v > 1).length > cars.length / 2)
})

test('chase view retains its orbit after release, zooms and resets explicitly', () => {
  const p = spawn(),
    c = new PerspectiveCamera(),
    view = chase()
  view.drag(350, 0)
  for (let i = 0; i < 60; i++) view.update(c, p, empty, 1 / 60)
  assert.ok(c.position.z < p.z - 5)
  for (let i = 0; i < 250; i++) view.update(c, p, empty, 1 / 60)
  assert.ok(c.position.z < p.z - 5)
  view.zoom(540)
  for (let i = 0; i < 70; i++) view.update(c, p, empty, 1 / 60)
  assert.ok(c.position.z < p.z - 9)
  view.reset(0)
  for (let i = 0; i < 70; i++) view.update(c, p, empty, 1 / 60)
  assert.ok(c.position.z > p.z + 6)
})

test('nitro needs a kit and throttle, runs out and recharges after cooldown', () => {
  const p = spawn(),
    q = spawn()
  p.nitro = 1
  for (const car of [p, q]) step(car, 2, { up: true, boost: true })
  assert.ok(p.v > q.v + 9 && Math.abs(p.tank - 0.5) < 0.01 && !q.boost)
  step(p, 3, { up: true, boost: true })
  assert.ok(!p.boost && p.tank === 0)
  step(p, 1, {})
  assert.equal(p.tank, 0)
  step(p, 20, {})
  assert.equal(p.tank, 1)
})
