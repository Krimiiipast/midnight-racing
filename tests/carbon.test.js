import test from 'node:test'
import assert from 'node:assert/strict'
import { drive, spawn } from '../src/drive.js'
import { surfaces, surfaceAt } from '../src/roads.js'

test('wet asphalt and mud change grip, resistance and dirt accumulation', () => {
  const run = (x, z, wet) => {
    const p = { ...spawn(), x, z, wet }
    for (let i = 0; i < 240; i++)
      drive(p, { up: true, down: false, left: false, right: false }, 1 / 120, {
        height: () => 0,
        near: () => [],
      })
    return p
  }
  const clean = run(0, 0, 0),
    wet = run(0, 0, 1),
    mud = run(1430, 3800, 1)
  assert.equal(Object.keys(surfaces).length, 8)
  assert.equal(surfaceAt(0, 0, 1), 'wet')
  assert.equal(mud.surface, 'mud')
  assert.ok(clean.v > wet.v && wet.v > mud.v)
  assert.ok(mud.dirt > wet.dirt && wet.dirt > clean.dirt)
})

import { municipal } from '../src/transit.js'
import { moveTraffic } from '../src/drive.js'
test('transit vehicles move, brake at a marked stop, dwell and depart', () => {
  for (const t of municipal()) {
    const [x, z] = t.path[t.step]
    let stopped = false
    for (let i = 0; i < 1800; i++) {
      moveTraffic([t], { x: 999, z: 999 }, 1 / 30, i / 30)
      if (Math.hypot(x - t.x, z - t.z) < 0.01 && t.wait > 2 && t.v === 0) stopped = true
    }
    assert.ok(stopped && Math.hypot(x - t.x, z - t.z) > 10, t.type)
  }
})
import { conditions } from '../src/weather.js'
test('auto weather passes through seven phases and dawn to night', () => {
  const steps = Array.from({ length: 7 }, (_, i) => conditions(48 * i, 'cycle', 'auto'))
  assert.equal(new Set(steps.map((v) => v.cloud)).size >= 6, true)
  assert.equal(steps[2].wet, 1)
  assert.equal(steps[5].day, 1)
  assert.equal(conditions(480, 'cycle', 'auto').day, 0)
})
import { series, profile, parse, install, buildFor, pay } from '../src/profile.js'
import { courses } from '../src/race.js'
import { services } from '../src/roads.js'
import { Events } from '../src/race.js'
test('each Carbon cup start is permanent and the series bonus is awarded only once', () => {
  const [name, ids, bonus] = series.find(([title]) => title.includes('CARBON'))
  const p = profile({ wins: ids })
  for (const id of ids) assert.ok(courses.some((c) => c.id === id && c.race))
  const paid = pay(p, null, 1, 1)
  assert.deepEqual(paid.bonuses, [name])
  assert.ok(paid.cash >= bonus)
  assert.equal(pay(p, null, 1, 1).cash, 0)
})
test('all mapped services are interactive and repair persists without removing dirt or fuel', () => {
  const p = profile({
    damage: { coupe: 0.5 },
    panels: { coupe: [0.3, 0.1, 0.1] },
    dirt: { coupe: 0.55 },
    fuel: { coupe: 0.3 },
  })
  for (const s of services) {
    const events = new Events()
    events.advance({ ...spawn(), x: s.x, z: s.z }, 1 / 60)
    assert.equal(events.shop, s)
  }
  assert.ok(install(p, 'coupe', buildFor(p, 'coupe'), true))
  const restored = parse(JSON.stringify(p))
  assert.equal(restored.damage.coupe, 0)
  assert.deepEqual(restored.panels.coupe, [0, 0, 0])
  assert.equal(restored.dirt.coupe, 0.55)
  assert.equal(restored.fuel.coupe, 0.3)
})
