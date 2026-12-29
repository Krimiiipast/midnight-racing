import { clamp, damp } from './drive.js'

// Intersect the actual camera boom with the expanded footprint of each obstacle.
export function boom(x, z, dx, dz, length, boxes) {
  for (const box of boxes) {
    if (!box.building && box.w < 0.18 && box.d < 0.18) continue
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
    idle = 0,
    view = 0,
    distance = 6.35
  return {
    reset(angle) {
      yaw = angle
      offset = pitch = idle = 0
    },
    change() {
      view = (view + 1) % 3
      offset = pitch = 0
    },
    drag(dx, dy) {
      offset -= dx * 0.009
      pitch = clamp(pitch + dy * 0.013, -1.7, 4.5)
      idle = 2.3
    },
    update(camera, p, world, dt) {
      idle -= dt
      if (idle < 0) {
        // Recenter by the shortest arc even after several full orbits.
        const arc = Math.atan2(Math.sin(offset), Math.cos(offset))
        const winding = offset - arc
        yaw -= winding
        offset = damp(arc, 0, 3.8, dt)
        pitch = damp(pitch, 0, 4, dt)
      }
      yaw = damp(yaw, p.yaw + offset, idle > 0 ? 16 : 8.5, dt)
      const dx = -Math.sin(yaw),
        dz = Math.cos(yaw)
      const desired = [6.35, 8.65, 4.87][view] + Math.abs(p.v) * 0.019
      const clear = boom(p.x, p.z, dx, dz, desired, world.near(p.x, p.z))
      distance = Math.min(clear, damp(distance, clear, 6, dt))
      const h = Math.max(1.05, [2.5, 3.98, 1.63][view] + pitch) + Math.max(0, 4.5 - distance) * 0.81
      camera.position.set(p.x + dx * distance, h, p.z + dz * distance)
      const lead = 4.3 * clamp((distance - 2) / 2, 0, 1) * (1 - 0.92 * Math.min(1, Math.abs(offset) * 2))
      camera.lookAt(p.x - dx * lead, lead > 0 ? 1.03 : 0.78, p.z - dz * lead)
      camera.fov = damp(camera.fov, 58 + Math.abs(p.v) * 0.26, 4, dt)
      camera.updateProjectionMatrix()
    },
  }
}
