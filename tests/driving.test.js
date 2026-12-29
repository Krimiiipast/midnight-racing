import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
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
  step(p, 2, { up: true })
  const speed = p.v
  assert.ok(speed > 18 && p.z < 75)
  step(p, 0.25, {})
  assert.ok(p.v < speed && p.v > 16)
  step(p, 0.5, { down: true })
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
    moveTraffic(cars, p, 1 / 60)
    if (i % 20 === 0)
      for (const car of cars) {
        assert.ok(
          roadsX.some((n) => Math.abs(n - car.x) < width(n) / 2) ||
            roadsZ.some((n) => Math.abs(n - car.z) < width(n) / 2),
        )
      }
  }
  assert.ok(Math.hypot(t.x - x, t.z - z) > 10)
})
