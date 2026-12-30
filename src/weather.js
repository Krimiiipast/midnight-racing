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
  let wet = 0,
    cloud = 0.6,
    mist = 0,
    day = 0,
    quality = 1,
    first = true
  let glossy = true
  function illuminate() {
    const warm = 1 - Math.abs(2 * day - 1)
    scene.backgroundIntensity = 0.142 + day * (1.3 - cloud * 0.5 - wet * 0.3)
    scene.environmentIntensity = 0.78 + day * 0.48 + wet * 0.13
    scene.fog.color
      .setHex(0x324868)
      .lerp(sky.setHex(0xb7d4ee).lerp(light.setHex(0x98a0ac), cloud), day)
      .lerp(light.setHex(0xf89759), warm * 0.39)
    scene.fog.density = [0.011, 0.0075, 0.0058][quality] * (0.82 + 0.25 * cloud + 0.28 * wet + mist)
    ambient.color.setHex(0xb0c8ff).lerp(sky.setHex(0xdce9ff), day)
    ambient.intensity = 0.93 + day * (1.03 - cloud * 0.16)
    sun.intensity = 1.09 + day * 2.39 - cloud * 0.43 - wet * 0.21
    sun.color
      .setHex(0x9abaff)
      .lerp(sky.setHex(0xffefd7), day)
      .lerp(light.setHex(0xff9958), warm * 0.81)
    forest.color.setHex(0xb8aa98).lerp(sky.setHex(0xffffff), day)
    streetLight(day, wet, glossy)
  }
  return {
    configure(q, reflections) {
      glossy = reflections !== 0
      quality = q
    },
    update(camera, dt, time, lighting, weather, drops = 1) {
      const target = conditions(time, lighting, weather)
      const alpha = first ? 1 : 1 - Math.exp(-dt * 0.77)
      first = false
      wet += (target.wet - wet) * alpha
      cloud += (target.cloud - cloud) * alpha
      mist += (target.mist - mist) * alpha
      day += (target.day - day) * alpha
      illuminate()
      rain.visible = wet > 0.035 && drops > 0
      rain.material.opacity = 0.16 + 0.18 * wet
      geometry.setDrawRange(0, 2 * Math.round(wet * (drops === 2 ? 900 : [175, 490, 900][quality])))
      if (!rain.visible) return wet
      rain.position.copy(camera.position)
      for (let i = 1; i < geometry.drawRange.count * 3; i += 6) {
        points[i] = ((((points[i] + 8 - (15 + (i % 7)) * dt) % 18) + 18) % 18) - 8
        points[i + 3] = points[i] - 0.55
      }
      pos.needsUpdate = true
      return wet
    },
  }
}

// A small, recycled spray behind the tyres, also used by the washing jets.
export function spray(scene) {
  const geometry = new T.BufferGeometry(),
    pos = new T.BufferAttribute(new Float32Array(84 * 3), 3)
  geometry.setAttribute('position', pos)
  const particles = new T.Points(
    geometry,
    new T.PointsMaterial({ size: 0.075, transparent: true, opacity: 0.76, depthWrite: false }),
  )
  particles.frustumCulled = false
  scene.add(particles)
  return (p, time, y) => {
    const wash = p.washing > 0
    particles.visible = wash || (p.grit > 0.25 && Math.abs(p.v) > 3)
    if (!particles.visible) return
    particles.material.color.setHex(wash ? 0xb7eaff : p.surface === 'mud' ? 0x774632 : 0xb69267)
    particles.position.set(p.x, y, p.z)
    particles.rotation.y = -p.yaw
    for (let i = 0; i < pos.count; i++) {
      const t = (time * 2 + i * 0.618) % 1,
        s = i % 2 ? 1 : -1
      pos.setXYZ(
        i,
        s * (0.84 + t * 0.52 * Math.cos(i)),
        wash ? 2 * (1 - t) : 0.19 + Math.sin(Math.PI * t) * p.grit,
        wash ? 2.3 * Math.sin(i) : 1.55 + t * (1 + (i % 4)),
      )
    }
    pos.needsUpdate = true
  }
}

const patterns = {
  clear: [0, 0, 0],
  broken: [0.36, 0, 0],
  cloud: [0.6, 0, 0],
  overcast: [1, 0, 0.1],
  drizzle: [0.83, 0.48, 0.19],
  rain: [1, 1, 0.28],
  fog: [0.72, 0, 1.15],
}
const cycle = ['cloud', 'drizzle', 'rain', 'overcast', 'fog', 'clear', 'broken']
export function conditions(t, lighting, weather) {
  const day =
    lighting === 'cycle'
      ? (1 - Math.cos((t * Math.PI) / 240)) / 2
      : ({ night: 0, dawn: 0.36, morning: 0.78, day: 1, evening: 0.67, sunset: 0.46, dusk: 0.56 }[lighting] ??
        0)
  const index = Math.floor(t / 48) % cycle.length
  const key = weather === 'auto' ? cycle[index] : weather
  let [cloud, wet, mist] = patterns[key] ?? patterns.cloud
  if (key === 'broken') cloud += 0.2 * Math.sin(t * 0.25)
  return { day, cloud, wet, mist }
}
