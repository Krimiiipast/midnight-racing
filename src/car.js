import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { haze, paint } from './textures.js'

const metal = (color, metalness = 0.5, roughness = 0.29) =>
  new T.MeshStandardMaterial({ color, metalness, roughness })
const black = metal(0x101419, 0.32, 0.5),
  glass = metal(0x172636, 0.57, 0.13)
const rim = metal(0x929599, 0.83, 0.21),
  rubber = metal(0x101115, 0, 0.92)
const bulb = new T.MeshBasicMaterial({ color: 0xfff3d9 })
const red = new T.MeshBasicMaterial({ color: 0xff2914 })
const unit = new T.BoxGeometry()
function part(parent, geo, mat, x = 0, y = 0, z = 0) {
  const mesh = new T.Mesh(geo, mat)
  mesh.position.set(x, y, z)
  parent.add(mesh)
  return mesh
}
function box(parent, mat, x, y, z, w, h, d, r = 0) {
  const mesh = part(parent, r ? new RoundedBoxGeometry(w, h, d, 2, r) : unit, mat, x, y, z)
  if (!r) mesh.scale.set(w, h, d)
  return mesh
}

// Join immobile parts by material, keeping steering knuckles and wheels separate.
function weld(group) {
  const batches = new Map()
  for (const mesh of [...group.children]) {
    if (!mesh.isMesh || mesh.material.transparent) continue
    mesh.updateMatrix()
    const geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone()
    geo.deleteAttribute('uv1')
    geo.applyMatrix4(mesh.matrix)
    if (!batches.has(mesh.material)) batches.set(mesh.material, [])
    batches.get(mesh.material).push(geo)
    group.remove(mesh)
  }
  for (const [mat, list] of batches) {
    const m = part(group, mergeGeometries(list), mat)
    m.castShadow = true
  }
}

// Each station gives the longitudinal offset, half width, crown and shoulder.
function shell(parent, mat, stations, base) {
  const pos = [],
    idx = []
  let count = 0
  stations.forEach(([z, w, y, edge], i) => {
    const row = [
      [0, y],
      [0.68 * w, y - 0.012],
      [0.89 * w, y - 0.036],
      [0.974 * w, edge + 0.042],
      [w, edge],
      [w, base + 0.1],
      [0.93 * w, base],
      [0, base],
    ]
    row.push(
      ...row
        .slice(1, -1)
        .reverse()
        .map(([x, h]) => [-x, h]),
    )
    count = row.length
    for (let j = 0; j < count; j++) {
      pos.push(row[j][0], row[j][1], z)
      const n = i * count + j,
        next = i * count + ((j + 1) % count)
      if (i) idx.push(n - count, n, next, next, next - count, n - count)
    }
  })
  const end = (stations.length - 1) * count
  for (let j = 1; j < count - 1; j++) {
    idx.push(0, j, j + 1, end, end + j + 1, end + j)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(Array((pos.length / 3) * 2).fill(0), 2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  part(parent, geo, mat)
}

function rod(group, mat, a, b, size) {
  const dir = new T.Vector3(...b).sub(new T.Vector3(...a))
  const mesh = box(group, mat, ...a.map((v, i) => (v + b[i]) / 2), size, size, dir.length())
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), dir.normalize())
}
function tire() {
  const wheel = new T.Group()
  const cylinder = (r, h, mat, x) => {
    part(wheel, new T.CylinderGeometry(r, r, h, 32), mat, x).rotation.z = Math.PI / 2
  }
  cylinder(0.365, 0.285, rubber, 0)
  cylinder(0.28, 0.296, rim, 0)
  cylinder(0.253, 0.304, black, 0)
  cylinder(0.078, 0.34, rim, 0)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5
      box(
        wheel,
        rim,
        side * 0.158,
        0.162 * Math.cos(a),
        0.162 * Math.sin(a),
        0.027,
        0.192,
        0.025,
      ).rotation.x = a
    }
    for (const radius of [0.28, 0.34])
      part(wheel, new T.TorusGeometry(radius, 0.009, 5, 40), black, side * 0.141).rotation.y = Math.PI / 2
  }
  weld(wheel)
  return wheel
}

