import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Events, courses } from '../src/race.js'
import { spawn, roadsX, roadsZ, width, drive, Obstacles } from '../src/drive.js'
test('invitations expire without moving the driver and rotate districts', () => {
  const e = new Events(() => 0),
    p = spawn()
  e.advance(p, 10)
  assert.equal(e.phase, 'free')
  e.advance(p, 2)
  assert.equal(e.phase, 'offer')
  const first = e.course
  e.advance(p, 33)
  assert.equal(e.phase, 'free')
  e.advance(p, 50)
  assert.notEqual(e.course, first)
  assert.deepEqual(p, spawn())
})
test('first sprint can be completed using throttle after the countdown', () => {
  const p = spawn(),
    e = new Events(() => 0),
    world = new Obstacles()
  e.advance(p, 12)
  e.start(p)
  for (let i = 0; i < 120 * 40 && e.phase !== 'results'; i++) {
    if (e.phase === 'running') drive(p, { up: true, down: false, left: false, right: false }, 1 / 120, world)
    e.advance(p, 1 / 120)
  }
  assert.equal(e.phase, 'results')
  assert.equal(e.rank, 1)
  assert.ok(e.time > 10 && e.time < 20)
})
test('rivals finish every route on streets and player must visit gates in order', () => {
  for (const [i, course] of courses.entries()) {
    const e = new Events(() => i / courses.length),
      p = spawn()
    e.advance(p, 12)
    e.start(p)
    const finish = course.points.at(-1)
    p.x = finish.x
    p.z = finish.z
    for (let n = 0; n < 5500; n++) {
      e.advance(p, 1 / 60)
      for (const r of e.rivals)
        assert.ok(
          roadsX.some((x) => Math.abs(x - r.x) < width(x) / 2) ||
            roadsZ.some((z) => Math.abs(z - r.z) < width(z) / 2),
        )
    }
    assert.equal(e.next, 1)
    assert.ok(e.rivals.every((r) => r.finish > 0))
    for (const point of course.points.slice(1)) {
      p.x = point.x
      p.z = point.z
      e.advance(p, 0.01)
    }
    assert.equal(e.rank, 3)
    assert.equal(e.phase, 'results')
    e.clear()
    assert.equal(e.phase, 'free')
  }
})
