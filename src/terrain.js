import * as T from 'three'
import { surfaces, roads, lots, circles, river, elevation, inCore } from './roads.js'
import { paint } from './textures.js'
import { randomSeed } from './drive.js'

// Keep the historic centre's detailed street mesh. Outside it, bake road surfaces
// into the local height field, so the tyres and the pavement follow the same grade.
const size = 192
const paths = roads.map(({ path, w, surface }) => {
  const line = new Path2D()
  path.forEach(([x, z]) => line.lineTo(x, z))
  const cross = []
  if (w > 14)
    for (const side of [-4, 4]) {
      const lane = new Path2D()
      path.forEach(([x, z], i) => {
        const [a, b] = path[i - 1] ?? path[i],
          [u, v] = path[i + 1] ?? path[i]
        const angle = Math.atan2(v - b, u - a)
        lane.lineTo(x - side * Math.sin(angle), z + side * Math.cos(angle))
      })
      cross.push(lane)
    }
  const xs = path.map((p) => p[0]),
    zs = path.map((p) => p[1])
  return {
    line,
    surface,
    w,
    cross,
    minX: Math.min(...xs) - 14,
    maxX: Math.max(...xs) + 14,
    minZ: Math.min(...zs) - 14,
    maxZ: Math.max(...zs) + 14,
  }
})
function surface(x, z, res) {
  const nearby = paths.filter((p) => p.minX <= x + size && p.maxX >= x && p.minZ <= z + size && p.maxZ >= z)
  const map = paint(res, res, (c, n) => {
    c.scale(n / size, n / size)
    c.translate(-x, -z)
    c.fillStyle = '#77713f'
    c.fillRect(x, z, size, size)
    const rand = randomSeed(x * 32 + z)
    for (let i = 0; i < 1400; i++) {
      c.fillStyle = i % 2 ? '#32240913' : '#ffb63114'
      c.beginPath()
      c.arc(x + rand() * size, z + rand() * size, rand() * 6, 0, Math.PI * 2)
      c.fill()
    }
    if (z > 1450 || x < -1610) {
      c.fillStyle = '#c891374a'
      for (let j = 0; j < 192; j += 2)
        for (let k = 0; k < 192; k += 6)
          if (Math.sin((x + j) * 0.021 + (z + k) * 0.007) > 0.12) c.fillRect(x + j, z + k, 1.4, 6)
    }
    c.lineCap = c.lineJoin = 'round'
    for (const [color, extra] of [
      ['#857453', 5],
      ['#a38865', 3.3],
      ['#e3d8b8', 0.78],
      ['#4a494c', 0],
    ]) {
      c.strokeStyle = color
      for (const { line, w, surface } of nearby) {
        c.strokeStyle = extra === 0 || (w <= 8 && extra < 1) ? surfaces[surface ?? 'asphalt'][4] : color
        c.lineWidth = w + extra
        c.stroke(line)
      }
    }
    for (const p of nearby) {
      if (p.w < 9) continue
      for (const [ratio, color] of [
        [0.72, '#090f171b'],
        [0.47, '#d0cfc40e'],
      ]) {
        c.strokeStyle = color
        c.lineWidth = p.w * ratio
        c.stroke(p.line)
      }
    }
    c.strokeStyle = '#e3d4b8'
    for (const { line, w } of nearby)
      if (w > 14) {
        c.lineWidth = 0.41
        c.stroke(line)
      }
    c.setLineDash([4, 5])
    c.lineWidth = 0.25
    c.strokeStyle = '#e7dcb6'
    for (const { line, w } of nearby) if (w > 8) c.stroke(line)
    for (const { cross } of nearby) for (const lane of cross) c.stroke(lane)
    c.setLineDash([])
    for (const l of lots) {
      c.fillStyle = '#565558'
      c.fillRect(l.x - l.w / 2, l.z - l.d / 2, l.w, l.d)
      c.fillStyle = '#dddac7'
      for (let i = -l.w * 0.39; i < l.w * 0.39; i += 3.4)
        for (const d of [-1, 1]) {
          if (Math.abs(i) > 11) c.fillRect(l.x + i, l.z + d * 16, 0.22, 5.7)
        }
    }
    for (const [a, b] of circles) {
      c.fillStyle = '#625e31'
      c.beginPath()
      c.arc(a, b, 20, 0, 2 * Math.PI)
      c.fill()
    }
  })
  map.wrapS = map.wrapT = T.ClampToEdgeWrapping
  return map
}
function tile(x, z, grain, res, sky) {
  const g = new T.PlaneGeometry(size, size, 48, 48).rotateX(-Math.PI / 2)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const a = x + size / 2 + p.getX(i),
      b = z + size / 2 + p.getZ(i)
    p.setY(i, Math.abs(a - river(b)) < 59 ? -5 : elevation(a, b))
  }
  g.computeVertexNormals()
  const mat = new T.MeshPhongMaterial({
    map: surface(x, z, res),
    bumpMap: grain,
    bumpScale: 0.044,
    envMap: sky,
    combine: T.MixOperation,
    reflectivity: 0.03,
    shininess: 14,
    specular: 0x303030,
  })
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
    diffuseColor.rgb *= .78 + texture2D(bumpMap,vMapUv * 13.).rgb * 2.45;`,
      )
      .replace(
        '#include <envmap_fragment>',
        `
      vec3 base=outgoingLight;
      #include <envmap_fragment>
      float mask=1.-smoothstep(.013,.073,abs(diffuseColor.r-diffuseColor.b));
      outgoingLight=mix(base,outgoingLight,mask);
    `,
      )
  }
  const mesh = new T.Mesh(g, mat)
  mesh.receiveShadow = true
  mesh.position.set(x + size / 2, 0, z + size / 2)
  return mesh
}
export function terrain(scene, grain, sky) {
  const water = new T.Mesh(
    new T.PlaneGeometry(260, 10600),
    new T.MeshPhongMaterial({
      color: 0x3e5960,
      envMap: sky,
      reflectivity: 0.28,
      combine: T.MixOperation,
      bumpMap: grain,
      bumpScale: 0.24,
    }),
  )
  water.rotation.x = -Math.PI / 2
  water.position.set(833, -1.7, 3450)
  scene.add(water)
  const loaded = new Map()
  let lastX, lastZ, lastRange
  return (p, range, night, wet, reflections) => {
    for (const tile of loaded.values()) {
      tile.material.reflectivity = reflections === 0 ? 0 : wet * 0.19 + 0.016
      tile.material.shininess = 14 + wet * 49
      tile.material.color.setScalar(1 - wet * 0.21)
      tile.material.specular.setScalar(0.032 + wet * 0.17)
    }
    water.material.reflectivity = night ? 0.065 : 0.28
    if (lastRange === range && Math.hypot(p.x - lastX, p.z - lastZ) < 22) return
    lastX = p.x
    lastZ = p.z
    lastRange = range
    const near = (x, z) =>
      Math.hypot(Math.max(0, Math.abs(x - p.x) - 96), Math.max(0, Math.abs(z - p.z) - 96))
    for (const [key, m] of loaded)
      if (near(m.position.x, m.position.z) > range + 84 || m.userData.range !== range) {
        scene.remove(m)
        m.geometry.dispose()
        m.material.map.dispose()
        m.material.dispose()
        loaded.delete(key)
      }
    for (let i = -3; i <= 3; i++)
      for (let j = -3; j <= 3; j++) {
        const x = (Math.floor(p.x / size) + i) * size,
          z = (Math.floor(p.z / size) + j) * size
        const key = x * 10000 + z
        if (inCore(x + 96, z + 96) || loaded.has(key) || near(x + 96, z + 96) > range + 45) continue
        const mesh = tile(x, z, grain, range < 200 ? 384 : range < 300 ? 512 : 768, sky)
        mesh.userData.range = range
        loaded.set(key, mesh)
        scene.add(mesh)
      }
  }
}
