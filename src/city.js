import { diagonals, quay, arch, closest, elevation } from './roads.js'
import { outskirts } from './outskirts.js'
import * as T from 'three'
import { roadsX, roadsZ, width, green, Obstacles, randomSeed } from './drive.js'
import { asphalt, facade, haze, sign, maple } from './textures.js'

const crown = new T.IcosahedronGeometry(1, 0)
// Keep leaf detail continuous across adjoining facets using spherical UVs.
const uv = crown.attributes.uv
for (let i = 0; i < uv.count; i++) {
  uv.setXY(i, 0.032 + uv.getX(i) * 0.253, 0.39 + uv.getY(i) * 0.49)
}
const details = new T.MeshLambertMaterial()
const leaf = maple()
const block = new T.BoxGeometry()
const post = new T.CylinderGeometry(0.42, 0.55, 1, 7)
const roof = new T.ConeGeometry(0.68, 1, 8)
const dome = new T.SphereGeometry(0.5, 16, 10)
const flat = new T.PlaneGeometry()
const lit = new T.MeshLambertMaterial()
// Draw paint after the translucent wet surface, with a bias against z-fighting.
const markings = new T.MeshLambertMaterial({
  transparent: true,
  opacity: 0.91,
  polygonOffset: true,
  polygonOffsetFactor: -1,
  polygonOffsetUnits: -1,
})
const bright = new T.MeshBasicMaterial()
const iron = 0x32353a
const cream = 0xf0dda9

// Static scenery shares draw calls. Chunk bounds also cull distant instances.
function batches() {
  const groups = new Map(),
    dummy = new T.Object3D()
  function add(shape, material, color, x, y, z, w, h, d, ry = 0, rx = 0, rz = 0) {
    const cell = shape === leaf ? 46 : material.userData.shared ? 310 : 135
    const key = [Math.floor(x / cell), Math.floor(z / cell), shape.id, material.id].join('/')
    if (!groups.has(key)) groups.set(key, { shape, material, items: [] })
    dummy.position.set(x, y, z)
    dummy.scale.set(w, h, d)
    dummy.rotation.set(rx, ry, rz, 'YXZ')
    dummy.updateMatrix()
    groups.get(key).items.push([dummy.matrix.clone(), new T.Color(color)])
  }
  function finish() {
    const chunks = []
    for (const { shape, material, items } of groups.values()) {
      const mesh = new T.InstancedMesh(shape, material, items.length)
      items.forEach(([m, c], i) => {
        mesh.setMatrixAt(i, m)
        mesh.setColorAt(i, c)
      })
      mesh.castShadow =
        shape !== crown &&
        material.isMeshLambertMaterial &&
        material !== details &&
        shape !== flat &&
        shape !== leaf
      mesh.receiveShadow = material.isMeshLambertMaterial && shape !== leaf
      if (shape === leaf) mesh.userData.range = 34
      else if (shape === crown) mesh.userData.range = 87
      else if (material.userData.detail) mesh.userData.range = 56
      else if (material === details || shape === post || material === bright) mesh.userData.range = 125
      else if (material === markings) mesh.userData.range = 155
      mesh.computeBoundingSphere()
      mesh.matrixAutoUpdate = mesh.matrixWorldAutoUpdate = false
      chunks.push(mesh)
    }
    groups.clear()
    return chunks
  }
  return { add, finish }
}

