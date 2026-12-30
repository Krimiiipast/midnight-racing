import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Events, courses } from '../src/race.js'
import { spawn, makeTraffic, moveTraffic, drive, Obstacles, resetToRoad } from '../src/drive.js'
import { findCar } from '../src/fleet.js'
import { tuned, readSlot } from '../src/profile.js'
import { rating, grade } from '../src/performance.js'
import { match, raceTraffic, eligibility } from '../src/competition.js'

test('performance tiers unlock events and stronger cars receive stronger opponents', () => {
  const base = findCar('coupe'),
    fast = findCar('phantom')
  assert.ok(rating(tuned(base, { engine: 1 })) > rating(base))
  assert.equal(grade(rating(fast)), 'S+')
  const e = new Events(),
    prestige = courses.find((c) => c.id === 'banks')
  e.profile.wins.push('sprint0')
  assert.match(eligibility(e.profile, prestige, base), /535/)
  assert.equal(eligibility(e.profile, prestige, fast), '')
  const sample = (spec, d) => match(spec, courses[0], 5, d, () => 0.5)
  const score = (grid) => grid.reduce((a, b) => a + b.score, 0)
  assert.ok(score(sample(fast, 1)) > score(sample(base, 1)))
  const skills = [0, 1, 2].map((d) => sample(base, d)[0].skill)
  assert.ok(skills[0] < skills[1] && skills[1] < skills[2])
})
test('fixed starting positions with clear lanes, preserved on retry even after switching presets', () => {
  const e = new Events(),
    p = spawn(),
    course = courses[0]
  Object.assign(p, { x: course.x, z: course.z })
  e.quality = 2
  e.advance(p, 0.01)
  assert.ok(e.start(p))
  assert.equal(e.position(p), 6)
  const cars = [p, ...e.rivals]
  for (const a of cars) for (const b of cars) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 4.8)
  const before = structuredClone(e.rivals)
  e.advance(p, 3.01)
  e.quality = e.difficulty = 0
  assert.ok(e.retry(p))
  assert.deepEqual(e.rivals, before)
  const traffic = makeTraffic()
  const dense = raceTraffic(traffic, course, before)
  assert.ok(dense.length > traffic.length * 0.8)
  assert.ok(dense.every((t) => Math.hypot(t.x - course.x, t.z - course.z) > 55))
  assert.equal(
    raceTraffic(
      traffic,
      courses.find((c) => c.id === 'autodrome'),
      before,
    ).length,
    0,
  )
})
test('a hard side impact rolls the car, settles and permits recovery without repairs', () => {
  const p = { ...spawn(), side: 53 }
  const wall = new Obstacles()
  wall.add(5, 92, 0.2, 50)
  let peak = 0
  for (let i = 0; i < 240; i++) {
    drive(p, { up: false, down: false, left: false, right: false }, 1 / 120, wall)
    peak = Math.max(peak, p.lift)
    assert.ok(p.x < 4)
  }
  assert.ok(peak > 0.25 && peak < 1)
  assert.equal(p.upsideDown, true)
  assert.equal(p.lift, 0)
  resetToRoad(p, [])
  assert.equal(p.flip, 0)
  assert.equal(p.upsideDown, false)
  assert.ok(p.sideDamage > 0)
})

test('0.5 saves load without a write, including installed parts and optional model ownership', () => {
  const old = {
    version: 5,
    name: 'Ася',
    stats: { wins: 3, meters: 12345 },
    rep: 1230,
    cash: 14700,
    selected: 'coupe',
    owned: ['coupe', 'nsx'],
    builds: { coupe: { engine: 1 } },
    purchases: ['coupe/engine/1'],
    damage: { coupe: 0.61 },
    panels: { coupe: [0.4, 0.21, 0] },
    dirt: { coupe: 0.58 },
    fuel: { coupe: 0.42 },
    wins: ['sprint0', 'sprint1', 'sprint2'],
    done: ['sprint0', 'sprint1', 'sprint2'],
  }
  const loaded = readSlot(3, { getItem: (key) => (key === 'mr-carbon-slot-3' ? JSON.stringify(old) : null) })
  assert.equal(loaded.name, old.name)
  assert.equal(loaded.stats.meters, 12345)
  assert.equal(loaded.cash, old.cash)
  assert.ok(loaded.owned.includes('nsx'))
  assert.equal(loaded.builds.coupe.engine, 1)
  assert.deepEqual(loaded.panels.coupe, old.panels.coupe)
  assert.deepEqual(loaded.wins, old.wins)
  assert.equal(loaded.fuel.coupe, 0.42)
})

test('all eleven rivals finish the avenue in moving traffic with the player stopped', () => {
  const e = new Events(() => 0.42),
    p = spawn(),
    c = courses[0]
  Object.assign(p, { x: c.x, z: c.z })
  e.quality = 2
  e.advance(p, 0.01)
  assert.ok(e.start(p))
  const cars = raceTraffic(makeTraffic(), c, e.rivals)
  for (let frame = 0; frame < 3600 && e.rivals.some((r) => r.finish === null); frame++) {
    if (e.phase === 'running') moveTraffic(cars, p, 1 / 30, frame / 30, frame, e.rivals)
    e.advance(p, 1 / 30, cars)
  }
  assert.ok(e.rivals.every((r) => r.finish > 0))
})
