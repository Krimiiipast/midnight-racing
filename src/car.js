import { wear } from './wear.js'
import { bodyKit, lampColors } from './body-kit.js'
import { paintSurface } from './finish.js'
import { fleet } from './fleet.js'
import { parts } from './profile.js'
import { alignSlope } from './roads.js'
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
  const mesh = part(parent, r ? new RoundedBoxGeometry(w, h, d, 1, r) : unit, mat, x, y, z)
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
  const uv = []
  let count = 0
  // Centripetal splines soften the shoulders while preserving the original silhouettes.
  const contour = new T.CatmullRomCurve3(stations.map(([z, w, y]) => new T.Vector3(z, w, y)))
  const shoulder = new T.CatmullRomCurve3(stations.map(([z, w, , h]) => new T.Vector3(z, w, h)))
  stations = Array.from({ length: 3 * (stations.length - 1) + 1 }, (_, i) => {
    const t = i / (3 * (stations.length - 1)),
      p = contour.getPoint(t)
    return [p.x, p.y, p.z, shoulder.getPoint(t).z]
  })
  stations.forEach(([z, w, y, edge], i) => {
    const row = [
      [0, y],
      [0.41 * w, y - 0.004],
      [0.68 * w, y - 0.012],
      [0.8 * w, y - 0.018],
      [0.89 * w, y - 0.036],
      [0.974 * w, edge + 0.042],
      [w, edge],
      [w * 1.004, edge * 0.76 + base * 0.24],
      [w * 0.984, edge * 0.36 + base * 0.64],
      [w * 0.973, base + 0.1],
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
      uv.push(j / count, (z + 2.35) / 4.7)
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
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  part(parent, geo, mat).userData.shell = true
}

function rod(group, mat, a, b, size) {
  const dir = new T.Vector3(...b).sub(new T.Vector3(...a))
  const mesh = box(group, mat, ...a.map((v, i) => (v + b[i]) / 2), size, size, dir.length())
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), dir.normalize())
}
function tire(style) {
  const wheel = new T.Group()
  const cylinder = (r, h, mat, x) => {
    part(wheel, new T.CylinderGeometry(r, r, h, 32), mat, x).rotation.z = Math.PI / 2
  }
  cylinder(0.365, 0.285, rubber, 0)
  for (const x of [-0.088, -0.03, 0.03, 0.088]) cylinder(0.368, 0.013, black, x)
  cylinder(0.28, 0.296, rim, 0)
  cylinder(0.253, 0.304, black, 0)
  cylinder(0.078, 0.34, rim, 0)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 0.4
      part(
        wheel,
        new T.CylinderGeometry(0.011, 0.011, 0.015, 6),
        black,
        side * 0.174,
        0.052 * Math.cos(a),
        0.052 * Math.sin(a),
      ).rotation.z = Math.PI / 2
    }
    cylinder(0.22, 0.012, metal(0x777a7b, 0.7, 0.42), side * 0.154)
    for (let i = 0; i < 18; i++) {
      const a = (i * Math.PI) / 9
      part(
        wheel,
        new T.CylinderGeometry(0.008, 0.008, 0.008, 5),
        black,
        side * 0.162,
        0.183 * Math.cos(a),
        0.183 * Math.sin(a),
      ).rotation.z = Math.PI / 2
    }
    const spokes = [8, 5, 16][style]
    for (let i = 0; i < spokes; i++) {
      const a = (i * Math.PI * 2) / spokes
      box(
        wheel,
        rim,
        side * 0.158,
        0.162 * Math.cos(a),
        0.162 * Math.sin(a),
        0.027,
        0.192,
        [0.045, 0.081, 0.023][style],
      ).rotation.x = a + (style === 2 ? 0.29 : 0)
    }
    for (const radius of [0.28, 0.34])
      part(wheel, new T.TorusGeometry(radius, 0.009, 5, 40), black, side * 0.141).rotation.y = Math.PI / 2
  }
  weld(wheel)
  return wheel
}

const wheelModels = []
let paintMap
function lacquer() {
  return (paintMap ??= paint(512, 512, (c, n) => {
    const data = c.createImageData(n, n)
    for (let i = 0; i < data.data.length; i += 4) {
      const shade = 230 + Math.random() * 23 + 3 * Math.sin(i * 0.009)
      data.data.set([shade, shade, shade, 255], i)
    }
    c.putImageData(data, 0, 0)
  }))
}
const models = new Map()
const pending = new Map()
export async function prepareCar(spec) {
  if (!spec.local || models.has(spec.id)) return
  if (!pending.has(spec.id)) {
    pending.set(
      spec.id,
      import('./imported-car.js')
        .then((m) => m.importedCar(spec))
        .then((car) => models.set(spec.id, car))
        .finally(() => pending.delete(spec.id)),
    )
  }
  await pending.get(spec.id)
}
export function factoryCar(spec) {
  if (spec.local && !models.has(spec.id)) throw Error('Модель ещё не загружена')
  if (!models.has(spec.id)) models.set(spec.id, buildCar(spec))
  return models.get(spec.id)
}

