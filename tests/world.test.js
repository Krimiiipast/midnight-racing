import { test } from 'node:test'
import assert from 'node:assert/strict'
import { outskirts } from '../src/outskirts.js'
import { Obstacles, makeTraffic, resetToRoad, spawn } from '../src/drive.js'
import { roads, circles, quay, elevation, closest } from '../src/roads.js'

test('all rural road centrelines and traffic lanes are clear of scenery', () => {
  const world = new Obstacles(),
    noop = () => {}
  // Instantiate the same collision volumes without a GPU or a DOM canvas.
  global.document = { createElement: () => ({ getContext: () => ({ fillRect: noop, fillText: noop }) }) }
  try {
    outskirts({ world, add: noop, box: noop, pole: noop, detail: noop, lamp: noop, species: [1, 2, 3] })
  } finally {
    delete global.document
  }
  function check(path) {
    path.slice(1).forEach(([b, d], i) => {
      const [a, c] = path[i],
        n = Math.hypot(b - a, d - c)
      for (let j = 0; j <= n; j++) {
        const x = a + ((b - a) * j) / n,
          z = c + ((d - c) * j) / n
        if (circles.some(([u, v]) => Math.hypot(u - x, v - z) < 22)) continue
        for (const o of world.near(x, z)) {
          if (Math.abs(x - o.x) < o.w + 1.25 && Math.abs(z - o.z) < o.d + 1.25)
            assert.fail('Obstruction at ' + [x, z])
        }
      }
    })
  }
  for (const r of roads) check(r.path)
  for (const path of new Set(
    makeTraffic()
      .filter((c) => c.rural)
      .map((c) => c.path),
  ))
    check([...path, path[0]])
})
test('recovery avoids roundabout islands and bridges meet the road surface', () => {
  for (const x of [0, -275, 412]) {
    assert.equal(elevation(x, quay), 1.74)
    assert.equal(elevation(x, quay + 32), 0)
  }
  for (const [x, z] of circles) {
    const p = { ...spawn(), x: x + 14, z }
    resetToRoad(p, [])
    assert.ok(Math.hypot(p.x - x, p.z - z) > 21 && closest(p.x, p.z).dist < 1)
  }
})
