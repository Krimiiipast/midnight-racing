import { test } from 'node:test'
import assert from 'node:assert/strict'
import { profile, buildFor, parse, install, quote } from '../src/profile.js'
import { design, layer } from '../src/design.js'

test('paint, parts and vinyls are charged atomically and round-trip for just the edited vehicle', () => {
  const p = profile({ cash: 10000 }),
    build = { ...buildFor(p, 'coupe'), hood: 1, tint: 2 }
  const a = design({
    finish: 4,
    colors: { roof: '#142b37' },
    layers: [layer(), layer({ side: 3, number: 84 })],
  })
  const price = quote(p, 'coupe', build, false, a)
  assert.equal(price, 420 + 270 + 490 + 120 + 180)
  assert.equal(install({ ...p, cash: 0 }, 'coupe', build, false, a), false)
  assert.deepEqual(p.designs, {})
  assert.ok(install(p, 'coupe', build, false, a))
  const loaded = parse(JSON.stringify(p))
  assert.equal(loaded.cash, 10000 - price)
  assert.deepEqual(loaded.designs.coupe, a)
  assert.equal(loaded.designs.sedan, undefined)
  assert.deepEqual(buildFor(loaded, 'coupe'), build)
  assert.equal(quote(loaded, 'coupe', build, false, a), 0)
})
test('imported styles cannot supply arbitrary paths, shader input or unbounded layers', () => {
  const a = design({ colors: { body: 'url(...)' }, layers: Array(90).fill({ angle: 1000, side: -3 }) })
  assert.equal(a.layers.length, 8)
  assert.equal(a.layers[0].angle, 180)
  assert.equal(a.layers[0].side, 0)
  assert.deepEqual(a.colors, {})
})
import { signalsFor } from '../src/lighting.js'
import { spawn, drive, Obstacles } from '../src/drive.js'
import { extras, trims } from '../src/fleet.js'
test('reference trims match optional models and known speed limits', () => {
  for (const c of extras) {
    assert.ok(trims[c.id])
    if (trims[c.id][6]) assert.equal(trims[c.id][6], c.top)
  }
})
test('lamps respect auto visibility, braking hold, indicators, reversing and hazard priority', () => {
  const c = { yaw: 0, v: 12 }
  assert.equal(signalsFor(c, false, 1).on, false)
  c.v = 10
  c.yaw = 0.24
  assert.deepEqual(signalsFor(c, true, 1.05), { on: true, braking: true, blink: 1, reverse: false })
  c.hazards = true
  c.v = -1
  assert.equal(signalsFor(c, true, 1.1, true).blink, 2)
  assert.equal(signalsFor(c, true, 1.35, true).reverse, true)
  assert.equal(signalsFor(c, true, 1.35, true).blink, 0)
})
test('rear-end collision damages both cars on the correct panels', () => {
  const p = spawn(),
    world = new Obstacles()
  p.v = 28
  p.yaw = 0
  const c = { x: p.x, z: p.z - 4, yaw: 0, v: 2 }
  for (let i = 0; i < 5; i++)
    drive(p, { left: false, right: false, up: false, down: false, hand: false }, 1 / 120, world, [c])
  assert.ok(p.front > 0 && c.rear > 0 && c.damage > 0)
})
test('pre-0.7 landmarks keep their rewards and district progress after renaming', () => {
  const old = profile({ tokens: ['Днепр'], found: ['Причал'], visited: ['Заднепровье', 'Ленинский'] })
  assert.deepEqual(old.found, ['Смотровая площадка'])
  assert.deepEqual(old.tokens, ['Сквер'])
  assert.deepEqual(old.visited, ['Заднепровский район', 'Ленинский район'])
})