export function coupe() {
  const root = new T.Group(),
    body = new T.Group()
  root.add(body)
  const paintwork = metal(0x596573, 0.74, 0.19)
  const inner = new T.MeshBasicMaterial({ color: 0x830507 })
  const lamps = new T.MeshBasicMaterial({ color: 0xf31d0a })
  const glint = new T.MeshBasicMaterial({ color: 0xff6548 })
  const fade = haze()
  const halo = new T.MeshBasicMaterial({
    map: fade,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    color: 0xff1a00,
  })
  const pool = part(
    root,
    new T.PlaneGeometry(4.3, 7),
    new T.MeshBasicMaterial({ map: fade, color: 0x000000, transparent: true, depthWrite: false, opacity: 1 }),
  )
  pool.rotation.x = -Math.PI / 2
  pool.position.y = 0.044
  shell(
    body,
    paintwork,
    [
      [-2.32, 0.81, 0.65, 0.53],
      [-2.25, 0.956, 0.74, 0.62],
      [-2, 0.99, 0.806, 0.715],
      [-1.53, 1.016, 0.87, 0.77],
      [-1, 0.986, 0.88, 0.772],
      [0, 0.952, 0.9, 0.77],
      [0.7, 0.986, 0.92, 0.808],
      [1.44, 1.039, 0.974, 0.84],
      [1.94, 1.02, 0.985, 0.862],
      [2.25, 0.958, 0.94, 0.839],
      [2.29, 0.89, 0.899, 0.812],
    ],
    0.172,
  )
  shell(
    body,
    glass,
    [
      [-1.28, 0.88, 0.846, 0.8],
      [-0.52, 0.796, 1.324, 0.845],
      [-0.38, 0.79, 1.371, 0.85],
      [0.46, 0.8, 1.36, 0.86],
      [0.67, 0.82, 1.32, 0.86],
      [1.5, 0.9, 0.946, 0.836],
    ],
    0.79,
  )
  box(body, paintwork, 0, 1.351, 0.06, 1.42, 0.066, 1.11, 0.032)
  box(body, black, 0, 0.73, 2.266, 1.89, 0.294, 0.091, 0.044)
  box(body, black, 0, 0.207, 2.23, 1.89, 0.199, 0.14, 0.032)
  box(body, black, 0, 0.46, 2.284, 0.753, 0.324, 0.044, 0.02)
  box(body, black, 0, 0.36, -2.294, 1.28, 0.242, 0.11, 0.04)
  box(body, black, 0, 0.17, -2.237, 1.936, 0.069, 0.267, 0.032)
  const plate = paint(512, 108, (c) => {
    c.fillStyle = '#11161f'
    c.fillRect(0, 0, 512, 108)
    c.fillStyle = '#eff4ff'
    c.font = 'italic bold 75px sans-serif'
    c.textAlign = 'center'
    c.fillText('MIDNIGHT', 256, 83)
  })
  box(body, new T.MeshBasicMaterial({ map: plate }), 0, 0.476, 2.318, 0.615, 0.141, 0.02)
  box(body, black, 0, 1.254, 2.04, 2.065, 0.066, 0.32, 0.03).rotation.x = -0.11
  box(body, paintwork, 0, 1.287, 2.14, 2.046, 0.035, 0.16, 0.017).rotation.x = -0.13
  box(body, lamps, 0, 0.99, 1.51, 0.59, 0.029, 0.03)
  const wheels = [],
    wheel = tire()
  for (const side of [-1, 1]) {
    const b = (mat, x, y, z, ...dim) => box(body, mat, x * side, y, z, ...dim)
    for (const z of [-1.48, 1.5]) {
      const group = new T.Group()
      group.position.set(side * 0.937, 0.37, z)
      group.add(wheel.clone())
      root.add(group)
      wheels.push(group)
      part(
        body,
        new T.TorusGeometry(0.396, 0.037, 8, 36, Math.PI),
        paintwork,
        side * 1.013,
        0.351,
        z,
      ).rotation.y = (side * Math.PI) / 2
    }
    b(black, 1, 0.175, 0, 0.088, 0.122, 2.27, 0.032)
    b(paintwork, 0.993, 0.256, 0, 0.062, 0.1, 2.15, 0.027)
    b(black, 0.984, 0.767, 0.397, 0.035, 0.045, 0.214, 0.015)
    b(black, 1.008, 0.936, -0.817, 0.256, 0.108, 0.174, 0.045)
    b(paintwork, 1.027, 0.964, -0.806, 0.236, 0.071, 0.163, 0.03)
    rod(body, paintwork, [side * 0.87, 0.856, -1.23], [side * 0.69, 1.343, -0.48], 0.062)
    rod(body, paintwork, [side * 0.689, 1.33, 0.53], [side * 0.833, 0.943, 1.46], 0.119)
    rod(body, black, [side * 0.701, 1.33, 0.32], [side * 0.813, 0.864, 0.29], 0.063)
    b(black, 0.68, 1.094, 2.042, 0.059, 0.329, 0.177).rotation.x = 0.19
    b(black, 1.026, 1.269, 2.04, 0.034, 0.15, 0.365, 0.015)
    b(bulb, 0.66, 0.636, -2.294, 0.433, 0.124, 0.086, 0.038).rotation.y = -side * 0.15
    b(black, 0.74, 0.346, -2.278, 0.3, 0.178, 0.068, 0.023)
    b(lamps, 0.75, 0.49, 2.288, 0.265, 0.032, 0.03)
    for (const x of [0.527, 0.795]) {
      const rear = x * side
      part(body, new T.CylinderGeometry(0.131, 0.131, 0.055, 32), black, rear, 0.751, 2.318).rotation.x =
        Math.PI / 2
      part(body, new T.TorusGeometry(0.094, 0.026, 10, 40), lamps, rear, 0.751, 2.352)
      part(body, new T.TorusGeometry(0.087, 0.009, 6, 40), glint, rear, 0.751, 2.375)
      part(body, new T.CircleGeometry(0.066, 28), inner, rear, 0.751, 2.351)
      part(body, new T.PlaneGeometry(0.72, 0.72), halo, rear, 0.751, 2.391)
    }
    b(black, 0.83, 0.158, 2.079, 0.268, 0.24, 0.31, 0.033)
    b(black, 0.959, 0.594, 1.66, 0.08, 0.019, 0.88)
    b(black, 0.959, 0.572, 1.66, 0.08, 0.008, 0.88)
    for (const x of [0.624, 0.777]) {
      part(body, new T.CylinderGeometry(0.077, 0.077, 0.24, 24), rim, x * side, 0.244, 2.266).rotation.x =
        Math.PI / 2
      part(body, new T.CircleGeometry(0.064, 24), black, x * side, 0.244, 2.39)
    }
    for (let j = 0; j < 3; j++) b(black, 0.19 + j * 0.128, 0.174, 2.217, 0.026, 0.148, 0.3)
    const reflection = part(root, new T.PlaneGeometry(1.05, 3.8), halo, side * 0.707, 0.051, 2.53)
    reflection.rotation.x = -Math.PI / 2
    const light = part(
      root,
      new T.PlaneGeometry(3.35, 8.5),
      new T.MeshBasicMaterial({
        map: fade,
        color: 0xffe6bc,
        transparent: true,
        opacity: 0.32,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
      side * 0.739,
      0.048,
      -4.18,
    )
    light.rotation.x = -Math.PI / 2
  }
  weld(body)
  return {
    root,
    update(p, dt) {
      root.position.x = p.x
      root.position.z = p.z
      root.rotation.y = -p.yaw
      for (const wheel of wheels) {
        wheel.children[0].rotation.x -= (p.v * dt) / 0.365
        if (wheel.position.z < 0) wheel.rotation.y = -p.steer * 0.4
      }
      body.rotation.z = p.steer * Math.min(0.047, Math.abs(p.v) * 0.002)
      body.rotation.x = T.MathUtils.damp(body.rotation.x, p.brake ? 0.021 : -0.005, 8, dt)
      halo.opacity = p.brake ? 1 : 0.54
      lamps.color.setHex(p.brake ? 0xff5334 : 0xff1204)
    },
  }
}

export function sedan(color) {
  const car = new T.Group(),
    body = metal(color)
  box(car, body, 0, 0.59, 0, 1.86, 0.79, 4.35, 0.17)
  box(car, glass, 0, 1.06, 0.1, 1.65, 0.756, 2.69, 0.34)
  box(car, body, 0, 1.42, 0.1, 1.47, 0.094, 2.04, 0.045)
  for (const s of [-1, 1]) {
    box(car, bulb, 0.61 * s, 0.726, -2.163, 0.463, 0.159, 0.05)
    box(car, red, 0.64 * s, 0.756, 2.161, 0.421, 0.196, 0.05)
    box(car, body, 0.82 * s, 1.161, 0.184, 0.073, 0.57, 0.13)
    for (const z of [-1.32, 1.32]) {
      part(car, new T.CylinderGeometry(0.353, 0.353, 0.24, 12), rubber, s * 0.851, 0.356, z).rotation.z =
        Math.PI / 2
      part(car, new T.CylinderGeometry(0.216, 0.216, 0.25, 12), rim, s * 0.852, 0.356, z).rotation.z =
        Math.PI / 2
    }
  }
  weld(car)
  return car
}
