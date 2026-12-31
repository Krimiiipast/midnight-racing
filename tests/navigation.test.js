import { test } from 'node:test'
import assert from 'node:assert/strict'
import { directions } from '../src/navigation.js'
import { roads, places, services, circles, quay } from '../src/roads.js'
import { spawn,roadsX } from '../src/drive.js'
test('all road ends, landmarks and services are reachable', () => {
  for (const r of [
    ...roads.flatMap((r) => [r.path[0], r.path.at(-1)]).map(([x, z]) => ({ x, z })),
    ...places,
    ...services,
  ]) {
    assert.ok(directions(spawn(), r), JSON.stringify(r))
  }
})
test('navigation uses bridges and goes around islands, with direct same-lane navigation', () => {
  for (const dest of [
    { x: 2000, z: 4110 },
    { x: -1122, z: 27 },
    { x: 1510, z: 0 },
    {x:124,z:-415},
  ]) {
    const route = directions(spawn(), dest)
    for (const [i, [x, z]] of route.path.slice(1).entries()) {
      const [a, b] = route.path[i]
      for (let n = 0; n < 100; n++) {
        const u = x + ((a - x) * n) / 100,
          v = z + ((b - z) * n) / 100
        assert.ok(!circles.some(([cx, cz]) => Math.hypot(u - cx, v - cz) < 23))
        if(Math.abs(v-quay)<21&&Math.abs(u)<565)assert.ok(roadsX.includes(u))
      }
    }
  }
  assert.equal(directions({ x: 0, z: 4 }, { x: 0, z: 144 }).length, 140)
})
import { courses } from '../src/race.js'
test('race gates avoid traffic islands and sudden U-turns at southern junctions', () => {
  for (const course of courses) {
    for (const [i, p] of course.points.entries()) {
      assert.ok(!circles.some(([x, z]) => Math.hypot(x - p.x, z - p.z) < 22), course.id)
      const prev = course.points[i - 1]
      if (prev && p.length) assert.ok(prev.dx * p.dx + prev.dz * p.dz > -0.8, course.id)
    }
  }
  const express = courses.find((c) => c.id === 'south')
  assert.ok(express.total > 4000 && express.total < 4400)
})
