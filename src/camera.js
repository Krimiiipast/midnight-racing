import { lift } from './overpass.js'
import { clamp, damp } from './drive.js'

// Intersect the actual camera boom with the expanded footprint of each obstacle.
export function boom(x, z, dx, dz, length, boxes) {
  for (const box of boxes) {
    let enter = 0,
      exit = length
    for (const [delta, dir, radius] of [
      [box.x - x, dx, box.w + 0.32],
      [box.z - z, dz, box.d + 0.32],
    ]) {
      if (Math.abs(dir) < 1e-6) {
        if (Math.abs(delta) > radius) {
          exit = -1
          break
        }
      } else {
        const a = (delta - radius) / dir,
          b = (delta + radius) / dir
        enter = Math.max(enter, Math.min(a, b))
        exit = Math.min(exit, Math.max(a, b))
      }
    }
    if (enter <= exit) length = enter
  }
  return length
}

export function chase() {
  let yaw = 0,
    offset = 0,
    pitch = 0,
    tilt = 0,
    view = 0,
    distance = 6.35,
    zoom = 1
  return {
    reset(angle) {
      yaw = angle
      offset = pitch = tilt = 0
      zoom = 1
    },
    get bumper() {
      return view === 3
    },
    change() {
      view = (view + 1) % 6
      offset = view === 4 ? yaw : 0
      pitch = 0
      zoom = 1
    },
    drag(dx, dy) {
      offset -= dx * 0.009
      pitch = clamp(pitch + dy * 0.013, -2.8, 9)
    },
    zoom(delta) {
      zoom = clamp(zoom * Math.exp(delta * 0.001), 0.5, 2.1)
    },
    update(camera, p, world, dt, cars = []) {
      if (view === 2 || view === 3) {
        const dist = view === 3 ? p.spec.length / 2 + 0.1 : 1.04
        const rise = view === 3 ? 0.48 : p.spec.height * 0.91
        const s = Math.sin(p.yaw),
          c = -Math.cos(p.yaw),
          height = (x, z) => (world.height?.(x, z) ?? 0) + lift(p, x)
        const x = p.x + s * dist,
          z = p.z + c * dist
        camera.position.set(x, height(x, z) + rise + (p.bounce ?? 0) * 0.32, z)
        camera.lookAt(x + s * 14, height(x + s * 14, z + c * 14) + 0.46, z + c * 14)
        camera.fov = damp(camera.fov, 68 + Math.abs(p.v) * 0.17, 7, dt)
        camera.updateProjectionMatrix()
        return
      }
      tilt = damp(tilt, pitch, 13, dt)
      yaw = damp(yaw, (view === 4 ? 0 : p.yaw) + offset, 13, dt)
      const dx = -Math.sin(yaw),
        dz = Math.cos(yaw)
      const desired = clamp(([6.35, 8.65, 0, 0, 7.2, 4.87][view] + Math.abs(p.v) * 0.019) * zoom, 3.8, 17)
      let clear = boom(p.x, p.z, dx, dz, desired, world.near(p.x, p.z))
      if (tilt < 0.2)
        for (const car of cars) {
          if (Math.abs(car.x - p.x) > 20 || Math.abs(car.z - p.z) > 20 || car.finish != null) continue
          const s = Math.abs(Math.sin(car.yaw)),
            c = Math.abs(Math.cos(car.yaw))
          clear = boom(p.x, p.z, dx, dz, clear, [{ x: car.x, z: car.z, w: 2 * s + c, d: 2 * c + s }])
        }
      distance = Math.min(clear, damp(distance, clear, 8, dt))
      const ground = (x, z) => (world.height?.(x, z) ?? 0) + lift(p, x)
      const y = ground(p.x, p.z)
      let h =
        y + Math.max(0.7, [2.5, 3.98, 0, 0, 3.3, 1.63][view] + tilt) + Math.max(0, 4.3 - distance) * 0.95
      for (let f = 0.15; f < 1.01; f += 0.05) {
        const floor = ground(p.x + dx * distance * f, p.z + dz * distance * f) + 0.44
        h = Math.max(h, y + 0.8 + (floor - y - 0.8) / f)
      }
      camera.position.set(p.x + dx * distance, h, p.z + dz * distance)
      const lead = 4.3 * clamp((distance - 3.8) / 2, 0, 1) * Math.pow(Math.max(0, Math.cos(offset)), 8)
      camera.lookAt(p.x - dx * lead, y + 0.84 + lead * 0.042, p.z - dz * lead)
      camera.fov = damp(camera.fov, 58 + Math.abs(p.v) * 0.23 + (p.boost ? 12 : 0), 5, dt)
      camera.updateProjectionMatrix()
    },
  }
}
