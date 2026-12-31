import { lift } from './overpass.js'
import * as T from 'three'
import { elevation } from './roads.js'
import { haze } from './textures.js'
import { lampColors } from './body-kit.js'

// Front and rear lens centres, in metres relative to the body frame.
const lenses = {
  nsx: [0.62, 0.48, 1.94, 0.64, 0.64, 2.13],
  mustang: [0.68, 0.65, 2.08, 0.6, 0.67, 2.22],
  alfa155: [0.52, 0.57, 1.975, 0.55, 0.83, 2.085],
  supra: [0.6, 0.53, 2.05, 0.58, 0.77, 2.16],
  giulia: [0.63, 0.66, 2.16, 0.6, 0.85, 2.25],
}
export function signalsFor(c, auto, t, driver = false) {
  const change = c.lastYaw == null ? 0 : Math.sin(c.yaw - c.lastYaw)
  const brake = driver ? c.brake : c.v < c.lastSpeed - 0.025 || c.wait > 0
  if (brake) c.stopUntil = t + 0.28
  if (!driver && Math.abs(change) > 0.015) {
    c.turn = Math.sign(change)
    c.turnUntil = t + 0.84
  }
  c.lastSpeed = c.v
  c.lastYaw = c.yaw
  const turn = driver ? c.turn : c.turnUntil > t ? c.turn : 0
  return {
    braking: c.stopUntil > t,
    reverse: c.v < -0.2,
    on: driver ? (c.lights ?? auto) : auto,
    blink: t % 0.84 < 0.42 ? (c.hazards || c.damage > 0.76 ? 2 : turn) : 0,
  }
}

export function vehicleLights(scene) {
  const glow = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      map: haze(),
      depthWrite: false,
      transparent: true,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
    }),
    640,
  )
  glow.frustumCulled = false
  scene.add(glow)
  const beams = Array.from({ length: 4 }, () => {
    const spot = new T.SpotLight(0xffefd7, 0, 45, 0.43, 0.85, 1.45)
    scene.add(spot, spot.target)
    return spot
  })
  const pose = new T.Object3D(),
    color = new T.Color()
  return (p, traffic, time, auto, quality, setting, bumper) => {
    const limit = setting === 0 ? 2 : setting === 2 ? 4 : quality + 2
    for (let i = 0; i < beams.length; i++) {
      beams[i].visible = i < limit
      beams[i].intensity = 0
    }
    let n = 0
    const nearby = []
    for (const c of traffic) {
      if (c.finish != null || c.model === null) continue
      const d = (c.x - p.x) ** 2 + (c.z - p.z) ** 2
      if (d < [70, 105, 145][quality] ** 2) nearby.push({ d, c })
    }
    nearby.sort((a, b) => a.d - b.d)
    function light(c, index, dist) {
      const driver = c === p
      const { on, blink, braking, reverse } = signalsFor(c, auto, time, driver)
      const s = Math.sin(c.yaw),
        b = Math.cos(c.yaw)
      const [fx, fy, fz, rx, ry, rz] = lenses[c.spec?.id] ??
        c.model?.userData.lenses ?? [0.68, 0.65, 2.32, 0.66, 0.79, 2.34]
      const tone = lampColors[c.tintLight ?? 0]
      const y = lift(c) + (driver ? (c.lift ?? 0) - (c.ride ?? 0) + (c.bounce ?? 0) : 0)
      function point(side, h, along, hue, size, intensity = 1) {
        if (n >= glow.instanceMatrix.count || (driver && bumper)) return
        const x = c.x + b * side + s * along,
          z = c.z + s * side - b * along
        pose.position.set(x, elevation(x, z) + y + h, z)
        pose.rotation.y = -c.yaw
        pose.scale.set(size, size * 0.74, 1)
        pose.updateMatrix()
        glow.setMatrixAt(n, pose.matrix)
        glow.setColorAt(n++, color.setHex(hue).multiplyScalar(intensity))
      }
      for (const k of [-1, 1]) {
        const working = !(c.front > (k === 1 ? 0.56 : 0.25))
        if (on && working) point(k * fx, fy, fz + 0.09, tone, 1.03, 1.8)
        if ((on || braking) && !(c.rear > (k === 1 ? 0.68 : 0.33)))
          point(k * rx, ry, -rz - 0.08, 0xff1306, braking ? 1.14 : 0.68, braking ? 3 : 0.92)
        if (reverse) point(k * rx * 0.66, ry - 0.08, -rz - 0.09, 0xffffff, 0.5, 2)
        if (blink === k || blink === 2) {
          point(k * (rx + 0.15), ry, -rz - 0.11, 0xff6804, 0.56, 3)
          point(k * (fx + 0.14), fy, fz + 0.12, 0xff6804, 0.56, 3)
        }
        if (c.fogLamps && working) point(k * fx, 0.32, fz + 0.14, 0xffda83, 0.61, 2)
        if (
          (!on && !c.fogLamps) ||
          !working ||
          index >= limit ||
          (!driver && (k === 1 || dist > 42 ** 2)) ||
          (driver && c.upsideDown)
        )
          continue
        const beam = beams[index + (driver && k === 1 ? 1 : 0)]
        const x = c.x + b * fx * k + s * fz,
          z = c.z + s * fx * k - b * fz
        beam.position.set(x, elevation(x, z) + fy + y, z)
        beam.target.position.set(
          x + s * 15,
          elevation(x + s * 15, z - b * 15) + lift(c, x + s * 15) - 0.45,
          z - b * 15,
        )
        beam.angle = c.fogLamps ? 0.65 : 0.42
        beam.intensity = driver ? (on ? 210 : 76) : 80
        beam.color.setHex(c.fogLamps ? 0xffdb96 : tone)
      }
    }
    light(p, 0, 0)
    nearby.forEach(({ c, d }, i) => light(c, i + 2, d))
    glow.count = n
    glow.instanceMatrix.needsUpdate = true
    if (n) glow.instanceColor.needsUpdate = true
  }
}
