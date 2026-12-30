import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Events, courses } from '../src/race.js'
import { spawn, roadsX, roadsZ, width, drive, Obstacles } from '../src/drive.js'
import { award } from '../src/profile.js'
import { closest, secrets } from '../src/roads.js'
function arrive(e, p, c) {
  p.x = c.x
  p.z = c.z
  e.advance(p, 0.01)
}
test('invitations rotate districts and never move the player remotely', () => {
  const e = new Events(() => 0),
    p = spawn()
  e.advance(p, 25)
  const first = e.bonus
  assert.ok(first)
  assert.equal(e.start(p), false)
  assert.deepEqual(p, spawn())
  e.advance(p, 101)
  assert.equal(e.bonus, null)
  e.advance(p, 50)
  assert.notEqual(first, e.bonus)
  arrive(e, p, courses[4])
  assert.equal(e.start(p), false)
})
test('first sprint can be completed using throttle after the countdown', () => {
  const p = spawn(),
    e = new Events(() => 0),
    world = new Obstacles()
  arrive(e, p, courses[0])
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
    if (!course.race) continue
    award(e.profile, 'win', 'wins')
    arrive(e, p, course)
    e.start(p)
    const finish = course.points.at(-1)
    p.x = finish.x
    p.z = finish.z
    for (let n = 0; n < 5500; n++) {
      e.advance(p, 1 / 60)
      for (const r of e.rivals)
        assert.ok(
          (r.x > 575 && closest(r.x, r.z).dist < 8) ||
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
test('missions require checkpoints, a time limit and drift points where applicable', () => {
  for (const course of courses.filter((c) => c.limit && !c.unlock)) {
    for (const fail of [true, false]) {
      const e = new Events(),
        p = spawn()
      arrive(e, p, course)
      assert.equal(e.start(p), true)
      e.advance(p, 3.01)
      if (fail && course.id !== 'slide') e.advance(p, course.limit)
      if (!fail) {
        p.side = 7
        p.v = 14
        e.advance(p, 2)
      }
      for (const pt of course.points.slice(1)) arrive(e, p, pt)
      assert.equal(e.phase, 'results')
      assert.equal(e.profile.done.includes(course.id), !fail)
    }
  }
})
test('visiting distinct secrets grants the exploration achievement', () => {
  const e = new Events(),
    p = spawn()
  for (const loc of [secrets[1], secrets[1], secrets[0]]) arrive(e, p, loc)
  assert.equal(e.profile.found.length, 2)
  assert.ok(e.profile.achievements.includes('explore'))
})
