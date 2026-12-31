import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { extras } from '../src/fleet.js'
import { wear } from '../src/wear.js'
import { bodyKit } from '../src/body-kit.js'

test('both trim sets fit within the envelope of each local car and uninstall cleanly', () => {
  for (const spec of extras) {
    const body = new T.Group()
    const hubs = [-1.3, 1.3].flatMap((z) =>
      [-0.78, 0.78].map((x) => {
        const hub = new T.Group()
        hub.position.set(x, 0.31, z)
        hub.add(new T.Mesh(new T.BoxGeometry(0.23, 0.62, 0.62)))
        return hub
      }),
    )
    const fit = bodyKit(spec, body, hubs)
    for (const n of [1, 2]) {
      fit(
        {
          front: n,
          skirts: n,
          hood: n,
          arches: n,
          rear: n,
          wheels: n,
          grille: n,
          wing: n,
          pipes: n,
          trim: n,
        },
        {},
        spec.color,
      )
      assert.ok(body.children.length > 0)
      const b = new T.Box3().setFromObject(body)
      assert.ok(b.min.z >= -spec.length / 2 - 0.17 && b.max.z <= spec.length / 2 + 0.18, spec.id)
      assert.ok(b.min.y > 0.05 && b.max.y < spec.height + 0.17, spec.id)
      for (const hub of hubs) assert.ok(hub.children.length > 1)
    }
    fit({}, {}, spec.color)
    assert.equal(body.children.length, 0)
    for (const hub of hubs) assert.equal(hub.children.length, 1)
  }
})
test('a collision never changes the shared traffic asset or the next car using the pool', () => {
  const template = new T.Group(),
    body = new T.Mesh(new T.BoxGeometry(1.9, 1, 4.6), new T.MeshStandardMaterial())
  template.add(body)
  const model = template.clone()
  wear(model, { damage: 0.7, rear: 0.7, dirt: 0.6, contact: 'rear' }, false)
  assert.notEqual(model.children[0].geometry, body.geometry)
  assert.notDeepEqual(
    model.children[0].geometry.attributes.position.array,
    body.geometry.attributes.position.array,
  )
  assert.equal(body.material.color.getHex(), 0xffffff)
  assert.ok(model.scars.visible)
  wear(model, {}, false)
  assert.equal(model.children[0].geometry, body.geometry)
  assert.equal(model.children[0].material.color.getHex(), 0xffffff)
  assert.equal(model.scars.visible, false)
})