export function buildCity(scene, trees, sky) {
  const world = new Obstacles(),
    rand = randomSeed(504)
  const { add, finish } = batches()
  world.alleys = []
  const box = (...args) => add(block, lit, ...args)
  const pole = (...args) => add(post, lit, ...args)
  const detail = (...args) => add(block, details, ...args)
  const signalsByAxis = [0, 1].map(() => [new T.MeshBasicMaterial(), new T.MeshBasicMaterial()])
  for (const light of signalsByAxis.flat()) light.userData.shared = true
  function signals(t) {
    signalsByAxis.forEach(([stop, go], axis) => {
      const free = green(axis === 0, t)
      stop.color.setHex(free ? 0x410a0a : 0xff2b10)
      go.color.setHex(free ? 0x40ff8e : 0x072511)
    })
  }
  const routeSign = new T.MeshBasicMaterial({ map: sign('СМОЛЕНСК', '#125681') })
  const schedule = new T.MeshBasicMaterial({ map: sign('  А   7   14  ', '#106ca0') })
  const glow = new T.MeshBasicMaterial({
    map: haze(),
    transparent: true,
    opacity: 0.55,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  const shadow = new T.MeshBasicMaterial({ map: haze(), transparent: true, opacity: 0.75, depthWrite: false })
  shadow.userData.detail = true
  const walls = facade()
  const signs = ['КОФЕ', 'КНИГИ', 'АПТЕКА', 'ПЕКАРНЯ', 'ЦВЕТЫ', 'ОТЕЛЬ'].map(
    (title, i) => new T.MeshBasicMaterial({ map: sign(title, ['#683129', '#20435c', '#216246'][i % 3]) }),
  )
  for (const material of [routeSign, schedule, ...signs]) material.userData.shared = true
  const groundMap = asphalt()
  const road = new T.Mesh(
    new T.PlaneGeometry(1152, 1152),
    new T.MeshPhongMaterial({
      map: groundMap,
      bumpMap: groundMap,
      bumpScale: 0.035,
      specular: 0x777777,
      shininess: 28,
      envMap: sky,
      combine: T.MixOperation,
      reflectivity: 0.115,
    }),
  )
  road.material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <map_fragment>',
        `
    #include <map_fragment>
    vec3 patchColor=texture2D(map,vMapUv.yx*.179+vec2(.1,.24)).rgb;
    diffuseColor.rgb=mix(diffuseColor.rgb,patchColor,.24);
    float seal=smoothstep(.04,.11,patchColor.g);
    diffuseColor.rgb*=.79+.26*seal;
    `,
      )
      .replace(
        '#include <specularmap_fragment>',
        `
    #include <specularmap_fragment>
    specularStrength *= .45+1.25*(1.-seal);
    `,
      )
  }
  road.rotation.x = -Math.PI / 2
  road.receiveShadow = true
  scene.add(road)
  const leaves = [0xd37925, 0xb85912, 0xffbb39, 0x914b24]
  const forest = new T.MeshBasicMaterial({ map: trees, alphaTest: 0.47, side: T.DoubleSide })
  const foliage = new T.MeshLambertMaterial({ map: trees, alphaTest: 0.5 })
  const species = [0, 1, 2].map((i) => {
    const g = flat.clone(),
      uv = g.attributes.uv
    const edges = [0, 0.333, 0.63, 1]
    for (let n = 0; n < uv.count; n++) uv.setX(n, edges[i] + uv.getX(n) * (edges[i + 1] - edges[i]))
    return g
  })
  const amber = new T.MeshBasicMaterial({
    map: haze(),
    transparent: true,
    opacity: 0.5,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  const streak = amber.clone()
  streak.userData.detail = true
  function streetLight(day, wet, reflections) {
    const night = 1 - T.MathUtils.smoothstep(day, 0.14, 0.76)
    streak.opacity = reflections ? (0.24 + 0.65 * night) * wet : 0
    streak.visible = streak.opacity > 0.015
    bright.color.setScalar(0.76 + 0.24 * night)

    amber.opacity = 0.12 + 0.52 * night
    glow.opacity = 0.22 + 0.59 * night
    road.material.reflectivity = reflections ? 0.04 + 0.029 * day + wet * 0.17 : 0
    road.material.color.setScalar(1 - 0.24 * wet)
    road.material.shininess = 28 + 38 * wet
  }
  function tree(x, z, h = 9 + rand() * 7) {
    const k = Math.floor(rand() * 3)
    const w = h * [0.57, 0.48, 0.59][k]
    const angle = rand() * Math.PI
    for (const a of [angle, angle + Math.PI / 2]) {
      add(species[k], forest, 0xffebdc, x, h / 2, z, w, h, 1, a)
    }
    if (k !== 1) {
      add(post, details, 0x48322a, x, 1.52, z, 0.35, 3.04, 0.35)
      for (let m = 0; m < 3; m++) {
        const a = angle + m * 2.094
        add(
          crown,
          foliage,
          k === 0 ? [0xffedc4, 0xffc096, 0xffb49b][m] : [0xff7261, 0xffa293, 0xff9689][m],
          x + w * 0.135 * Math.sin(a),
          h * (0.52 + m * 0.112),
          z + w * 0.135 * Math.cos(a),
          w * 0.173,
          h * 0.133,
          w * 0.174,
          a,
        )
      }
    }
    add(flat, shadow, 0, x, 0.156, z, w, w, 1, 0, -Math.PI / 2)
    world.add(x, z, 0.44, 0.44)
    for (let i = 0; i < 6; i++) {
      const size = 0.06 + rand() * 0.16
      add(
        leaf,
        lit,
        leaves[i % 4],
        x + rand() * 8 - 4,
        0.16,
        z + rand() * 8 - 4,
        size,
        size * 0.9,
        1,
        rand() * 6,
        -Math.PI / 2,
      )
    }
  }

  const place = add
  function lightPool(x, z, axis, col) {
    const y = elevation(x, z) + 0.082
    const rx = -Math.PI / 2 + Math.atan((elevation(x, z - 2) - elevation(x, z + 2)) / 4)
    const rz = Math.atan((elevation(x + 2, z) - elevation(x - 2, z)) / 4)
    const slope = new T.Euler().setFromRotationMatrix(
      new T.Matrix4().makeRotationZ(rz).multiply(new T.Matrix4().makeRotationX(rx)),
      'YXZ',
    )
    const stamp = (mat, w, d) =>
      add(flat, mat, col, x, y, z, axis ? d : w, axis ? w : d, 1, slope.y, slope.x, slope.z)
    stamp(amber, 11, 15)
    stamp(streak, 1.32, 14)
  }
  function lamp(x, z, axis, side) {
    const y = elevation(x, z)
    const add = (shape, m, c, u, h, v, ...rest) => place(shape, m, c, u, h + y, v, ...rest)
    const box = (...args) => add(block, lit, ...args),
      pole = (...args) => add(post, lit, ...args),
      detail = (...args) => add(block, details, ...args)
    const dx = axis ? 0 : -side,
      dz = axis ? -side : 0
    pole(iron, x, 4.2, z, 0.17, 8.4, 0.17)
    pole(iron, x, 0.68, z, 0.32, 1.36, 0.32)
    pole(0xac9f87, x, 1.39, z, 0.33, 0.13, 0.33)
    box(iron, x + dx * 1.1, 8.4, z + dz * 1.1, axis ? 0.11 : 2.4, 0.12, axis ? 2.4 : 0.11)
    const lx = x + dx * 2.15,
      lz = z + dz * 2.15
    box(iron, lx, 8.37, lz, axis ? 0.49 : 1, 0.25, axis ? 1 : 0.49)
    add(block, bright, 0xffebc2, lx, 8.22, lz, axis ? 0.43 : 0.94, 0.09, axis ? 0.94 : 0.43)
    for (let j = 0; j < 2; j++) add(flat, glow, 0xffac47, lx, 8.13, lz, 3.8, 3.8, 1, (j * Math.PI) / 2)
    detail(
      iron,
      x + dx * 0.71,
      7.92,
      z + dz * 0.71,
      axis ? 0.11 : 1.75,
      0.09,
      axis ? 1.75 : 0.11,
      0,
      axis ? side * 0.57 : 0,
      axis ? 0 : -side * 0.57,
    )
    detail(0x887558, x, 0.35, z, 0.45, 0.6, 0.45)
    lightPool(lx, lz, axis, 0xffac55)
    world.add(x, z, 0.26, 0.26)
  }
  glow.side = T.DoubleSide
  glow.forceSinglePass = true

  // Axis 0 runs north to south, axis 1 runs west to east.
  // Build arched decks on the same height curve used for suspension and GPS gates.
  function bridge(x) {
    const w = width(x),
      half = w / 2
    const shape = new T.PlaneGeometry(w + 3.6, 64, 1, 32)
    const { position, uv } = shape.attributes
    for (let i = 0; i < position.count; i++) {
      position.setZ(i, arch(quay - position.getY(i)) + 0.006)
      uv.setXY(i, (uv.getX(i) * (w + 3.6)) / 1152, (uv.getY(i) * 64) / 1152)
    }
    shape.computeVertexNormals()
    const deck = new T.Mesh(shape, road.material)
    deck.rotation.x = -Math.PI / 2
    deck.position.set(x, 0, quay)
    deck.receiveShadow = true
    scene.add(deck)
    for (const side of [-1, 1]) {
      const a = x + side * (half + 1.53)
      world.add(a, quay, 0.41, 64)
      for (let t = -30; t < 32; t += 4) {
        const z = quay + t,
          h = arch(z),
          r = Math.atan((arch(z - 2) - arch(z + 2)) / 4)
        pole(iron, a, h + 0.59, z, 0.16, 1.27, 0.16)
        box(iron, a, h + 1.14, z, 0.18, 0.16, 4.1, 0, r)
        box(0x998e81, a, h - 0.89, z, 0.5, 2.4, 4.08, 0, r)
        for (const offset of [0.15, half - 0.39])
          detail(cream, x + side * offset, h + 0.039, z, 0.13, 0.021, 4.04, 0, r)
        if (t % 8 === -2 || t % 8 === 6) add(block, bright, 0xffcb76, a, h + 1.27, z, 0.2, 0.13, 0.2)
      }
    }
  }
  const spans = new T.MeshPhongMaterial({
    color: 0x37536b,
    envMap: sky,
    reflectivity: 0.42,
    combine: T.MixOperation,
    shininess: 85,
    bumpMap: groundMap,
    bumpScale: 0.18,
  })
  for (const x of roadsX) bridge(x)
  function embankment(i, x, w) {
    const span = w - 3.1
    add(block, spans, 0xaccfe8, x, 0.014, quay, span, 0.06, 44)
    world.add(x, quay, span, 44)
    for (const side of [-1, 1]) {
      const a = quay + side * 22.2
      box(0x998f82, x, 0.12, a + side * 12.7, w - 3, 0.23, 25.4)
      box(0xbab5a6, x, 0.4, a, span, 0.65, 0.55)
      box(iron, x, 1.22, a, span, 0.13, 0.17)
      for (let u = -span / 2 + 1; u < span / 2; u += 3) detail(iron, x + u, 0.95, a, 0.11, 0.73, 0.11)
      for (let u = -span / 2 + 11; u < span / 2 - 9; u += 23) {
        const px = x + u
        pole(iron, px, 2.4, a + side * 1.6, 0.18, 4.8, 0.18)
        add(dome, bright, 0xffdf96, px, 4.94, a + side * 1.6, 0.67, 0.91, 0.67)
        add(flat, glow, 0xffba57, px, 4.94, a + side * 1.6, 3, 3, 1)
        add(flat, amber, 0xffab48, px, 0.066, a - side * 7, 2.6, 14, 1, 0, -Math.PI / 2)
        world.add(px, a + side * 1.6, 0.28, 0.28)
        if (side < 0 || i !== 4) tree(px + 3, a + side * 13, 8 + rand() * 5)
        detail(0x874329, px + 5, 0.67, a + side * 3, 3.8, 0.21, 0.65)
        for (const d of [4, 6]) detail(iron, px + d, 0.44, a + side * 3, 0.22, 0.46, 0.54)
      }
    }
    if (i === 4) fort(x, quay + 36, w - 32)
    if (i === 2 || i === 5) {
      box(iron, x, 0.55, quay + 14, 21, 1.02, 6)
      box(cream, x, 1.69, quay + 14, 17, 1.31, 5.4)
      box(0x226281, x, 2.62, quay + 14, 18, 0.59, 5.9)
      for (let u = -7; u <= 7; u += 2)
        for (const d of [-1, 1])
          add(block, bright, 0xffce81, x + u, 1.84, quay + 14 + d * 2.73, 1.48, 0.67, 0.08)
    }
  }
  const shortcuts = diagonals.map(([[a, c], [b, d]]) => ({
    a,
    b,
    c,
    d,
    w: 11,
    length: Math.hypot(a - b, c - d),
  }))
  const onShortcut = (x, z) => closest(x, z, shortcuts).dist < 6.4
  function street(axis, n, start, end) {
    const crossing = !axis && start === -415
    const a = start + width(start) / 2,
      b = end - width(end) / 2,
      len = b - a,
      mid = (b + a) / 2,
      half = width(n) / 2
    const coord = (u, v) => (axis ? [v, n + u] : [n + u, v])
    function line(u, v, w, d, color = 0xccc6b3, y = 0.014) {
      const [x, z] = coord(u, v)
      if (crossing && Math.abs(z - quay) < 32) return
      add(flat, markings, color, x, y, z, axis ? d : w, axis ? w : d, 1, 0, -Math.PI / 2)
    }
    for (const side of [-1, 1]) {
      line(side * (half - 0.48), mid, 0.15, len)
      line(side * 0.17, mid, 0.13, len - 12, 0xe8cb8c)
      if (half > 8) for (let v = a + 9; v < b - 7; v += 8) line(side * 5.25, v, 0.17, 3.5)
      const count = Math.ceil(len / 36)
      for (let j = 0; j < count; j++) {
        const [px, pz] = coord(side * (half + 1.25), a + ((j + 0.5) * len) / count)
        if (!onShortcut(px, pz)) lamp(px, pz, axis, side)
      }
      for (let v = a + 7; v < b - 4; v += 10 + rand() * 4) {
        if (
          (!crossing || Math.abs(v - mid) > 34) &&
          !onShortcut(...coord(side * (half + 3), v)) &&
          Math.abs(v - mid) > 6 &&
          !(n === 0 && !axis && v > 45 && v < 61)
        )
          tree(...coord(side * (half + 3 + rand() * 1.8), v))
      }
      // Benches, bus shelters and route boards sit between the tree rows.
      if (crossing) continue
      if (half > 8 && side > 0) {
        const [px, pz] = coord(side * (half + 2.9), mid)
        const prop = (color, off, y, v, w, h, d) =>
          detail(color, px + (axis ? v : off), y, pz + (axis ? off : v), axis ? d : w, h, axis ? w : d)
        for (const v of [-2.7, 2.7]) prop(iron, 0.79, 1.55, v, 0.14, 3, 0.14)
        prop(0x253947, 0.92, 1.55, 0, 0.11, 2.76, 5.48)
        prop(0x273546, 0, 3.06, 0, 2.6, 0.24, 6.38)
        prop(0x9e6038, 0.34, 0.69, 0, 0.72, 0.16, 4.78)
        prop(iron, 0.34, 0.4, 0, 0.38, 0.55, 4.7)
        add(block, bright, 0xffebae, px, 2.92, pz, axis ? 5.4 : 0.24, 0.08, axis ? 0.24 : 5.4)
        add(block, schedule, 0xffffff, px, 3.52, pz, 3.4, 0.74, 0.15, axis ? Math.PI : -Math.PI / 2)
        world.add(px, pz, axis ? 5.55 : 2, axis ? 2 : 5.55, true)
      } else if (!axis) {
        const [px, pz] = coord(side * (half + 1.85), mid)
        detail(0x975425, px, 0.65, pz, 0.56, 0.11, 2.6)
        detail(0xa3673b, px + side * 0.26, 0.99, pz, 0.11, 0.46, 2.6)
        for (const off of [-1, 1]) detail(iron, px, 0.36, pz + off, 0.36, 0.53, 0.12)
        world.add(px, pz, 0.6, 2.6)
      }
      if (half > 8) {
        const [x, z] = coord(side * 3, mid)
        box(iron, x, 7.3, z, axis ? end - start : 0.032, 0.034, axis ? 0.032 : end - start)
        for (let v = a + 12; v < b; v += 30) {
          const [px, pz] = coord(0, v)
          if (side === 1)
            box(iron, px, 7.35, pz, axis ? 0.03 : 2 * half + 3, 0.03, axis ? 2 * half + 3 : 0.03)
        }
      }
      for (let j = 0; j < len * 0.93; j++) {
        const size = 0.07 + rand() * 0.21
        const u = half - 0.22 - Math.pow(rand(), 3) * half
        const [x, z] = coord(side * u, a + rand() * len)
        add(leaf, lit, leaves[j % 4], x, 0.026, z, size, size, 1, j * 2.7, -Math.PI / 2)
      }
    }
    for (const v of [a + 3, b - 3]) {
      for (const lane of half > 8 ? [2.67, 7.6] : [2.8]) {
        const direction = v < mid ? 1 : -1
        const base = v + direction * 11,
          offset = direction * lane * (axis ? 1 : -1)
        line(offset, base, 0.2, 3)
        for (const s of [-1, 1]) {
          const [x, z] = coord(offset + s * 0.35, base - direction * 1.14)
          add(
            flat,
            markings,
            0xe2dfd2,
            x,
            0.02,
            z,
            0.18,
            1.15,
            1,
            (axis ? Math.PI / 2 : 0) + (axis ? -1 : 1) * s * direction * 0.69,
            -Math.PI / 2,
          )
        }
      }
      for (let u = -half + 1; u < half - 0.6; u += 1.1) line(u, v, 0.54, 3.25)
      const side = (v < mid ? -1 : 1) * (axis ? -1 : 1)
      const [sx, sz] = coord(side * (half + 0.74), v + (v < mid ? 2 : -2))
      if (onShortcut(sx, sz)) continue
      pole(iron, sx, 2.12, sz, 0.148, 4.2, 0.148)
      detail(iron, sx, 4.25, sz, axis ? 0.41 : 0.66, 1.38, axis ? 0.66 : 0.41)
      for (let k = 0; k < 2; k++) {
        add(
          block,
          signalsByAxis[axis][k],
          0xffffff,
          sx,
          4.54 - k * 0.6,
          sz,
          axis ? 0.44 : 0.42,
          0.42,
          axis ? 0.42 : 0.44,
        )
      }
      if (half > 8 && v > mid) {
        const [tx, tz] = coord(side * (half + 1.94), v - 12)
        pole(iron, tx, 2.55, tz, 0.135, 5, 0.135)
        add(block, routeSign, 0xffffff, tx, 4.54, tz, 3.95, 0.89, 0.142, axis ? Math.PI / 2 : 0)
        world.add(tx, tz, 0.16, 0.16)
      }
      world.add(sx, sz, 0.18, 0.18)
      const [x, z] = coord(side * (half + 1), v)
      pole(iron, x, 1.65, z, 0.09, 3.3, 0.09)
      box(0xe5e1cd, x, 3, z, axis ? 0.15 : 0.85, 0.85, axis ? 0.85 : 0.15)
      box(0x204b88, x, 3, z, axis ? 0.16 : 0.72, 0.72, axis ? 0.72 : 0.16)
      box(cream, x, 3, z, axis ? 0.18 : 0.3, 0.32, axis ? 0.32 : 0.3)
      world.add(x, z, 0.14, 0.14)
    }
  }
  for (const n of roadsX) for (let i = 0; i < 8; i++) street(0, n, roadsZ[i], roadsZ[i + 1])
  for (const n of roadsZ) for (let i = 0; i < 8; i++) street(1, n, roadsX[i], roadsX[i + 1])

  function house(x, z, w, d, floors, palette, front) {
    if (floors < 6) {
      for (const sx of [-1, 1])
        for (const sz of [-1, 1]) pole(cream, x + sx * w * 0.497, 2, z + sz * d * 0.497, 0.75, 4, 0.75)
      for (let j = 1; j < floors; j++) detail(cream, x, j * 3.3 + 0.38, z, w + 0.33, 0.12, d + 0.33)
    }
    const h = floors * 3.3,
      wall = palette[Math.floor(rand() * palette.length)]
    add(block, walls, wall, x, h / 2 + 0.24, z, w, h, d)
    world.add(x, z, w, d, true)
    box(0x615d58, x, 0.5, z, w + 0.27, 1, d + 0.27)
    box(0x494950, x, h + 0.68, z, w + 0.92, 0.54, d + 0.92)
    box(0xdacdbb, x, h + 0.23, z, w + 0.65, 0.32, d + 0.65)
    box(0xb5a798, x, 3.5, z, w + 0.58, 0.32, d + 0.58)
    box(0x756d68, x - w * 0.2, h + 1.21, z, 3, 1.4, 2)
    pole(iron, x + w * 0.25, h + 1.7, z, 0.45, 2.4, 0.45)
    if (floors <= 5) {
      for (const side of [-1, 1]) {
        box(0x554f4b, x, h + 1.33, z + side * d * 0.24, w + 0.86, 0.38, d * 0.54, 0, side * 0.23)
        for (const zz of [z - d / 2, z + d / 2])
          box(0xdac5ac, x + side * (w / 2 - 0.28), h / 2, zz, 0.64, h, 0.34)
      }
    } else {
      for (let i = 0; i < Math.floor(w / 11); i++)
        for (let j = 1; j < floors; j++) {
          const bx = x - w / 2 + 5.5 + i * 11
          box(0x9e9a91, bx, j * 3.3 + 0.68, z + d / 2 + 0.54, 3.7, 1, 1.42)
          box(iron, bx, j * 3.3 + 1.2, z + d / 2 + 1.21, 3.7, 0.1, 0.09)
        }
    }
    const signX = front === 0 ? x : x + front * (w / 2 + 0.18)
    const signZ = front === 0 ? z + d / 2 + 0.18 : z
    box(0x282e36, signX, 1.53, signZ, front ? 0.36 : 3.3, 3, front ? 3.3 : 0.36)
    const facing = front || 1
    for (const direction of [-1, 1]) {
      const u = direction * 4.65
      const wx = signX + (front ? 0 : u),
        wz = signZ + (front ? u : 0)
      detail(0x202c38, wx, 1.68, wz, front ? 0.39 : 4.7, 2.62, front ? 4.7 : 0.39)
      for (const off of [-1.03, 1.03]) {
        add(
          block,
          bright,
          wall,
          wx + (front ? facing * 0.2 : off),
          1.75,
          wz + (front ? off : 0.2),
          front ? 0.055 : 1.91,
          2.07,
          front ? 1.91 : 0.055,
        )
      }
      detail(
        [0x6a2c2d, 0x165553, 0x233d57][floors % 3],
        wx,
        2.96,
        wz,
        front ? 1.55 : 4.89,
        0.25,
        front ? 4.89 : 1.55,
      )
      add(flat, amber, 0xff9239, wx, 0.146, wz, 7, 7, 1, 0, -Math.PI / 2)
    }
    const shop = signs[Math.floor(rand() * signs.length)]
    add(block, shop, 0xffffff, signX, 3.3, signZ, 5.6, 1, 0.65, (front * Math.PI) / 2)
    add(flat, shadow, 0, x, 0.147, z, w * 1.8, d * 2, 1, 0, -Math.PI / 2)
  }

  function cathedral(x, z) {
    // Retaining walls and steps of Cathedral Hill.
    for (let h = 0; h < 5; h++)
      box(h % 2 ? 0x687342 : 0xac9776, x, h * 1.3 + 0.68, z, 55 - h * 3, 1.36, 51 - h * 3)
    world.add(x, z, 55, 51, true)
    for (let k = 0; k < 23; k++) box(cream, x, 6.45 - k * 0.276, z - 19 - k * 0.6, 10, 0.34, 0.7)
    world.add(x, z - 28, 10, 10)
    buildCathedral(x, z, (shape, material, col, u, h, v, ...dim) =>
      add(shape, material, col, u, h + 6.5, v, ...dim),
    )
  }
  function buildCathedral(x, z, add) {
    const box = (...args) => add(block, lit, ...args),
      pole = (...args) => add(post, lit, ...args)
    const jade = 0x438083,
      gold = 0xf7b546
    world.add(x, z, 34, 32, true)
    box(jade, x, 10, z, 32, 20, 30)
    for (let i = -2; i <= 2; i++) {
      for (const s of [-1, 1]) {
        box(cream, x + i * 7, 11, z + 15 * s, 1.4, 22, 1.5)
        box(cream, x + 16 * s, 11, z + i * 6, 1.5, 22, 1.4)
        if (i < 2)
          for (const y of [6, 15]) {
            box(0x253947, x + i * 7 + 3.5, y, z + s * 15, 2.4, 5, 0.55)
            box(0x253947, x + s * 16, y, z + i * 6 + 3, 0.55, 5, 2.4)
          }
      }
    }
    for (const y of [1, 10, 20, 21.5]) box(cream, x, y, z, 34, 1, 32)
    add(dome, lit, jade, x, 21, z, 34, 14, 32)
    for (const [a, b] of [
      [0, 0],
      [11, 10],
      [11, -10],
      [-11, 10],
      [-11, -10],
    ]) {
      const y = a ? 30 : 37,
        r = a ? 6 : 10
      pole(jade, x + a, (21 + y) / 2, z + b, r, y - 21, r)
      for (let j = 0; j < 8; j++) {
        const ang = (Math.PI * j) / 4
        pole(
          cream,
          x + a + Math.sin(ang) * r * 0.47,
          (24 + y) / 2,
          z + b + Math.cos(ang) * r * 0.47,
          0.65,
          y - 24,
          0.65,
        )
      }
      pole(cream, x + a, y, z + b, r * 1.24, 1, r * 1.24)
      add(dome, lit, gold, x + a, y + r * 0.49, z + b, r * 1.04, r * 1.12, r * 1.04)
      add(roof, lit, gold, x + a, y + r * 0.97, z + b, r * 0.56, r * 0.68, r * 0.56)
      pole(gold, x + a, y + r * 1.32, z + b, 0.24, 3.5, 0.24)
      box(gold, x + a, y + r * 1.32 + 0.54, z + b, 2, 0.25, 0.25)
    }
  }

  function fort(x, z, len) {
    box(0x994b37, x, 4, z, len, 8, 4)
    for (let a = -len / 2; a < len / 2; a += 2.2) box(0xb56048, x + a, 8.5, z, 1.34, 1.4, 4)
    world.add(x, z, len, 4, true)
    for (const a of [-len * 0.4, len * 0.4]) {
      pole(0xaa5038, x + a, 7, z, 12, 14, 12)
      pole(cream, x + a, 13, z, 13, 0.75, 13)
      add(roof, lit, 0x38483e, x + a, 19, z, 11, 11, 11)
      world.add(x + a, z, 12, 12, true)
    }
  }
  const old = [0xffddaa, 0xe7d9c3, 0xba9d85, 0xf5c990, 0xa0bcbc, 0xd19378]
  const modern = [0xb2b8bb, 0xb79c82, 0xdfd7c8, 0x8c979d, 0xcac0ae]
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 8; j++) {
      const left = roadsX[i] + width(roadsX[i]) / 2,
        right = roadsX[i + 1] - width(roadsX[i + 1]) / 2
      const top = roadsZ[j] + width(roadsZ[j]) / 2,
        bottom = roadsZ[j + 1] - width(roadsZ[j + 1]) / 2
      const x = (left + right) / 2,
        z = (top + bottom) / 2,
        w = right - left,
        d = bottom - top
      if (j === 1) {
        embankment(i, x, w)
        continue
      }
      const diagonal = shortcuts.find(({ a, c }) => a === roadsX[i] && c === roadsZ[j + 1])
      if (diagonal) {
        const { a, b, c, d, length } = diagonal
        const angle = Math.atan2(c - d, b - a)
        const cx = (a + b) / 2,
          cz = (c + d) / 2
        box(0x777248, x, 0.008, z, w, 0.012, bottom - top)
        box(0x908679, cx, 0.019, cz, length - 18, 0.025, 15, angle)
        box(0x44434a, cx, 0.036, cz, length - 18, 0.026, 11, angle)
        for (let l = 21; l < length - 21; l += 8) {
          const u = a + l * Math.cos(angle),
            v = c - l * Math.sin(angle)
          detail(cream, u, 0.06, v, 4, 0.013, 0.16, angle)
          if ((l - 21) % 32 === 0)
            for (const side of [-1, 1]) {
              const px = u + side * 7 * Math.sin(angle),
                pz = v + side * 7 * Math.cos(angle)
              if (px > left + 2 && px < right - 2 && pz > top + 2 && pz < bottom - 2) lamp(px, pz, 0, side)
            }
        }
        for (const side of [-1, 1]) {
          house(x + side * (w * 0.5 - 23), z + side * ((bottom - top) * 0.5 - 18), 29, 16, 3, old, side)
          for (let n = 0; n < 9; n++) {
            const u = x + side * rand() * (w * 0.5 - 7),
              v = z + side * rand() * ((bottom - top) * 0.5 - 7)
            if (!onShortcut(u, v) && Math.abs(v - z) < (bottom - top) * 0.5 - 32) tree(u, v)
          }
        }
        continue
      }
      box(0x827974, x, 0.044, z, w, 0.088, d)
      for (const side of [-1, 1]) {
        box(0xb0a99b, x + side * (w / 2 - 0.15), 0.065, z, 0.3, 0.13, d)
        box(0xb0a99b, x, 0.065, z + side * (d / 2 - 0.15), w, 0.13, 0.3)
      }
      if (i === 5 && j === 5) {
        box(0x454954, x, 0.1, z, w - 6, 0.03, d - 6)
        for (let k = 0; k < 8; k++) detail(cream, x - 45 + k * 3, 0.12, z - 19, 0.1, 0.02, 6)
        continue
      }
      if (i === 2 && j === 7) {
        // South tram terminus, workshop shed and short storage tracks.
        box(0x454954, x, 0.115, z, w - 8, 0.03, d - 8)
        const hall = x + 11
        add(block, walls, 0xb67452, hall, 4, z - 17, 47, 8, 36)
        world.add(hall, z - 17, 47, 36, true)
        box(iron, hall, 8.3, z - 17, 48, 0.66, 37)
        for (let j = -1; j <= 1; j++) {
          box(0x43525b, hall + j * 12, 2.95, z + 1, 7, 5.9, 0.45)
          add(block, bright, 0xffcb89, hall + j * 12, 6.12, z + 1.3, 7, 0.17, 0.35)
          for (let k = 0; k < 8; k++) detail(iron, hall + j * 12, 1 + k * 0.5, z + 1.27, 7, 0.075, 0.09)
          for (const k of [-1, 1]) detail(iron, hall + j * 12 + k * 0.76, 0.166, z + 15, 0.12, 0.065, 28)
        }
        for (const k of [-1, 1]) lamp(hall + 25 * k, z + 14, 0, k)
        continue
      }
      const center = i === 4 && j === 2
      if (center || i === 1 || ((i * 3 + j) % 9 === 4 && j !== 4)) {
        box(0x777337, x, 0.1, z, w - 13, 0.045, d - 13)
        box(0xb7aa93, x, 0.127, z, w - 12, 0.01, 6)
        box(0xb7aa93, x, 0.127, z, 6, 0.01, d - 12)
        if (center) cathedral(x - 12, z + 9)
        if (i === 1) fort(x, z, w - 30)
        for (let t = 0; t < 42; t++) {
          const a = (rand() - 0.5) * (w - 19),
            b = (rand() - 0.5) * (d - 19)
          if (Math.abs(a) > 6 && Math.abs(b) > 10 && (!center || Math.abs(a) > 35 || Math.abs(b) > 31))
            tree(x + a, z + b)
        }
        continue
      }
      world.alleys.push({ x, z, w })
      box(0x46494a, x, 0.094, z, w - 0.6, 0.006, 6.7)
      detail(0x575958, x, 0.099, z, 8, 0.006, d * 0.43)
      for (const dir of [-1, 1]) {
        detail(0x77734b, x + dir * 11, 0.129, z - dir * 12, 10, 0.07, 12)
        for (let n = -2; n <= 2; n++) detail(0xc0b48d, x + n * 2.65, 0.12, z + dir * 6.28, 0.092, 0.008, 4.57)
      }
      if (w > 92 && d > 88 && i !== 6) {
        const a = x - 12,
          b = z + 11
        if ((i + j) % 3 === 0) {
          for (let n = 0; n < 3; n++) {
            const cx = a - 4 + n * 4
            box(0x988571, cx, 1.52, b, 3.98, 2.9, 6)
            detail(0x31535a, cx, 1.37, b - 3.04, 3.48, 2.51, 0.1)
            world.add(cx, b, 4, 6)
          }
        } else {
          detail(0x997456, a, 0.16, b, 11, 0.05, 9)
          for (const k of [-1, 1]) {
            pole(0xe4b038, a + k * 2, 1.54, b, 0.16, 3, 0.16)
            for (const l of [-1, 1]) detail(iron, a + k + l * 0.28, 1.87, b, 0.05, 2, 0.05)
            detail(0x43bfd4, a + k, 0.83, b, 1, 0.1, 0.56)
          }
          box(0xe44c23, a, 3, b, 4.4, 0.16, 0.22)
          detail(0xea714a, a + 3.7, 1, b, 0.8, 0.2, 4.1, 0, 0.39)
          world.add(a, b, 8, 2)
        }
        for (const k of [-1, 1]) {
          detail(0x967150, x + 10, 0.65, z + 9 + k * 3, 3, 0.16, 0.58)
          detail(iron, x + 10, 0.39, z + 9 + k * 3, 2, 0.51, 0.21)
          detail(0x3b6758, x + 13, 0.77, z - 11 + k, 1.33, 1.35, 1.6)
          detail(0x233d34, x + 13, 1.48, z - 11 + k, 1.48, 0.13, 1.8)
        }
        lamp(x + 7, z + 5, 1, 1)
        if (i % 2) {
          box(0xbcab96, left + 15, 4.8, z, 12, 1.95, 15.2)
          for (const k of [-1, 1]) box(0xa1866c, left + 15, 3.3, z + k * 5, 12, 2.25, 4)
        }
      }
      const high = i >= 5 || j >= 6 || j < 2
      const floors = () => (high ? 6 + Math.floor(rand() * 6) : 3 + Math.floor(rand() * 3))
      const palette = high ? modern : old
      for (const side of [-1, 1]) {
        const bx = x + side * (w / 2 - 16)
        for (const k of [-1, 1]) {
          if (i === 4 && j === 4 && side === -1 && k === -1) continue
          house(bx, z + k * d * 0.25, 16, d * 0.5 - 15, floors(), palette, side)
        }
        if (w > 93) house(x, z + side * (d / 2 - 15), w - 61, 14, floors(), palette, 0)
        for (let t = 0; t < 5; t++) tree(x + side * (w / 2 - 30), z + (rand() - 0.5) * (d - 56))
      }
      if (i === 6) {
        for (const a of [-1, 1]) {
          pole(0x935f46, x + a * 9, 21, z, 4, 42, 4)
          pole(cream, x + a * 9, 38, z, 3.7, 3, 3.7)
          world.add(x + a * 9, z, 4, 4)
        }
      }
    }
  const deckBlock = block.clone()
  const uv = deckBlock.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * 4) / 1152, (uv.getY(i) * 20) / 1152)
  outskirts({
    deck: (...args) => add(deckBlock, road.material, 0xffffff, ...args),
    world,
    add,
    box,
    pole,
    detail,
    block,
    lit,
    bright,
    roof,
    dome,
    walls,
    forest,
    species,
    lamp,
    lightPool,
  })
  for (const [i, l] of world.alleys.entries())
    if (i % 3 !== 0) {
      const x = l.x + 2.6,
        z = l.z - 6.42
      world.parked.push({ x, z, id: i, yaw: 0, v: 0 })
      world.add(x, z, 2, 4.55)
    }
  return { world, chunks: finish(), groundMap, forest, signals, streetLight }
}
