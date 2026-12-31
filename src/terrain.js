import { span } from './overpass.js'
import * as T from 'three'
import { surfaces, roads, lots, circles, elevation, inCore } from './roads.js'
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
    path,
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
    // Sample patch and crack positions in road space, so crossing a tile
    // boundary never seeds a second pattern or moves a repair.
    for (const { path, w } of nearby) {
      if (w < 9) continue
      for (let j = 1; j < path.length; j++) {
        const [a, b] = path[j - 1],
          [u, v] = path[j]
        if (
          Math.max(a, u) < x - 12 ||
          Math.min(a, u) > x + size + 12 ||
          Math.max(b, v) < z - 12 ||
          Math.min(b, v) > z + size + 12
        )
          continue
        const random = randomSeed(Math.floor(a * 7129 + b * 323)),
          len = Math.hypot(u - a, v - b)
        for (let i = 8 + random() * 14; i < len; i += 12 + random() * (w < 12 ? 19 : 56)) {
          c.save()
          c.translate(a + ((u - a) * i) / len, b + ((v - b) * i) / len)
          c.rotate(Math.atan2(v - b, u - a))
          c.translate(0, (random() - 0.5) * w * 0.77)
          if (random() < 0.55) {
            const width = 1 + random() * 4
            c.fillStyle = '#24252878'
            c.fillRect(0, -1, width, 2)
            c.fillStyle = '#67666b66'
            c.fillRect(0.12, -0.84, width - 0.24, 1.67)
          } else {
            c.beginPath()
            c.moveTo(0, 0)
            for (let k = 0; k < 15; k++) c.lineTo(k * 0.23, random() * 0.72 - 0.36)
            c.lineWidth = 0.14
            c.strokeStyle = '#10161e99'
            c.stroke()
          }
          c.restore()
        }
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
    for (const { line, w } of nearby)
      if (w > 8) {
        c.strokeStyle = w < 12 ? '#dcd0b68a' : '#eee7c7'
        c.stroke(line)
      }
    c.strokeStyle = '#eee7c7'
    for (const { cross } of nearby) for (const lane of cross) c.stroke(lane)
    c.setLineDash([])
    // No false junction markings on the road beneath the deck.
    if (x <= span.x + 14 && x + size >= span.x - 14 && z <= span.z + 15 && z + size >= span.z - 15) {
      c.fillStyle = '#414246'
      c.fillRect(span.x - 12, span.z - 14, 24, 28)
      c.fillStyle = '#ddceac'
      for (const dx of [-6, 6]) c.fillRect(span.x + dx, span.z - 14, 0.25, 28)
      for (const dz of [-12, -3, 6]) c.fillRect(span.x, span.z + dz, 0.26, 4)
    }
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
    p.setY(i, elevation(a, b))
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
    vec3 grainDetail = texture2D(bumpMap,vMapUv * 13.).rgb;
    vec3 repair = texture2D(bumpMap, vMapUv.yx * 3.).rgb;
    diffuseColor.rgb *= .74 + grainDetail * 2.45 + repair*.62;`,
      )
      .replace(
        '#include <envmap_fragment>',
        `
      vec3 base=outgoingLight;
      #include <envmap_fragment>
      float mask=1.-smoothstep(.013,.073,abs(diffuseColor.r-diffuseColor.b));
      float puddle=1.-smoothstep(.043,.097,repair.g);
      outgoingLight=mix(base,outgoingLight,mask*(.16+.63*puddle));
    `,
      )
  }
  const mesh = new T.Mesh(g, mat)
  mesh.receiveShadow = true
  mesh.position.set(x + size / 2, 0, z + size / 2)
  return mesh
}
export function terrain(scene, grain, sky) {
  const loaded = new Map()
  let lastX, lastZ, lastRange, lastRes
  return (p, range, night, wet, reflections, quality = 1) => {
    const res = [384, range < 200 ? 384 : range < 300 ? 512 : 768, 1024][quality]
    for (const tile of loaded.values()) {
      tile.material.reflectivity = reflections === 0 ? 0 : wet * 0.13 + 0.009
      tile.material.shininess = 14 + wet * 49
      tile.material.color.setScalar(1 - wet * 0.21)
      tile.material.specular.setScalar(0.032 + wet * 0.17)
    }

    if (lastRange === range && lastRes === res && Math.hypot(p.x - lastX, p.z - lastZ) < 22) return
    lastRes = res
    lastX = p.x
    lastZ = p.z
    lastRange = range
    const near = (x, z) =>
      Math.hypot(Math.max(0, Math.abs(x - p.x) - 96), Math.max(0, Math.abs(z - p.z) - 96))
    for (const [key, m] of loaded)
      if (near(m.position.x, m.position.z) > range + 84 || m.userData.res !== res) {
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
        const mesh = tile(x, z, grain, res, sky)
        mesh.userData.res = res
        loaded.set(key, mesh)
        scene.add(mesh)
      }
  }
}
