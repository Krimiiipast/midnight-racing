import { test } from 'node:test'
import assert from 'node:assert/strict'
import { profile, load, save, quote, install, buyCar, award, pay, tuned, buildFor } from '../src/profile.js'
import { fleet } from '../src/fleet.js'
test('no overdraft or free locked upgrades, re-equipping purchases is free', () => {
  const p = profile()
  assert.equal(install(p, 'coupe', { engine: 1 }), false)
  assert.equal(buyCar(p, 'sport'), false)
  award(p, 'sprint0', 'wins')
  assert.equal(buyCar(p, 'sport'), false)
  const before = p.cash
  assert.equal(install(p, 'coupe', { engine: 1, nitro: 1 }), false)
  assert.equal(p.cash, before)
  assert.ok(install(p, 'coupe', { engine: 1 }))
  assert.equal(quote(p, 'coupe', { engine: 1 }), 0)
  assert.ok(tuned(fleet[0], buildFor(p, 'coupe')).power > fleet[0].power)
  p.cash = 5000
  assert.ok(buyCar(p, 'sport'))
  assert.ok(buyCar(p, 'sport'))
  assert.equal(p.cash, 1300)
})
test('series and achievement bonuses are issued only once', () => {
  const p = profile()
  for (let n = 0; n < 3; n++) award(p, 'sprint' + n, 'wins')
  const race = { total: 687, race: true }
  assert.ok(pay(p, race, 1, 1).cash > 5500)
  const second = pay(p, race, 1, 1)
  assert.equal(second.cash, 1150 + 300 * second.keys.length)
  assert.equal(second.bonuses.length, 0)
  assert.equal(pay(p, race, 1, 4).cash, 0)
})
test('v3 migration preserves cars, parts and wins, damaged v4 recovers from backup', () => {
  const db = new Map([
    [
      'mr-career-v3',
      JSON.stringify({
        wins: ['sprint0'],
        done: ['sprint0'],
        selected: 'sport',
        builds: { sport: { wing: 1 } },
      }),
    ],
  ])
  const storage = { getItem: (k) => db.get(k) ?? null, setItem: (k, v) => db.set(k, v) }
  const p = load(storage)
  assert.ok(p.owned.includes('sport'))
  assert.equal(quote(p, 'sport', { wing: 1 }), 0)
  save(p, storage)
  save(p, storage)
  db.set('mr-career-v4', 'oops')
  assert.deepEqual(load(storage), p)
})
test('unsupported saves are preserved and imported parts require ownership', () => {
  const db = new Map()
  const storage = { getItem: (k) => db.get(k) ?? null, setItem: (k, v) => db.set(k, v) }
  const p = profile({ wins: ['sprint0'], builds: { coupe: { engine: 1 } } })
  db.set('mr-career-v4', JSON.stringify({ ...p, version: 5 }))
  assert.equal(save(p, storage), false)
  assert.equal(JSON.parse(db.get('mr-career-v4')).version, 5)
  db.set('mr-career-v4', JSON.stringify(p))
  assert.equal(buildFor(load(storage), 'coupe').engine, 0)
})