export function buildCar(spec, forTraffic = false) {
  const mini = spec.id === 'mini',
    pony = spec.id === 'pony',
    classic = spec.id === 'classic',
    blitz = spec.id === 'blitz',
    kaido = spec.id === 'kaido',
    phantom = spec.id === 'phantom',
    retro = spec.id === 'retro' || pony || classic,
    arrow = spec.id === 'arrow',
    estate = spec.id === 'tourer'
  const hatch = spec.id === 'hatch' || mini,
    sport = spec.id === 'sport' || arrow || phantom || kaido,
    sedan = spec.id === 'sedan' || estate || classic || blitz
  const four = sedan || hatch,
    high = spec.height,
    nose = pony ? 0.79 : kaido ? 0.635 : arrow ? 0.48 : retro ? 0.81 : sport ? 0.56 : 0.7
  const root = new T.Group(),
    body = new T.Group()
  root.scale.set(pony ? 1.035 : phantom ? 1.057 : hatch ? 0.9 : sport ? 1 : 0.945, 1, spec.length / 4.6)
  root.add(body)
  const paintwork = new T.MeshPhysicalMaterial({
    color: spec.color,
    metalness: 0.56,
    roughness: 0.27,
    clearcoat: 0.76,
    clearcoatRoughness: 0.18,
  })
  paintwork.map = lacquer()
  paintwork.roughnessMap = paintwork.map
  paintwork.envMapIntensity = 1.38
  const alloy = rim.clone()
  const lamps = new T.MeshBasicMaterial({ color: 0xff2717 })
  const headlights = bulb.clone()
  const fade = haze()
  const halo = new T.MeshBasicMaterial({
    map: fade,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    color: 0xff210a,
  })
  const pool = part(
    root,
    new T.PlaneGeometry(4.5, 7.4),
    new T.MeshBasicMaterial({ map: fade, color: 0x000000, transparent: true, depthWrite: false }),
  )
  pool.rotation.x = -Math.PI / 2
  pool.position.y = 0.044
  const belt = pony ? 1.035 : classic ? 1.095 : kaido ? 0.889 : sport ? 0.81 : hatch ? 1.01 : 0.95
  shell(
    body,
    paintwork,
    [
      [-2.32, retro ? 0.934 : phantom ? 0.68 : 0.81, nose, nose - 0.115],
      [-2.25, 0.956, nose + 0.08, nose - 0.04],
      [-2, 0.99, nose + 0.13, nose],
      [-1.79, 1.006, retro ? 0.943 : nose + 0.16, nose + 0.062],
      [-1.53, 1.016, retro ? 1.005 : sport ? 0.808 : 0.895, retro ? 0.848 : 0.77],
      [-1.255, 1.009, belt - 0.04, belt - 0.131],
      [-1, 0.986, belt - 0.05, belt - 0.16],
      [0, 0.952, belt - 0.04, belt - 0.15],
      [0.7, 0.986, belt - 0.01, belt - 0.13],
      [1.44, 1.028, belt + 0.04, belt - 0.09],
      [1.94, 1.02, belt + 0.035, belt - 0.09],
      [2.25, 0.958, belt, belt - 0.106],
      [2.29, 0.89, belt - 0.026, belt - 0.132],
    ],
    0.172,
  )
  const front = classic
      ? -0.862
      : pony
        ? -0.14
        : phantom
          ? -0.78
          : mini
            ? -0.93
            : retro
              ? -0.26
              : arrow
                ? -0.68
                : four
                  ? -0.69
                  : -0.47,
    back = classic
      ? 1.06
      : pony
        ? 0.687
        : phantom
          ? 0.166
          : mini
            ? 1.26
            : estate
              ? 1.39
              : retro
                ? 0.82
                : arrow
                  ? 0.26
                  : hatch
                    ? 1.61
                    : sedan
                      ? 0.79
                      : sport
                        ? 0.39
                        : 0.57
  const edge = pony
    ? 1.74
    : classic
      ? 1.45
      : kaido
        ? 1.35
        : estate
          ? 2.12
          : retro
            ? 1.24
            : hatch
              ? 2.16
              : sport
                ? 1.83
                : 1.55
  const top = sport ? 0.68 : 0.72
  const windows = glass.clone()
  windows.transparent = true
  windows.opacity = 0.63
  windows.envMapIntensity = 1.64
  windows.depthWrite = false
  windows.color.setHex(0x294158)
  // Window seals, bucket seats, dashboard and a second bank of head restraints.
  const leather = metal(0x241e20, 0.08, 0.8)
  for (const s of [-1, 1]) {
    box(body, leather, 0.4 * s, belt + 0.055, 0.27, 0.54, 0.42, 0.185, 0.07).rotation.x = 0.17
    box(body, leather, 0.4 * s, Math.min(high - 0.133, belt + 0.289), 0.314, 0.31, 0.173, 0.166, 0.064)
  }
  if (four)
    for (const side of [-1, 1]) {
      box(body, leather, side * 0.4, belt + 0.054, 0.88, 0.57, 0.45, 0.17, 0.07)
      box(body, leather, side * 0.4, belt + 0.28, 0.91, 0.29, 0.17, 0.14, 0.05)
    }
  box(body, black, 0, high - 0.12, front + 0.18, 0.32, 0.102, 0.056, 0.02)
  box(body, rim, 0, high - 0.115, front + 0.21, 0.274, 0.075, 0.016)
  box(body, black, 0, belt - 0.026, -0.922, 1.52, 0.189, 0.423, 0.066)
  part(body, new T.TorusGeometry(0.164, 0.019, 7, 28), black, -0.4, belt + 0.064, -0.6).rotation.x = -0.42
  shell(
    body,
    windows,
    [
      [-1.31, 0.88, belt - 0.044, belt - 0.135],
      [front, 0.778, high - 0.036, belt - 0.08],
      [front + 0.17, 0.78, high, belt - 0.08],
      [back - 0.15, 0.79, high, belt - 0.08],
      [back, 0.8, high - 0.04, belt - 0.08],
      [edge, 0.887, belt + 0.01, belt - 0.095],
    ],
    belt - 0.158,
  )
  box(body, paintwork, 0, high - 0.027, (front + back) / 2, top * 2, 0.082, back - front + 0.07, 0.04)
  box(body, black, 0, belt - 0.213, 2.266, 1.85, 0.236, 0.093, 0.045)
  box(body, black, 0, 0.222, 2.235, 1.82, 0.128, 0.145, 0.045)
  box(body, black, 0, 0.438, 2.285, 0.753, 0.222, 0.044, 0.02)
  box(body, black, 0, nose - 0.27, -2.294, sport ? 1.35 : 0.98, 0.221, 0.112, 0.046)
  for (let i = 0; i < 3; i++)
    box(body, rim, 0, nose - 0.32 + i * 0.052, -2.352, sport ? 1.23 : 0.86, 0.012, 0.008)
  box(body, rim, 0, nose - 0.1, -2.341, 0.14, 0.065, 0.028, 0.012)
  box(body, rim, 0, belt - 0.214, 2.325, 0.162, 0.026, 0.014)
  if (pony || spec.id === 'retro') {
    shell(
      body,
      paintwork,
      [
        [-2.04, 0.342, 0.978, 0.932],
        [-1.84, 0.345, 1.032, 0.941],
        [-1.32, 0.293, 1.04, 0.954],
      ],
      0.887,
    )
    box(body, black, 0, 0.957, -2.047, 0.58, 0.047, 0.03)
    for (let i = 0; i < 9; i++) box(body, rim, (i - 4) * 0.105, nose - 0.245, -2.354, 0.012, 0.188, 0.008)
  }
  if (blitz) for (const x of [-0.22, 0.22]) box(body, black, x, nose - 0.13, -2.355, 0.38, 0.258, 0.06, 0.05)
  if (phantom)
    for (let i = 0; i < 6; i++) box(body, black, 0, belt + 0.062, 1.31 + i * 0.144, 1.22, 0.039, 0.068)
  if (kaido) box(body, lamps, 0, belt - 0.165, 2.351, 1.67, 0.022, 0.026)
  if (classic) box(body, rim, 0, 0.42, -2.367, 1.955, 0.118, 0.098, 0.042)
  const plate = paint(512, 108, (c) => {
    c.fillStyle = '#11161f'
    c.fillRect(0, 0, 512, 108)
    c.fillStyle = '#eff4ff'
    c.font = 'italic bold 75px sans-serif'
    c.textAlign = 'center'
    c.fillText('MIDNIGHT', 256, 83)
  })
  box(body, new T.MeshBasicMaterial({ map: plate }), 0, 0.437, 2.318, 0.615, 0.141, 0.02)
  const wheels = [],
    beams = []
  for (const side of [-1, 1]) {
    const b = (mat, x, y, z, ...dim) => box(body, mat, x * side, y, z, ...dim)
    const strut = (mat, a, b, size) =>
      rod(body, mat, [a[0] * side, ...a.slice(1)], [b[0] * side, ...b.slice(1)], size)
    for (const z of [-1.47, 1.48]) {
      const group = new T.Group()
      group.position.set(side * 0.921, 0.367, z)
      // Each rim variant shares its geometry across the four wheel hubs.
      root.add(group)
      wheels.push(group)
      part(body, new T.CylinderGeometry(0.405, 0.405, 0.053, 28), black, side * 1.013, 0.35, z).rotation.z =
        Math.PI / 2
      part(
        body,
        new T.TorusGeometry(0.416, 0.026, 6, 24, Math.PI),
        paintwork,
        side * 1.024,
        0.35,
        z,
      ).rotation.y = (side * Math.PI) / 2
    }
    for (const z of [-1.025, ...(four ? [0.04] : []), 1.01]) {
      const x = Math.abs(z) < 0.1 ? 0.957 : z > 0 ? 1.009 : 0.992
      strut(black, [x, 0.286, z], [x, belt - 0.158, z], 0.012)
    }
    strut(black, [0.986, 0.32, -1], [0.96, 0.307, 0], 0.014)
    strut(black, [0.96, 0.307, 0], [1.01, 0.32, 1], 0.014)
    for (const z of [four ? 0.08 : 0.72, ...(four ? [1.09] : [])]) {
      strut(black, [0.987, 0.24, z], [1.002, belt - 0.12, z + 0.041], 0.012)
    }
    b(black, 1.003, belt - 0.108, 0, 0.023, 0.022, 2.24)
    if (!retro) b(headlights, 0.698, nose - 0.01, -2.36, 0.41, 0.018, 0.019).rotation.y = -side * 0.16
    for (const z of [-1.47, 1.48]) {
      part(body, new T.TorusGeometry(0.389, 0.014, 5, 28, Math.PI), black, side * 1.03, 0.35, z).rotation.y =
        (side * Math.PI) / 2
      if (!forTraffic) b(red, 1.049, 0.38, z + 0.17, 0.03, 0.184, 0.076, 0.013)
    }
    b(glass, 1.025, belt + 0.025, -0.722, 0.17, 0.061, 0.023, 0.009)
    b(rim, 0.687, nose - 0.16, -2.36, 0.355, 0.014, 0.028)
    if (retro) {
      for (const x of [0.55, 0.8])
        part(
          body,
          new T.CylinderGeometry(0.104, 0.104, 0.062, 24),
          headlights,
          x * side,
          nose - 0.072,
          -2.37,
        ).rotation.x = Math.PI / 2
      b(rim, 0.58, 0.286, 2.31, 0.78, 0.073, 0.102, 0.016)
    }
    strut(black, [0.54, nose + 0.117, -2.05], [0.6, belt - 0.018, -1.27], 0.012)
    strut(rim, [0.873, belt + 0.015, -1.246], [top + 0.032, high - 0.065, front], 0.015)
    strut(black, [0.99, belt - 0.116, -1.02], [0.968, belt - 0.1, 0.02], 0.014)
    strut(black, [0.968, belt - 0.1, 0.02], [1.008, belt - 0.11, 1.026], 0.014)
    for (let j = 0; j < 7; j++) b(black, 0.12 + j * 0.077, 0.217, 2.322, 0.023, 0.093, 0.149, 0.007)
    b(lamps, 0.24, belt - 0.069, 2.32, 0.46, 0.017, 0.024)
    b(black, 0.69, nose - 0.227, -2.315, 0.46, 0.032, 0.075, 0.009)
    b(headlights, 0.759, 0.344, -2.342, 0.169, 0.026, 0.037, 0.008)
    for (let j = 0; j < 3; j++) b(rim, 0.36 + j * 0.09, belt - 0.015, -1.106, 0.037, 0.021, 0.34)
    if (estate) strut(rim, [0.61, high + 0.075, front], [0.61, high + 0.075, back], 0.057)
    if (mini) b(black, 0.31, nose + 0.142, -1.92, 0.17, 0.028, 0.34).rotation.x = -0.14
    if (arrow) for (let k = 0; k < 4; k++) b(black, 0.61, belt + 0.06, 1.49 + k * 0.12, 0.43, 0.028, 0.077)
    b(black, 0.974, 0.185, 0, 0.06, 0.062, 2.19, 0.027)
    b(paintwork, 0.972, 0.254, 0, 0.061, 0.092, 2.15, 0.027)
    b(rim, 0.988, belt - 0.196, four ? -0.052 : 0.563, 0.035, 0.038, 0.221, 0.014)
    if (four) b(rim, 1.013, belt - 0.196, 0.957, 0.027, 0.037, 0.21, 0.01)
    b(black, 0.988, belt + 0.031, -0.834, 0.24, 0.093, 0.18, 0.043)
    b(paintwork, 1.024, belt + 0.059, -0.817, 0.211, 0.066, 0.164, 0.03)
    strut(paintwork, [0.871, belt - 0.051, -1.27], [top, high - 0.033, front], 0.069)
    strut(paintwork, [top, high - 0.04, back], [0.862, belt - 0.021, edge], hatch ? 0.14 : 0.112)
    strut(
      black,
      [top + 0.027, high - 0.043, four ? 0.04 : 0.29],
      [0.824, belt - 0.029, four ? 0.04 : 0.23],
      0.078,
    )
    strut(rim, [0.873, belt - 0.047, -1.219], [0.89, belt + 0.031, edge - 0.05], 0.022)
    b(black, 0.653, nose - 0.09, -2.28, 0.529, 0.167, 0.124, 0.052).rotation.y = -side * 0.16
    b(headlights, 0.65, nose - 0.095, -2.319, 0.474, sport ? 0.063 : 0.096, 0.075, 0.033).rotation.y =
      -side * 0.16
    b(black, 0.73, 0.331, -2.28, 0.262, 0.111, 0.065, 0.026)
    for (let j = 0; j < 4; j++) b(rim, 0.545 + j * 0.074, nose - 0.093, -2.365, 0.009, 0.061, 0.009)
    for (let j = 0; j < 5; j++) b(black, 0.745, 0.339 + j * 0.027, -2.318, 0.211, 0.009, 0.015)
    if (classic) b(rim, 0.993, 0.716, 0, 0.03, 0.046, 2.16)
    if (phantom || kaido)
      for (let j = 0; j < 3; j++)
        b(black, 0.998, 0.47 + j * 0.055, 0.835, 0.043, 0.027, 0.29).rotation.x = -0.19
    if (pony) {
      for (let j = 0; j < 3; j++)
        b(lamps, 0.493 + 0.142 * j, belt - 0.212, 2.333, 0.093, 0.173, 0.046, 0.017).rotation.z = side * -0.13
    } else if (spec.id === 'coupe' || retro) {
      for (const x of [0.54, 0.789]) {
        part(body, new T.CircleGeometry(0.098, 24), black, x * side, belt - 0.211, 2.32)
        part(body, new T.TorusGeometry(0.082, 0.022, 6, 24), lamps, x * side, belt - 0.211, 2.336)
      }
    } else {
      b(lamps, 0.65, belt - 0.188, 2.324, sport ? 0.565 : 0.47, sedan ? 0.132 : 0.071, 0.035, 0.015)
      if (hatch) b(lamps, 0.841, belt - 0.121, 2.306, 0.107, 0.301, 0.051, 0.021)
      if (sport) b(lamps, 0.65, belt - 0.253, 2.324, 0.537, 0.026, 0.035, 0.012)
    }
    part(body, new T.PlaneGeometry(0.91, 0.635), halo, side * 0.672, belt - 0.206, 2.371)
    if (!four || side < 0) {
      part(body, new T.CylinderGeometry(0.064, 0.064, 0.21, 16), rim, side * 0.73, 0.222, 2.268).rotation.x =
        Math.PI / 2
      part(body, new T.CircleGeometry(0.053, 16), black, side * 0.73, 0.222, 2.378)
    }
    const reflection = part(root, new T.PlaneGeometry(1.05, 3.8), halo, side * 0.707, 0.051, 2.53)
    reflection.rotation.x = -Math.PI / 2
    const light = part(
      root,
      new T.PlaneGeometry(4, 11),
      new T.MeshBasicMaterial({
        map: fade,
        color: 0xffe6bc,
        transparent: true,
        opacity: 0.43,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
      side * 0.739,
      0.048,
      -5.24,
    )
    light.rotation.x = -Math.PI / 2
    beams.push(light)
  }
  if (!forTraffic) weld(body)
  const extras = []
  for (const [key, side] of [
    ['front', -1],
    ['rear', 1],
  ]) {
    const bumper = accessory(key, 0)
    box(bumper, paintwork, 0, 0.298, side * 2.28, 1.876, 0.107, 0.128, 0.045)
    box(bumper, black, 0, 0.228, side * 2.277, 1.845, 0.052, 0.125, 0.02)
    for (const s of [-1, 1]) {
      box(bumper, paintwork, s * 0.911, 0.343, side * 2.221, 0.133, 0.205, 0.226, 0.06)
      box(bumper, side === 1 ? red : bulb, s * 0.813, 0.308, side * 2.344, 0.155, 0.037, 0.014, 0.006)
    }
  }
  function accessory(key, n) {
    const group = new T.Group()
    body.add(group)
    extras.push({ group, key, n })
    return group
  }
  for (const n of [1, 2]) {
    const spoiler = accessory('wing', n),
      skirt = accessory('skirts', n)
    const chin = accessory('front', n),
      diffuser = accessory('rear', n)
    const mat = n === 2 ? black : paintwork
    const base = hatch || estate ? high - 0.08 : belt
    box(spoiler, mat, 0, base + (n === 1 ? 0.06 : 0.38), 2.13, 1.94, 0.085, n === 1 ? 0.18 : 0.32, 0.037)
    box(chin, mat, 0, 0.165, -2.31, 1.96, 0.12, n === 1 ? 0.29 : 0.46, 0.039)
    box(diffuser, mat, 0, 0.183, 2.28, 1.91, 0.132, 0.24, 0.048)
    for (let i = -n; i <= n; i++)
      box(diffuser, black, i * 0.23, 0.151, 2.34, 0.039, 0.194, 0.23).rotation.x = 0.29
    for (const s of [-1, 1]) {
      box(skirt, mat, s * 1.006, 0.169, 0, n === 1 ? 0.118 : 0.185, 0.154, 2.23, 0.04)
      box(chin, mat, s * 0.924, 0.256, -2.18, 0.136, n === 1 ? 0.19 : 0.33, 0.5, 0.04)
      box(diffuser, mat, s * 0.923, 0.244, 2.13, 0.14, n === 1 ? 0.22 : 0.35, 0.4, 0.04)
      if (n === 2) {
        box(spoiler, black, s * 0.58, base + 0.14, 2, 0.054, 0.51, 0.107).rotation.x = 0.42
        box(spoiler, black, s * 0.978, base + 0.38, 2.13, 0.044, 0.23, 0.42, 0.02)
        box(skirt, paintwork, s * 1.066, 0.262, 0.832, 0.083, 0.19, 0.38).rotation.x = -0.41
      } else if (hatch || estate)
        rod(spoiler, paintwork, [s * 0.6, base, 1.5], [s * 0.6, base + 0.06, 2.13], 0.08)
    }
    const kit = accessory('nitro', n)
    for (let j = 0; j < n; j++) {
      const x = -0.73 + j * 1.46
      part(kit, new T.CylinderGeometry(0.09, 0.09, 0.26, 24), metal(0x397cca), x, 0.226, 2.313).rotation.x =
        Math.PI / 2
      part(kit, new T.CircleGeometry(0.069, 24), black, x, 0.226, 2.45)
    }
  }
  if (forTraffic) return { root, body, extras, paintwork }
  for (const { group } of extras) weld(group)
  const fire = new T.Group()
  body.add(fire)
  const blue = new T.MeshBasicMaterial({
    color: 0x63cfff,
    transparent: true,
    opacity: 0.83,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  for (const s of [-1, 1]) {
    part(fire, new T.ConeGeometry(0.126, 0.92, 12), blue, s * 0.73, 0.222, 2.88).rotation.x = Math.PI / 2
  }
  fire.visible = false
  const finish = paintSurface(spec, [paintwork])
  const kit = bodyKit(spec, body, wheels, belt, nose + 0.074)
  const wingColor = metal(spec.color),
    kitColor = metal(spec.color)
  for (const { group, key } of extras)
    for (const m of group.children)
      if (m.material === paintwork || m.material === black) m.material = key === 'wing' ? wingColor : kitColor
  let ride = 0,
    lightColor = lampColors[0]
  let style = -1
  function customize(build, look) {
    const colors = look?.colors ?? {},
      base = parts.body[1 + build.body][2] ?? spec.color
    finish.apply(look, base)
    const main = colors.body ?? base
    wingColor.color.set(colors.wing ?? (build.wing === 2 ? 0x171b23 : main))
    kitColor.color.set(colors.kit ?? main)
    alloy.color.set(colors.rims ?? parts.metal[1 + build.metal][2])
    kit(build, colors, main)
    windows.opacity = [0.63, 0.8, 0.93][build.tint ?? 0]
    ride = (build.stance ?? 0) * 0.025
    lightColor = lampColors[build.lights ?? 0]
    headlights.color.setHex(lightColor)
    for (const beam of beams) beam.material.color.setHex(lightColor)
    for (const { group, key, n } of extras) group.visible = build[key] === n
    if (style === build.wheels) return
    style = build.wheels
    const wheel = (wheelModels[style] ??= tire(style))
    for (const hub of wheels) {
      hub.clear()
      const m = wheel.clone()
      m.children.forEach((piece) => {
        if (piece.material === rim) piece.material = alloy
      })
      m.scale.z = 4.6 / spec.length
      hub.add(m)
    }
  }
  const panel = body.children.find((m) => m.material === paintwork).geometry.attributes.position
  const original = panel.array.slice()
  const scratches = new T.Group(),
    scuffs = new T.Group(),
    noseChips = new T.Group()
  for (const side of [-1, 1])
    for (let i = 0; i < 6; i++) {
      const y = 0.42 + i * 0.028
      rod(scratches, rim, [side * 0.991, y, 0.73], [side * 0.968, y + 0.067, 0.11 + i * 0.057], 0.013)
      rod(noseChips, rim, [side * 0.42, y, -2.337], [side * 0.79, y + 0.03, -2.318], 0.011)
      rod(scuffs, rim, [side * 0.37, y, 2.329], [side * 0.83, y - 0.045, 2.302], 0.009)
    }
  weld(scratches)
  weld(scuffs)
  weld(noseChips)
  body.add(scratches, scuffs, noseChips)
  const cracks = new T.Group()
  body.add(cracks)
  const shard = new T.LineBasicMaterial({ color: 0xddfaff, transparent: true, opacity: 0.73 })
  for (const [a, b, y0, y1] of [
    [-1.34, front, belt, high - 0.012],
    [edge + 0.02, back, belt + 0.04, high - 0.012],
  ]) {
    for (let i = 0; i < 9; i++) {
      const points = []
      for (let j = 0; j <= 4; j++) {
        const t = 0.43 + 0.075 * j * Math.sin(i * 2.39)
        points.push(
          new T.Vector3(
            0.26 + 0.07 * j * Math.cos(i * 2.39) + 0.016 * Math.sin(i * j),
            y0 + (y1 - y0) * t + 0.018,
            a + (b - a) * t,
          ),
        )
      }
      cracks.add(new T.Line(new T.BufferGeometry().setFromPoints(points), shard))
    }
  }
  const smoke = new T.Group()
  for (let i = 0; i < 7; i++)
    smoke.add(
      new T.Sprite(
        new T.SpriteMaterial({
          map: fade,
          color: 0x88868b,
          transparent: true,
          opacity: 0.6,
          depthWrite: false,
        }),
      ),
    )
  root.add(smoke)
  scratches.visible = smoke.visible = false
  let time = 0,
    previous = -1
  function damage(p) {
    const stamp = p.front + 3 * p.rear + 7 * p.sideDamage + 11 * p.damage
    if (previous === stamp) return
    previous = stamp
    for (let i = 0; i < original.length; i += 3) {
      const x = original[i],
        y = original[i + 1],
        z = original[i + 2]
      const dent = Math.max(0, Math.abs(z) - 1.75) * (z > 0 ? p.rear : p.front)
      panel.setXYZ(
        i / 3,
        x * (1 - 0.12 * p.sideDamage * Math.max(0, 1 - Math.abs(z))),
        y +
          (z < -1.32 && y > 0.54 ? p.front * 0.145 * Math.sin((z + 1.32) * -3) : 0) +
          dent * (0.2 + 0.07 * Math.cos(21 * x)),
        z - Math.sign(z) * dent * 0.3,
      )
    }
    panel.needsUpdate = true
    for (const { group, key } of extras)
      if (key === 'front' || key === 'rear') {
        group.rotation.z = p[key] * 0.13
        group.position.y = -p[key] * 0.087
      }
    scratches.visible = p.sideDamage > 0.06
    scuffs.visible = p.rear > 0.065
    noseChips.visible = p.front > 0.065
    smoke.visible = p.damage >= 0.72
    headlights.color.setHex(p.front > 0.54 ? 0x343338 : lightColor)
    beams.forEach((beam, i) => (beam.visible = p.front < (i ? 0.55 : 0.24)))
  }
  function update(p, dt) {
    time += dt
    damage(p)
    finish.soil(p.dirt)
    cracks.visible = p.damage > 0.43
    fire.visible = !!p.boost
    fire.children[1].visible = p.nitro === 2
    for (const jet of fire.children) jet.scale.y = 0.8 + 0.23 * Math.sin(time * 42)
    root.position.set(p.x, root.position.y, p.z)
    root.rotation.y = -p.yaw
    if (smoke.visible)
      smoke.children.forEach((s, i) => {
        const age = (time * 0.68 + i / 7) % 1
        s.position.set(
          0.35 * Math.sin(6 * age),
          1.02 + age * 3.35,
          -1.6 + age * Math.min(4, Math.abs(p.v) * 0.32),
        )
        s.scale.setScalar(0.86 + age * 2.12)
        s.material.opacity = 0.85 * (1 - age)
      })
    for (const wheel of wheels) {
      wheel.userData.rest ??= wheel.position.y
      wheel.position.y =
        wheel.userData.rest +
        (p.bounce ?? 0) * Math.sign(wheel.position.z) * 0.46 -
        Math.min(0.06, p.lift ?? 0)
      wheel.children[0].rotation.x -= (p.v * dt) / 0.365
      if (wheel.position.z < 0) wheel.rotation.y = -p.steer * 0.4
    }
    body.rotation.z = p.roll ?? 0
    body.rotation.x = p.pitch ?? 0
    body.position.y = T.MathUtils.damp(
      body.position.y,
      (p.bounce ?? 0) -
        ride -
        (p.spec.suspension ?? 0) * 0.017 +
        Math.sin(p.z * 1.28 + p.x) * Math.min(0.012, Math.abs(p.v) * 0.00057),
      18,
      dt,
    )
    halo.opacity = (p.brake ? 1 : 0.54) * (0.46 + 0.54 * (p.wet ?? 0))
    headlights.color.setHex(p.lit === false ? 0x686b78 : lightColor)
    for (const beam of beams) beam.material.opacity = p.lit === false ? 0 : 0.14 + 0.19 * (p.wet ?? 0)
    lamps.color.setHex(p.brake ? 0xff6542 : p.lit === false ? 0x77170e : 0xff1d0b)
  }
  return { root, update, customize }
}

// Simplified sedans, hatchbacks, vans and low-slung coupes share welded geometry.
// Bake the garage shell into a few material batches. Distant cars use the
// very same contours, glass and lamps, dropping small trim and interior parts.
const shells = new Map(),
  finishes = new Map(),
  axles = new Map()
const trimMat = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.37, roughness: 0.43 })
const lampMat = new T.MeshBasicMaterial({ vertexColors: true })
function bake(nodes, paintwork, far) {
  const buckets = [[], [], []]
  for (const m of nodes) {
    if (!m.isMesh || m.material.blending === T.AdditiveBlending) continue
    const mat = m.material
    const emissive = mat.isMeshBasicMaterial && !mat.map
    if (far && !emissive && !m.userData.shell) {
      if (mat !== paintwork && mat !== glass && m.geometry.type !== 'CylinderGeometry') continue
      if (m.position.y < 0.15 || m.geometry.type === 'TorusGeometry') continue
    }
    m.updateMatrix()
    let g = m.geometry
    if (g.type === 'RoundedBoxGeometry') {
      const { width, height, depth } = g.parameters
      g = new T.BoxGeometry(width, height, depth)
    }
    g = g.index ? g.toNonIndexed() : g.clone()
    g.applyMatrix4(m.matrix)
    const kind = mat === paintwork ? 0 : emissive ? 2 : 1
    if (kind) {
      const n = g.attributes.position.count,
        colors = new Float32Array(3 * n)
      for (let i = 0; i < n; i++) mat.color.toArray(colors, 3 * i)
      g.setAttribute('color', new T.BufferAttribute(colors, 3))
    }
    buckets[kind].push(g)
  }
  return buckets.map((list) => (list.length ? mergeGeometries(list) : null))
}
function attach(parent, batches, finish) {
  batches.forEach((g, i) => {
    if (g) part(parent, g, [finish, trimMat, lampMat][i])
  })
}
function wheelBatch(style, far) {
  const key = style + ':' + far
  if (!axles.has(key)) {
    const group = new T.Group()
    const disc = (r, w, m) =>
      (part(group, new T.CylinderGeometry(r, r, w, far ? 10 : 20), m).rotation.z = Math.PI / 2)
    disc(0.365, 0.27, rubber)
    disc(0.265, 0.282, style === 2 ? black : rim)
    if (!far) {
      disc(0.228, 0.289, black)
      const spokes = [6, 4, 9][style]
      for (let i = 0; i < spokes; i++)
        box(group, style === 2 ? metal(0x9d743e) : rim, 0, 0, 0, 0.301, 0.468, 0.033).rotation.x =
          (i * Math.PI) / spokes
      disc(0.062, 0.322, rim)
    }
    axles.set(key, bake(group.children, null, false))
  }
  return axles.get(key)
}
export function roadCar(spec, color, kit = 0, far = false) {
  const key = [spec.id, kit, far].join(':')
  if (!shells.has(key)) {
    const raw = buildCar(spec, true)
    const nodes = raw.body.children.filter((n) => n.isMesh)
    for (const a of raw.extras)
      if (a.n === (['wing', 'front', 'rear', 'skirts'].includes(a.key) ? kit : 0))
        nodes.push(...a.group.children)
    const batches = bake(nodes, raw.paintwork, far)
    if (far) {
      // Bake static wheels into the common trim batch beyond steering range.
      const trim = [batches[1]]
      for (const x of [-0.921, 0.921])
        for (const z of [-1.47, 1.48]) {
          trim.push(
            wheelBatch(kit, true)[1]
              .clone()
              .scale(1, 1, 4.6 / spec.length)
              .translate(x, 0.367, z),
          )
        }
      batches[1] = mergeGeometries(trim.filter(Boolean))
    }
    shells.set(key, { scale: raw.root.scale.clone(), batches })
  }
  if (!finishes.has(color)) finishes.set(color, metal(color, 0.53, 0.27))
  const root = new T.Group(),
    data = shells.get(key)
  root.scale.copy(data.scale)
  root.userData.lenses = [0.68, 0.64, 2.32 * root.scale.z, 0.65, 0.76, 2.34 * root.scale.z]
  attach(root, data.batches, finishes.get(color))
  for (const x of [-0.921, 0.921])
    for (const z of [-1.47, 1.48]) {
      if (far) continue
      const hub = new T.Group()
      hub.name = z < 0 ? 'frontHub' : 'rearHub'
      hub.position.set(x, 0.367, z)
      hub.scale.z = 4.6 / spec.length
      attach(hub, wheelBatch(kit, far), null)
      root.add(hub)
    }
  return root
}
export function roll(model, v, dt, steer = 0) {
  for (const hub of model.children)
    if (hub.isGroup) {
      hub.rotation.order = 'YXZ'
      hub.rotation.x -= (v * dt) / 0.365
      if (hub.name === 'frontHub') hub.rotation.y = steer
    }
}
export function patrol() {
  const model = roadCar(fleet[1], 0xf0f6ff)
  const stripe = metal(0x1260a8, 0.4, 0.4)
  const lights = []
  for (const s of [-1, 1]) {
    box(model, stripe, s * 0.934, 0.68, 0, 0.022, 0.23, 4)
    const light = new T.MeshBasicMaterial({ color: s > 0 ? 0x218eff : 0xff2727, toneMapped: false })
    box(model, light, s * 0.31, 1.58, 0, 0.61, 0.17, 0.32)
    lights.push(light)
  }
  model.flash = (t) =>
    lights.forEach((m, i) =>
      m.color.setHex(Math.sin(t * 16) > 0 === !!i ? (i ? 0x46caff : 0xff3737) : 0x202338),
    )
  return model
}
function coach(type, far) {
  const group = new T.Group()
  const [length, color, number] = {
    truck: [6.5, 0xc34023, ''],
    bus: [8.4, 0xe29d29, '7'],
    minibus: [5.7, 0xf2eed9, '14'],
    tram: [11.2, 0xce402f, '3'],
    trolley: [9.6, 0x208ab9, '1'],
  }[type]
  const skin = metal(color, 0.21, 0.47),
    shell = metal(0xece6d6, 0.18, 0.38)
  const h = type === 'minibus' ? 2.51 : 3.29,
    half = length / 2
  box(group, skin, 0, 0.81, 0, 2.38, 1.08, length, far ? 0 : 0.15)
  box(group, glass, 0, (h + 1.05) / 2, 0, 2.31, h - 1.42, length - 0.07, far ? 0 : 0.19)
  box(group, shell, 0, h - 0.23, 0, 2.39, 0.4, length - 0.1, far ? 0 : 0.12)
  if (type === 'truck') box(group, shell, 0, 2.03, 1.11, 2.48, 2.75, length - 2.03)
  for (const k of [-1, 1]) {
    box(group, red, k * 0.82, 0.8, half, 0.41, 0.26, 0.06)
    box(group, bulb, k * 0.8, 0.79, -half, 0.54, 0.19, 0.06)
    box(group, skin, k * 1.17, 1.32, 0, 0.062, 0.28, length - 0.17)
    if (!far)
      for (let z = -half + 0.25; z < half; z += 1.36)
        box(group, shell, k * 1.16, (h + 1) / 2, z, 0.06, h - 1.41, 0.11)
    for (const z of [-half + 1.38, half - 1.38]) {
      part(group, new T.CylinderGeometry(0.43, 0.43, 0.22, 14), rubber, k * 1.08, 0.43, z).rotation.z =
        Math.PI / 2
      if (!far)
        part(group, new T.CylinderGeometry(0.25, 0.25, 0.24, 14), rim, k * 1.09, 0.43, z).rotation.z =
          Math.PI / 2
    }
    if (type === 'tram' || type === 'trolley')
      box(group, black, k * 0.28, 4.59, 1.2, 0.063, 3.54, 0.063).rotation.x = 0.737
  }
  if (number) {
    const sign = new T.MeshBasicMaterial({
      map: paint(128, 64, (c) => {
        c.fillStyle = '#141922'
        c.fillRect(0, 0, 128, 64)
        c.fillStyle = '#ffba4c'
        c.font = 'bold 54px sans-serif'
        c.textAlign = 'center'
        c.fillText(number, 64, 52)
      }),
    })
    box(group, sign, 0, h - 0.49, -half, 0.91, 0.46, 0.085)
  }
  weld(group)
  group.userData.lenses = [0.8, 0.79, half, 0.82, 0.8, half]
  return group
}

export function trafficPool(scene) {
  const palette = [
    0x93321f, 0xe3cc97, 0xb7c4c6, 0x32527a, 0x739788, 0xf4a711, 0x414759, 0x985732, 0x242931, 0xd23934,
    0x6d83ad, 0xdfe2d7, 0xf3efe3, 0x537056, 0x723845, 0x556b82, 0x86725e, 0x808996, 0x535083, 0x9b4958,
    0x91bd8e, 0x582e20, 0x355d64, 0xd78d5a,
  ]
  const cache = new Map()
  function acquire(key) {
    if (!cache.has(key)) {
      const color = palette[key % palette.length]
      cache.set(key, {
        free: [],
        model:
          typeof key === 'string'
            ? coach(key.split('/')[0], key.endsWith('/1'))
            : roadCar(
                fleet[[1, 2, 4, 0, 5, 1, 7, 9, 2, 10, 6, 3][key % 12]],
                color,
                (key % palette.length) % 5 === 0 ? 1 : 0,
                key >= palette.length,
              ),
      })
    }
    const group = cache.get(key)
    const car = group.free.pop() ?? group.model.clone()
    scene.add(car)
    return car
  }
  return (cars, p, range, lead, dt = 0, quality = 1) => {
    const threshold = [34, 52, 84][quality]
    for (const car of cars) {
      const dist = Math.hypot(car.x - p.x, car.z - p.z)
      const key =
        dist >= range
          ? -1
          : car.type
            ? car.type + '/' + Number(dist > threshold + 12)
            : (car.id % palette.length) + (dist > threshold ? palette.length : 0)
      if (key !== car.lod) {
        if (car.model) {
          scene.remove(car.model)
          cache.get(car.lod).free.push(car.model)
        }
        car.lod = key
        car.model = key === -1 ? null : acquire(key)
      }
      if (car.model) {
        car.model.position.set(
          car.x + car.v * Math.sin(car.yaw) * lead,
          0,
          car.z - car.v * Math.cos(car.yaw) * lead,
        )
        alignSlope(car.model, car)
        wear(car.model, car, dist > threshold)
        if (!car.type && dist <= threshold) roll(car.model, car.v, dt)
      }
    }
  }
}
