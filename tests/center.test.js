import { courses, entrants } from '../src/race.js'
import { gridSlot } from '../src/competition.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Scene, Texture } from 'three'
import { quay, arch, diagonals, elevation } from '../src/roads.js'
import { roadsX } from '../src/drive.js'
import { directions } from '../src/navigation.js'

test('both embankments are guarded and bridges and new shortcuts are passable', async () => {
  const context = new Proxy(
    {
      createImageData: () => ({ data: [] }),
      createLinearGradient: () => ({ addColorStop() {} }),
      createRadialGradient: () => ({ addColorStop() {} }),
    },
    { get: (target, k) => target[k] ?? (() => {}) },
  )
  global.document = { createElement: () => ({ getContext: () => context }) }
  try {
    const { buildCity } = await import('../src/city.js')
    const { world } = buildCity(new Scene(), new Texture(), null)
    const clear = (x, z) =>
      !world.near(x, z).some((b) => Math.abs(x - b.x) < b.w + 1.15 && Math.abs(z - b.z) < b.d + 1.15)
    for (const c of courses) {
      const size = entrants(c, 2) + 1
      const slots = []
      for (let j = 0; j < size; j++) {
        const pos = gridSlot(c, size, j)
        for (const offset of [-1.4, 0, 1.4])
          assert.ok(
            clear(pos.x + Math.sin(pos.yaw) * offset, pos.z - Math.cos(pos.yaw) * offset),
            c.id + ' ' + j + ' ' + JSON.stringify(pos),
          )
        for (const other of slots) assert.ok(Math.hypot(pos.x - other.x, pos.z - other.z) > 4.8, c.id)
        slots.push(pos)
      }
    }
    assert.ok(!clear(50, quay))
    assert.ok(arch(quay) > 1)
    for (const x of roadsX)
      for (let z = -415; z <= -303; z++) {
        assert.ok(clear(x, z), [x, z].join())
        assert.ok(Math.abs(elevation(x, z) - elevation(x, z + 1)) < 0.1)
      }
    for (const [[a, c], [b, d]] of diagonals) {
      const route = directions({ x: a, z: c }, { x: b, z: d })
      assert.ok(route)
      for (let i = 0; i < 200; i++) {
        const x = a + ((b - a) * i) / 200,
          z = c + ((d - c) * i) / 200
        assert.ok(clear(x, z), [x, z].join())
      }
    }
  } finally {
    delete global.document
  }
})
