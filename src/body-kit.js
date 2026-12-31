import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Half-track to fender, hood Y, deck Y/Z, nose and exhaust mounting planes.
// Measured in the normalized Body frame of each GLB, before suspension travel.
const mounts = {
  nsx: [0.895, 0.699, 0.92, 1.94, 2.14, 2.14, 0.47],
  mustang: [0.865, 0.9, 0.9, 1.96, 2.19, 2.21, 0.66],
  supra: [0.913, 0.799, 0.972, 1.89, 2.103, 2.19, 0.53],
  alfa155: [0.85, 0.755, 1.04, 1.83, 2.12, 2.09, 0.38],
  giulia: [0.921, 0.94, 1.03, 1.89, 2.23, 2.24, 0.56],
}
const material = (color, metalness = 0.5, roughness = 0.3) =>
  new T.MeshStandardMaterial({ color, metalness, roughness })
const dark = material(0x161b23, 0.27, 0.39),
  steel = material(0xa6abb7, 0.83, 0.21)
export const lampColors = [0xfff3d9, 0xa7ddff, 0xffae33]
export function bodyKit(spec, body, hubs, deck, hood) {
  const [width, h, top, z, nose, tail, pipe] = mounts[spec.id] ?? [0.995, hood, deck, 2.02, 2.36, 2.35, 0.73]
  // The wheel face can sit outside the nominal fender on wide-body models.
  const offsets = hubs.map((hub) => {
    const dir = Math.sign(hub.position.x)
    let outer = 0
    if (spec.local)
      hub.traverse((m) => {
        if (!m.isMesh) return
        m.geometry.computeBoundingBox()
        const box = m.geometry.boundingBox
        outer = Math.max(outer, dir > 0 ? box.max.x : -box.min.x)
      })
    return dir * (outer + 0.005)
  })
  const floor = spec.id === 'mustang' ? 0.282 : spec.id === 'nsx' ? 0.197 : 0.17
  const sporty = spec.height < 1.32
  const paint = material(spec.color),
    wing = material(spec.color),
    alloy = material(0x999999)
  let prev = ''
  const groups = []
  function make(parent, build) {
    const parts = new Map(),
      tmp = new T.Object3D()
    function shape(g, m, x, y, z, rx = 0, ry = 0, rz = 0) {
      tmp.position.set(x, y, z)
      tmp.rotation.set(rx, ry, rz)
      tmp.updateMatrix()
      if (!parts.has(m)) parts.set(m, [])
      const mesh = g.index ? g.toNonIndexed() : g
      mesh.applyMatrix4(tmp.matrix)
      parts.get(m).push(mesh)
    }
    const box = (m, x, y, z, a, b, c, ...r) =>
      shape(new RoundedBoxGeometry(a, b, c, 1, 0.012), m, x, y, z, ...r)
    build(shape, box)
    for (const [m, list] of parts) {
      const piece = new T.Mesh(mergeGeometries(list), m)
      parent.add(piece)
      groups.push(piece)
    }
  }
  return (b, colors, base) => {
    paint.color.set(colors.kit ?? base)
    wing.color.set(colors.wing ?? base)
    alloy.color.set(colors.rims ?? 0xbfc4c9)
    const stamp = [
      b.hood,
      b.arches,
      b.grille,
      b.pipes,
      b.trim,
      b.wing,
      b.front,
      b.rear,
      b.skirts,
      b.wheels,
    ].join('/')
    if (prev === stamp) return
    prev = stamp
    for (const g of groups) {
      g.removeFromParent()
      g.geometry.dispose()
    }
    groups.length = 0
    make(body, (shape, box) => {
      const cap = spec.id === 'nsx' ? -0.05 : 0
      if (b.hood === 1)
        for (const s of [-1, 1])
          for (let i = 0; i < 5; i++)
            box(dark, s * 0.38, h + i * 0.009, -1.62 + i * 0.071, 0.27, 0.025, 0.059, 0.22)
      if (b.hood === 2) {
        box(paint, 0, h + 0.062, -1.47, 0.66, 0.126, 0.52, -0.088)
        box(dark, 0, h + 0.084, -1.733, 0.56, 0.056, 0.03)
      }
      if (b.grille) {
        const y = spec.id === 'mustang' ? 0.59 : 0.344 + cap
        const w = spec.id === 'giulia' ? 0.42 : 0.91
        box(dark, 0, y, -nose, w, 0.172, 0.074)
        if (b.grille === 1)
          for (let k = -2; k <= 2; k++) box(steel, 0, y + k * 0.03, -nose - 0.04, w, 0.009, 0.012)
        else for (let k = -7; k <= 7; k++) box(steel, (k * w) / 16, y, -nose - 0.04, 0.012, 0.16, 0.012)
      }
      if (b.trim === 1) shape(new T.TorusGeometry(0.065, 0.012, 8, 24), paint, 0.46, 0.262, -nose - 0.03)
      for (const s of [-1, 1]) {
        if (b.trim === 2)
          for (let j = 0; j < 2; j++)
            box(dark, s * width, 0.27 + j * 0.079, -nose + 0.19, 0.185, 0.021, 0.34, 0.19, -s * 0.2)
        if (b.pipes)
          for (let i = 0; i < b.pipes; i++) {
            const x = s * (pipe - i * 0.148)
            shape(new T.CylinderGeometry(0.072, 0.066, 0.36, 20), steel, x, 0.205, tail - 0.073, Math.PI / 2)
            shape(new T.CircleGeometry(0.058, 20), dark, x, 0.205, tail + 0.109)
          }
        if (!spec.local) continue
        if (b.skirts)
          box(
            b.skirts === 2 ? dark : paint,
            s * width,
            0.134,
            -0.02,
            0.108,
            0.096 + b.skirts * 0.028,
            Math.abs(hubs[2].position.z - hubs[0].position.z) - 0.67,
          )
        if (b.front) box(paint, s * (width - 0.108), 0.215, -nose + 0.125, 0.19, 0.15, 0.46, 0, 0.19 * s)
        if (b.rear)
          box(paint, s * (width - 0.165), floor + 0.038, tail - 0.178, 0.205, 0.152, 0.39, 0, -0.29 * s)
        if (b.wing === 1) box(wing, s * width * 0.69, top - 0.084, z, 0.078, 0.208, 0.122, 0.18)
        if (b.wing === 2) {
          box(dark, s * width * 0.64, top + 0.08, z, 0.052, 0.52, 0.105, 0.27)
          box(wing, s * (width + 0.04), top + 0.315, z, 0.042, 0.21, 0.39, 0.06)
        }
      }
      if (b.arches)
        for (const hub of hubs) {
          const r = hub.position.y + 0.04,
            s = Math.sign(hub.position.x)
          const path = new T.CatmullRomCurve3(
            Array.from({ length: 15 }, (_, j) => {
              const a = 0.1 + ((Math.PI - 0.2) * j) / 14
              return new T.Vector3(
                (width - 0.009) * s,
                hub.position.y + r * Math.sin(a),
                hub.position.z + r * Math.cos(a),
              )
            }),
          )
          shape(new T.TubeGeometry(path, 24, b.arches === 2 ? 0.066 : 0.032, 8, false), paint, 0, 0, 0)
        }
      if (!spec.local) return
      if (b.wing)
        box(
          wing,
          0,
          top + (b.wing === 2 ? 0.328 : 0.02),
          z,
          width * (b.wing === 1 ? 1.77 : 2.08),
          0.067,
          b.wing === 1 ? 0.146 : 0.27,
          sporty ? 0.11 : 0.03,
        )
      if (b.front)
        box(
          b.front === 2 ? dark : paint,
          0,
          0.127,
          -nose + 0.046,
          width * 2 + 0.03,
          0.075,
          0.22 + b.front * 0.083,
        )
      if (b.rear) {
        const valance = new RoundedBoxGeometry(width * 1.84, 0.132, 0.304, 5, 0.048)
        const pos = valance.attributes.position
        for (let i = 0; i < pos.count; i++) pos.setZ(i, pos.getZ(i) - 0.185 * (pos.getX(i) / width) ** 2)
        valance.computeVertexNormals()
        shape(valance, paint, 0, floor - 0.024, tail - 0.073)
        for (let j = -b.rear; j <= b.rear; j++)
          box(dark, j * 0.195, floor - 0.032, tail - 0.04, 0.026, 0.172, 0.29, 0.12)
      }
    })
    if (spec.local && b.wheels)
      for (const hub of hubs)
        make(hub, (shape, box) => {
          const x = offsets[hubs.indexOf(hub)]
          const r = hub.position.y * 0.674
          shape(new T.CylinderGeometry(r, r, 0.017, 32), dark, x, 0, 0, 0, 0, Math.PI / 2)
          for (let i = 0; i < (b.wheels === 1 ? 5 : 12); i++) {
            const a = (i * Math.PI * 2) / (b.wheels === 1 ? 5 : 12)
            box(
              alloy,
              x + Math.sign(x) * 0.016,
              r * 0.48 * Math.cos(a),
              r * 0.48 * Math.sin(a),
              0.024,
              r,
              0.036,
              a + b.wheels * 0.095,
            )
          }
          shape(new T.TorusGeometry(r, 0.012, 6, 30), alloy, x, 0, 0, 0, Math.PI / 2)
        })
  }
}
