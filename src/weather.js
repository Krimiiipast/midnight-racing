import * as T from 'three'
import { randomSeed } from './drive.js'

// One draw call, with all drops wrapped around the moving camera.
export function atmosphere(scene, ambient, sun, forest, streetLight) {
  const rand = randomSeed(110),
    points = new Float32Array(900 * 6)
  const geometry = new T.BufferGeometry(),
    pos = new T.BufferAttribute(points, 3)
  geometry.setAttribute('position', pos)
  const rain = new T.LineSegments(
    geometry,
    new T.LineBasicMaterial({ color: 0xc2def7, opacity: 0.32, transparent: true, depthWrite: false }),
  )
  rain.frustumCulled = false
  scene.add(rain)
  for (let i = 0; i < points.length; i += 6) {
    points[i] = rand() * 40 - 20
    points[i + 1] = rand() * 18 - 8
    points[i + 2] = rand() * 40 - 20
    points[i + 3] = points[i] + 0.06
    points[i + 5] = points[i + 2]
  }
  const sky = new T.Color(),
    light = new T.Color()
  let previous
  function illuminate(day, weather) {
    if (previous === day) return
    previous = day
    const warm = 1 - Math.abs(2 * day - 1),
      clear = weather === 'clear',
      wet = weather === 'rain'
    scene.backgroundIntensity = 0.115 + day * (wet ? 0.58 : clear ? 1.26 : 1)
    scene.environmentIntensity = 0.7 + day * 0.48
    scene.fog.color
      .setHex(0x344268)
      .lerp(sky.setHex(clear ? 0xb7d4ee : 0xa7b0be), day)
      .lerp(light.setHex(0xc89175), warm * 0.34)
    ambient.color.setHex(0xacbeff).lerp(sky.setHex(0xdce9ff), day)
    ambient.intensity = 0.86 + day * 0.98
    sun.intensity = 1.06 + day * (wet ? 0.39 : clear ? 2.45 : 1.49)
    sun.color
      .setHex(0x9abaff)
      .lerp(sky.setHex(0xffefd7), day)
      .lerp(light.setHex(0xffb063), warm * 0.83)
    forest.color.setHex(0xc0ad9c).lerp(sky.setHex(0xffffff), day)
    streetLight(day < 0.42, wet)
  }
  return {
    configure(q, lighting, weather) {
      previous = null
      if (lighting !== 'cycle') illuminate({ night: 0, dusk: 0.56, day: 1 }[lighting] ?? 0, weather)
      scene.fog.density = [0.011, 0.0075, 0.0058][q] * ({ fog: 2.05, rain: 1.32, clear: 0.85 }[weather] ?? 1)
      rain.visible = weather === 'rain'
      geometry.setDrawRange(0, [350, 980, 1800][q])
    },
    update(camera, dt, time, lighting, weather) {
      if (lighting === 'cycle') illuminate((1 - Math.cos((time * Math.PI) / 240)) / 2, weather)
      if (!rain.visible) return
      rain.position.copy(camera.position)
      for (let i = 1; i < geometry.drawRange.count * 3; i += 6) {
        points[i] = ((((points[i] + 8 - (15 + (i % 7)) * dt) % 18) + 18) % 18) - 8
        points[i + 3] = points[i] - 0.55
      }
      pos.needsUpdate = true
    },
  }
}
