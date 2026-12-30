import { test } from 'node:test'
import assert from 'node:assert/strict'
import { profile, buildFor, storeSlot, award, earned } from '../src/profile.js'
import { fleet } from '../src/fleet.js'
test('career persists unique victories, missions, achievements and equipped parts per car', () => {
  const p = profile()
  assert.equal(fleet.filter((c) => earned(p, c.unlock)).length, 3)
  p.selected = 'coupe'
  p.builds.coupe = { wing: 1, body: 3, nitro: 2 }
  assert.equal(buildFor(p, 'coupe').wing, 0)
  for (const id of ['one', 'one', 'two']) award(p, id, 'wins')
  assert.equal(buildFor(p, 'coupe').wing, 1)
  assert.equal(buildFor(p, 'coupe').nitro, 0)
  award(p, 'express', 'done')
  award(p, 'three', 'wins')
  let stored
  storeSlot(1, p, { getItem: () => null, setItem: (k, v) => (stored = v) })
  const q = profile(JSON.parse(stored))
  assert.deepEqual(p, q)
  assert.ok(q.achievements.includes('courier') && earned(q, 'series'))
  assert.equal(buildFor(q, 'coupe').nitro, 2)
  assert.equal(buildFor(q, 'sedan').body, 0)
})
