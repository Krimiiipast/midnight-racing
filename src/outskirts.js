import { buildSpan } from './overpass.js'
import { lineScenery } from './transit.js'
import * as T from 'three'
import {
  highway,
  border,
  circles,
  ponds,
  stations,
  washes,
  dealers,
  workshops,
  lots,
  secrets,
  elevation,
  segments,
  closest,
  inCore,
} from './roads.js'
import { randomSeed } from './drive.js'
import { sign, paint } from './textures.js'

export function outskirts({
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
  lightPool = () => {},
  deck = box,
}) {
  const rand = randomSeed(821)
  world.height = elevation
  const shrub = new T.IcosahedronGeometry(0.5, 0)
  const pine = new T.ConeGeometry(0.52, 1, 11, 5)
  const vertices = pine.attributes.position
  for (let i = 0; i < vertices.count; i++) {
    const k = 1 + 0.22 * Math.sin(13 * vertices.getX(i) + 38 * vertices.getZ(i) + 2 * vertices.getY(i))
    vertices.setXYZ(i, vertices.getX(i) * k, vertices.getY(i) + 0.08 * (k - 1), vertices.getZ(i) * k)
  }
  pine.computeVertexNormals()
  const labels = new Map()
  function label(text, bg, x, y, z, w, a = 0) {
    if (!labels.has(text)) labels.set(text, new T.MeshBasicMaterial({ map: sign(text, bg) }))
    add(block, labels.get(text), 0xffffff, x, y, z, w, w * 0.205, 0.13, a)
  }
  const steel = 0x465059,
    white = 0xeedbc1,
    brick = 0xad5443
  const neon = (...args) => add(block, bright, ...args)
  buildSpan({ box, neon, label, deck })
  lineScenery({ box, detail, label, neon })
  label('ДЕПО № 3', '#973f2a', -204, 7.23, 494.4, 9)
  function solid(color, x, y, z, w, h, d) {
    box(color, x, y, z, w, h, d)
    world.add(x, z, w, d, true)
  }
  function fence(x, z, w, d) {
    world.add(x, z, w, d, true)
    const length = Math.max(w, d)
    for (let i = 6; i < length + 6; i += 12) {
      const a = x + (w > d ? i - w / 2 : 0),
        b = z + (w > d ? 0 : i - d / 2)
      box(steel, a, elevation(a, b), b, w > d ? 12 : 0.6, 3, d > w ? 12 : 0.6)
    }
  }
  fence(-border.x, 0, 1, 2920)
  fence(-3650, -1460, 10700, 1)
  fence(1700, -230, 1, 2460)
  fence(2145, 1000, 890, 1)
  fence(2590, 2750, 1, 3500)
  fence(3695, 4500, 2210, 1)
  fence(4800, 6425, 1, 3850)
  fence(2800, 8350, 4000, 1)
  fence(-4090, 1460, 9820, 1)
  fence(820, 4905, 1, 6890)
  for (const l of ponds) {
    pole(0x756944, l.x, 0.024, l.z, l.w, 0.06, l.d)
    pole(0x3c7589, l.x, 0.065, l.z, l.w - 4, 0.03, l.d - 5)
    for (let i = 0; i < 30; i++) {
      const a = (i * Math.PI) / 15
      world.add(l.x + 0.47 * l.w * Math.sin(a), l.z + 0.47 * l.d * Math.cos(a), 11, 11)
    }
  }
  for (const [x, z] of circles) {
    const y = elevation(x, z)
    pole(0x707030, x, y - 1, z, 32, 3, 32)
    pole(white, x, y + 2, z, 7, 5, 7)
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5
      pole(brick, x + 3 * Math.sin(a), y + 9, z + 3 * Math.cos(a), 1.2, 15, 1.2)
    }
    add(dome, lit, 0xe7ac4b, x, y + 16, z, 8, 7, 8)
    world.add(x, z, 26, 26, true)
  }
  for (const {
    site: [x, z],
  } of workshops) {
    const floor = 0.14
    solid(steel, x + 13, 3, z, 0.7, 6, 16)
    box(steel, x + 6, 5.75, z, 14, 0.62, 16)
    box(0x454e56, x + 6, floor, z, 14, 0.06, 16)
    for (const k of [-1, 1]) {
      solid(0x313442, x + 6, 2.7, z + k * 7.7, 14, 5.4, 0.62)
      neon(0x54f6d2, x - 0.8, 2.45, z + k * 7.5, 0.18, 4.9, 0.26)
      neon(0xfaf8da, x + 6, 5.34, z + k * 3, 10, 0.12, 0.32)
      for (let j = 1; j <= 4; j++) neon(0xf4c475, x + j * 2.7, 3.54, z + k * 7.7, 2.18, 1.63, 0.69)
    }
    solid(steel, x + 1, 2.8, z, 0.5, 5.6, 0.6)
    for (let k = 0; k < 12; k++) detail(0x7d8893, x - 0.67, 0.38 + k * 0.4, z - 3.8, 0.12, 0.36, 7.3)
    for (let i = 0; i < 5; i++) detail(brick, x + 10, 0.38 + i * 0.26, z + 6.6, 3, 0.23, 1)
    for (const k of [-1, 1]) box(0x3371b7, x + 7, 1.77, z + 3.7 + k * 1.6, 0.51, 3.3, 0.51)
    solid(0xd14122, x + 7, 1.43, z + 3.7, 4.45, 0.75, 1.94)
    box(0x21384a, x + 7, 2, z + 3.7, 2.35, 0.61, 1.8)
    for (const k of [-1, 1])
      for (const j of [-1, 1]) detail(0x15181c, x + 7 + k * 1.54, 1.2, z + 3.7 + j * 0.95, 0.68, 0.67, 0.23)
    label('СЕРВИС', '#08755f', x - 1.1, 5.38, z, 9, -Math.PI / 2)
  }
  for (const { x, z } of washes) {
    box(steel, x, 4.3, z, 7, 0.35, 12)
    for (const k of [-1, 1]) {
      solid(0x2883a3, x + 3.3 * k, 2, z, 0.33, 4, 12)
      neon(0x65ffff, x + k * 3, 3.9, z, 0.14, 0.12, 12)
      pole(0x175999, x + k * 2.12, 1.85, z, 1.24, 3.6, 1.24)
    }
    for (const side of [-6, 6]) label('МОЙКА', '#15699e', x, 4.34, z + side, 6.6)
  }
  for (const l of lots.filter((l) => l.w > 100)) {
    const x = l.x + (l.z === 968 ? -20 : 0),
      z = l.z
    solid(0xb7babe, x, 6, z - 43, 87, 12, 23)
    box(0x2d4559, x, 5, z - 31, 84, 8, 0.95)
    for (let i = -40; i <= 40; i += 4) detail(white, x + i, 5, z - 30.5, 0.19, 8, 0.23)
    box(steel, x, 5, z - 29, 52, 0.52, 6)
    label(l.name.replace(/^ТЦ «(.+)»$/, '$1').toUpperCase(), '#2d3850', x, 10, z - 30, 26)
    const cafe = x + (l.x < 0 ? -40 : 40)
    solid(0xca4230, cafe, 2.4, z + 41, 25, 4.8, 14)
    box(0x212933, cafe, 2.1, z + 34, 23, 3, 0.2)
    for (const i of [-10, -5, 0, 5, 10]) detail(white, cafe + i, 2, z + 34, 0.24, 3, 0.45)
    neon(0xffb025, cafe, 4, z + 41, 26, 0.42, 15)
    label('БУЛКА', '#bd2617', cafe, 5, z + 33, 12, Math.PI)
    for (const a of [-56, 56]) lamp(x + a, z, 0, Math.sign(a))
  }
  secrets.forEach(({ x: a, z }, i) => {
    const x = a + (i === 2 ? -15 : 15),
      y = elevation(x, z)
    if (i === 3) {
      box(steel, x, y + 0.04, z, 9, 0.1, 10)
      for (const k of [-1, 1]) {
        box(0xa36735, x, y + 0.5, z + 3 * k, 6, 0.17, 0.62)
        for (const a of [-2, 2]) box(steel, x + a, y + 0.25, z + 3 * k, 0.2, 0.54, 0.42)
      }
      lamp(x + 4, z, 0, 1)
      return
    }
    const h = [29, 12, 9][i],
      w = [8, 18, 8][i]
    pole(white, x, y + h / 2 - 2, z, w, h + 4, w)
    world.add(x, z, w, w, true)
    for (let j = 0; j < h - 3; j += 6) pole(i === 0 ? brick : steel, x, y + j + 2, z, w * 1.03, 1, w * 1.03)
    pole(steel, x, y + h, z, w * 1.26, 0.74, w * 1.26)
    if (i === 0) {
      add(dome, bright, 0xffd480, x, y + h + 2, z, 5, 5, 5)
      add(roof, lit, brick, x, y + h + 5, z, 6, 3, 6)
    } else if (i === 1) {
      add(dome, lit, steel, x, y + h, z, 19, 18, 19)
      box(0x242536, x, y + h + 5, z - 9, 3, 3, 14, 0, 0.33)
    } else {
      add(roof, lit, 0x356958, x, y + h + 4, z, 10, 9, 10)
      pole(white, x, y + h + 9, z, 0.22, 4, 0.22)
      box(white, x, y + h + 10, z, 2, 0.19, 0.19)
    }
  })
  const tileMap = paint(256, 128, (c) => {
    c.fillStyle = '#eee3ce'
    c.fillRect(0, 0, 256, 128)
    for (let i = 0; i < 16; i++) {
      c.fillStyle = '#806755'
      c.fillRect(i * 16, 0, 2, 128)
      c.fillStyle = '#fff4da'
      c.fillRect(i * 16 + 3, 0, 2, 128)
      c.fillStyle = '#b59577'
      c.fillRect(0, i * 16, 256, 1)
    }
  })
  const tiles = new T.MeshLambertMaterial({ map: tileMap })
  const masonry = new T.MeshLambertMaterial({
    map: paint(256, 128, (c) => {
      c.fillStyle = '#ffede2'
      c.fillRect(0, 0, 256, 128)
      for (let j = 0; j < 18; j++)
        for (let i = -1; i < 13; i++) {
          c.fillStyle = (j * i) % 4 ? '#dca187' : '#bf8263'
          c.fillRect(i * 20 + (j % 2) * 10, j * 7, 19, 6)
        }
    }),
  })
  const siding = new T.MeshLambertMaterial({
    map: paint(128, 128, (c) => {
      c.fillStyle = '#eee5d7'
      c.fillRect(0, 0, 128, 128)
      c.fillStyle = '#b4a799'
      for (let j = 0; j < 128; j += 6) c.fillRect(0, j, 128, 1)
    }),
  })
  const gable = new T.CylinderGeometry(0.5, 0.5, 1, 3).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2)
  const parked = (world.parked = [])
  function park(x, z) {
    if (closest(x, z).dist < 12) return
    parked.push({ x, z, id: parked.length, yaw: 0, v: 0 })
    world.add(x, z, 2, 4.55)
  }
  for (const d of dealers) {
    const x = d.x,
      z = d.z - 10
    neon(0x56deff, x, 5, z, 21, 0.27, 1.4)
    label('АВТОСАЛОН', '#152847', x, 6.6, z, 14)
    for (const k of [-1, 0, 1]) park(x + k * 5, z + 4)
    for (let i = -2; i <= 2; i++) detail(white, x + i * 5 + 2.5, 0.04, z + 4, 0.12, 0.04, 5)
  }
  for (const { x, z, name } of [
    ...lots.slice(0, 2),
    ...lots.filter((l) => ['Голынки', 'Слобода'].includes(l.name)),
  ]) {
    solid(0xa6a7a5, x - 8, 2, z - 29, 16, 4, 8)
    box(steel, x - 8, 4.2, z - 29, 17, 0.4, 9)
    neon(0xffcc88, x - 8, 2, z - 25, 13, 1.8, 0.12)
    label('ПРОДУКТЫ', '#255c45', x - 8, 3.8, z - 24.8, 8)
    label(name.toUpperCase(), '#264575', x - 24, 3, z + 20, 10)
    for (const k of [-3, 3]) pole(steel, x - 24 + k, 1.3, z + 20, 0.14, 3, 0.14)
    solid(0x334c62, x - 16, 1.3, z + 25, 6, 2.6, 0.25)
    box(steel, x - 16, 2.74, z + 25, 6.4, 0.28, 2.7)
    neon(0xffda90, x - 16, 2.56, z + 24, 5.5, 0.13, 0.21)
    box(brick, x - 16, 0.56, z + 24.5, 4, 0.28, 0.7)
  }
  for (const l of lots) {
    for (let j = 0; j < 6; j++) park(l.x - 15 - j * 3.4, l.z - 13.2)
  }
  for (const l of [...stations, ...lots.filter((l) => [2290, 3790, 7280, 4225].includes(l.z))]) {
    const x = l.x + 28,
      z = l.z
    solid(0xa6a7a5, x, 2.1, z, 13, 4.2, 25)
    box(steel, x - 6.55, 2, z, 0.2, 3.8, 24)
    for (let dz = -10; dz <= 10; dz += 4) detail(white, x - 6.7, 2, z + dz, 0.26, 3.8, 0.18)
    lightPool(x - 10, z, 0, 0x71ddff)
    neon(0xffe6af, x - 6.7, 3.8, z, 0.12, 0.19, 22)
    const fuel = l.kind === 'fuel'
    label(
      fuel ? 'АЗС   95   92' : z === 7280 ? 'РЫНОК' : 'ПРОДУКТЫ',
      fuel ? '#10508b' : '#276f41',
      x - 6.8,
      4.6,
      z,
      13,
      -Math.PI / 2,
    )
    if (fuel) {
      box(steel, x - 13, 5, z, 16, 0.47, 28)
      neon(0x67cfff, x - 13, 5.1, z, 16.3, 0.24, 28.25)
      for (const d of [-9, 0, 9]) {
        solid(0x344c6b, x - 17, 1, z + d, 1, 2, 1.8)
        box(white, x - 17, 3.5, z + d, 0.36, 3, 0.36)
        neon(0xffcb76, x - 17.5, 1.51, z + d, 0.09, 0.46, 1.25)
      }
    }
  }
  for (const [x, z, title] of [
    [-7630, -835, 'РУДНЯ'],
    [-5900, -432, 'ГОЛЫНКИ'],
    [-5200, -330, 'АЗС 250 м'],
    [-4320, -218, 'Р-120'],
    [1210, 4171, 'ЦЫБУЛЬНИКИ'],
    [2150, 4580, 'ПОЧИНОК ↓'],
    [3464, 7113, 'ПОЧИНОК'],
    [4270, 7109, 'АВТОДРОМ'],
    [2634, 5640, 'Р-120'],
  ]) {
    const y = elevation(x, z)
    pole(steel, x, y + 1.65, z, 0.2, 3.3, 0.2)
    label(title, '#155881', x, y + 3.1, z, 7, x < 0 ? Math.PI / 2 : Math.PI)
  }
  for (const [x, z] of [
    [1300, 4220],
    [3750, 7280],
    [3610, 7510],
    [3749, 7630],
    [2650, 5860],
  ]) {
    const y = elevation(x, z)
    box(steel, x, y + 2.85, z, 3, 0.2, 6)
    box(0x386483, x - 1.4, y + 1.35, z, 0.12, 3, 6)
    detail(white, x, y + 0.55, z, 1, 0.22, 4)
    neon(0xffefb7, x, y + 2.7, z, 0.51, 0.1, 5.5)
    lightPool(x, z, 0, 0xffba70)
    label('А  ·  7', '#165493', x + 1.5, y + 2.6, z, 3, Math.PI / 2)
  }
  for (let z = 7410; z < 7740; z += 26)
    for (const x of [3629, 3751]) if (closest(x, z).dist > 8) lamp(x, z, 1, 1)
  function roadside(z) {
    const i = highway.findIndex(([a, b]) => b > z)
    const [a, b] = highway[i - 1],
      [x, d] = highway[i]
    return a + ((z - b) * (x - a)) / (d - b)
  }
  for (const [z, text] of [
    [864, 'РОСЛАВЛЬ ↓'],
    [1640, 'СМОЛЕНСК'],
    [2000, 'БОГОРОДИЦКОЕ →'],
    [2690, 'АЗС 100 м'],
    [3690, 'ВЕРБОВКА'],
    [3960, 'ПРИГОРСКОЕ'],
  ]) {
    const x = roadside(z) - 14,
      y = elevation(x, z)
    for (const s of [-1, 1]) pole(steel, x + s * 2.7, y + 1.6, z, 0.16, 3.6, 0.16)
    label(text, '#12568c', x, y + 3.26, z, 8, Math.PI)
    world.add(x, z, 6, 0.22)
  }
  for (const z of [1190, 1870, 2390, 3490, 4160]) {
    const x = roadside(z) - 15,
      y = elevation(x, z)
    solid(0x34425a, x, y + 1.55, z, 0.22, 3.3, 6)
    box(steel, x + 1, y + 3.1, z, 2.8, 0.3, 6.6)
    for (const d of [-3, 3]) box(0x92acbc, x + 0.8, y + 1.5, z + d, 1.7, 3, 0.14)
    box(0xc89156, x + 0.69, y + 0.59, z, 0.83, 0.14, 4)
    neon(0xffefb7, x + 1, y + 2.9, z, 0.51, 0.1, 5.5)
    lightPool(x + 1, z, 0, 0xffba70)
    label('А    101', '#1674ac', x + 2.35, y + 3, z, 3, Math.PI / 2)
  }
  for (let z = 620; z < 4450; z += 32) {
    const x = roadside(z)
    if (Math.abs(z - 1360) < 65) continue
    for (const s of [-1, 1]) {
      const a = x + 11 * s,
        y = elevation(a, z)
      const r = closest(a, z)
      if (r.dist < r.w / 2 + 1 || Math.abs(z - 2120) < 47) continue
      if (z < 1690 || z > 3730 || Math.abs(z - 2790) < 90) {
        lamp(a, z, 0, s)
      } else {
        detail(white, a, y + 0.34, z, 0.19, 1.06, 0.14)
        neon(s > 0 ? 0xff5420 : 0xffdd9b, a, y + 0.77, z, 0.2, 0.17, 0.16)
      }
    }
  }
  // Space lights by distance along occupied roads. Dark gaps remain in the forest.
  const poles = []
  function lantern(x, z) {
    const hit = closest(x, z)
    if (hit.dist < hit.w * 0.5 + 1 || poles.some(([u, v]) => (x - u) ** 2 + (z - v) ** 2 < 26 ** 2)) return
    if (world.near(x, z).some((b) => Math.abs(x - b.x) < b.w + 1 && Math.abs(z - b.z) < b.d + 1)) return
    const axis = Number(Math.abs(hit.x - x) < Math.abs(hit.z - z))
    lamp(x, z, axis, Math.sign(axis ? z - hit.z : x - hit.x) || 1)
    poles.push([x, z])
  }
  for (const l of lots) {
    for (const k of [-1, 1]) lantern(l.x + k * 17, l.z + 24)
  }
  for (const [x, z] of circles)
    for (let k = 0; k < 6; k++)
      lantern(x + 36 * Math.sin((k * Math.PI) / 3), z + 36 * Math.cos((k * Math.PI) / 3))
  for (const { a, b, c, d, w, length } of segments) {
    if (w < 7) continue
    for (let i = 8; i < length; i += 34) {
      const x = a + ((b - a) * i) / length,
        z = c + ((d - c) * i) / length
      if (inCore(x, z) || (z > 6910 && x > 4080)) continue
      const village =
        (x < -7700 && z < -150) ||
        (x > 620 && x < 960 && z > -730 && z < 620) ||
        lots.some((l) => (x - l.x) ** 2 + (z - l.z) ** 2 < 185 ** 2)
      const crossing = i === 8 && length > 115 && segments.some((s) => s.b === a && s.d === c)
      if (!village && !crossing) continue
      lantern(x + ((d - c) * (w / 2 + 1.9)) / length, z - ((b - a) * (w / 2 + 1.9)) / length)
    }
  }
  const base = elevation(1370, 3035)
  solid(0x714e3c, 1370, base + 2, 3035, 19, 10, 14)
  box(steel, 1370, base + 7.2, 3035, 20, 0.5, 15)
  box(steel, 1370, base + 2, 3042.1, 10, 6, 0.22)
  label('ДЕПО  67', '#513428', 1370, base + 5.9, 3042.4, 8)
  // Spatial bins avoid testing every tree against the whole road network.
  const bins = new Map()
  for (const seg of segments) {
    for (
      let i = Math.floor((Math.min(seg.a, seg.b) - 50) / 100);
      i <= Math.floor((Math.max(seg.a, seg.b) + 50) / 100);
      i++
    )
      for (
        let j = Math.floor((Math.min(seg.c, seg.d) - 50) / 100);
        j <= Math.floor((Math.max(seg.c, seg.d) + 50) / 100);
        j++
      ) {
        const key = i * 100 + j
        if (!bins.has(key)) bins.set(key, [])
        bins.get(key).push(seg)
      }
  }
  for (let a = -border.x - 140; a < border.east + 120; a += 21)
    for (let b = -1550; b < border.south + 120; b += 21) {
      if ((a > 2700 && b < 4390) || (a < 660 && b > 1580) || (a > 1850 && b < 850)) continue
      const x = a + rand() * 6,
        z = b + rand() * 6
      if (
        Math.hypot(x - 1370, z - 3035) < 22 ||
        inCore(x, z) ||
        Math.max(Math.abs(x), Math.abs(z)) < 588 ||
        ponds.some((l) => Math.abs(x - l.x) < l.w * 0.5 && Math.abs(z - l.z) < l.d * 0.5) ||
        lots.some((l) => Math.abs(x - l.x) < l.w / 2 + 7 && Math.abs(z - l.z) < l.d / 2 + 7) ||
        secrets.some((l) => Math.hypot(x - l.x, z - l.z) < 29) ||
        circles.some(([u, v]) => Math.hypot(x - u, z - v) < 38)
      )
        continue
      const r = closest(x, z, bins.get(Math.floor(x / 100) * 100 + Math.floor(z / 100)) ?? [])
      const clear = r.dist - (r.w ?? 0) / 2
      if (clear < 5) continue
      const y = elevation(x, z)
      if (z > 4840 && clear > 90 && rand() < 0.57) continue
      const westernTown = x < -7500 && z < -155
      const east = x > 588 && x < 1040 && z > -870 && z < 628
      const town = east || westernTown || (z > 6850 && x > 3130 && x < 4030 && z < 7840)
      const village =
        Math.hypot(x + 6110, z + 530) < 330 ||
        (x < -7850 && z < 180) ||
        Math.hypot(x + 2680, z - 165) < 235 ||
        Math.hypot(x + 1850, z - 1130) < 252 ||
        (z > 3740 && z < 4450) ||
        town ||
        Math.hypot(x - 1910, z - 5840) < 132 ||
        (z > 2000 && z < 2550 && x > 1850)
      const boulevard = z > 646 && z < 1670 && x > 310
      if ((town || boulevard) && clear > 16 && clear < 51 && rand() < (town ? 0.75 : (1670 - z) / 1150)) {
        const h = (town ? 7 : 10) + Math.floor(rand() * (town ? 3 : 6)) * 3
        const industrial = (east && z < -442) || (westernTown && z < -970)
        add(
          block,
          walls,
          industrial ? 0xbe8172 : [0xe2cdb8, 0xe6d9cd, 0xbda597, 0xbac8cc][Math.floor(rand() * 4)],
          x,
          y + h / 2 - 2,
          z,
          15,
          h + 4,
          15,
        )
        if (industrial) {
          for (let k = -1; k <= 1; k++) {
            detail(steel, x + 4 * k, y + 2, z + 7.61, 3.8, 4, 0.26)
            neon(0xff9f40, x + 4 * k, y + 4.4, z + 7.72, 3, 0.18, 0.28)
          }
          pole(brick, x + 4, y + h + 3, z - 4, 1.3, 7, 1.3)
        } else {
          const face = Math.sign(r.z - z) || 1
          for (let f = 4; f < h - 1; f += 3.2) {
            detail(steel, x - 3, y + f, z + face * 8, 3.4, 0.15, 1.2)
            detail(white, x - 3, y + f + 0.57, z + face * 8.46, 3.4, 1, 0.16)
            if (rand() < 0.4) detail(0xb7bbb9, x + 5, y + f + 0.52, z + face * 7.7, 0.86, 0.54, 0.47)
          }
          detail(steel, x + 6.6, y + h / 2, z + face * 7.65, 0.16, h, 0.18)
          box(steel, x + 2, y + h + 0.79, z + 3, 4, 1.6, 3)
        }
        if (town) {
          box(brick, x, y + 1, z, 15.4, 2, 15.4)
          neon(0xffcb70, x, y + 2.6, z, 3, 0.18, 16)
          for (const k of [-1, 1]) detail(steel, x, y + 1.35, z + k * 7.8, 1.9, 2.7, 0.3)
        }
        box(steel, x, y + h, z, 16, 0.66, 16)
        for (let j = 3; j < h; j += 3.2) detail(white, x, y + j, z, 15.4, 0.17, 15.4)
        world.add(x, z, 15, 15, true)
        continue
      }
      if (
        clear > 12 &&
        clear < 44 &&
        rand() <
          (village
            ? 0.82
            : boulevard
              ? 0.43
              : x < -595 && x > -1700 && z > -750
                ? 0.7
                : z > 1450
                  ? 0.09
                  : 0.14)
      ) {
        const localPaint =
          x < -5500
            ? [0x84a8ab, 0xeccba7, 0xb0795e, 0x93b59c]
            : z > 4000
              ? [0xa5ccbd, 0xbf9661, 0xdfd5bc, 0xc17957]
              : [0xeedcb6, 0xa7bab5, 0xc08668, 0x957457]
        const color = localPaint[Math.floor(rand() * 4)]
        const trim = Math.floor(x + z) % 4 === 0 ? masonry : siding
        add(block, trim, color, x, y + 0.55, z, 12, 6, 9)
        world.add(x, z, 12, 9, true)
        add(gable, trim, color, x, y + 4.41, z, 12, 3.53, 10.48)
        const roofColor = [0xb35144, 0x597876, 0x725947, 0x55647b][Math.floor(rand() * 4)]
        if (village && Math.sin(x - z) > 0.3) {
          // A glazed porch, gate and steps on the side facing the lane.
          const k = Math.sign(r.z - z) || 1
          detail(steel, x, y + 2.72, z + 5.25 * k, 3.8, 0.24, 1.9, 0, k * 0.12)
          for (const d of [-1.6, 1.6]) detail(white, x + d, y + 1.4, z + 5.98 * k, 0.14, 2.7, 0.14)
          detail(0x75462c, x, y + 1.17, z + 4.86 * k, 1.36, 2.47, 0.15)
          for (let i = 0; i < 3; i++)
            detail(steel, x, y + 0.095 + i * 0.12, z + (6.1 - i * 0.34) * k, 3, 0.2, 0.44)
          world.add(x, z + 5.35 * k, 3.8, 1.7)
        }
        if (village && clear > 19) {
          for (let k = 0; k < 4; k++)
            detail(k % 2 ? 0x775331 : 0x69763a, x - 7 + k * 0.59, y + 0.1, z, 0.46, 0.25, 7)
          solid(0x935e44, x + 7.9, y + 1, z, 3, 2.2, 5)
          box(steel, x + 7.9, y + 2.2, z, 3.3, 0.24, 5.5)
        }
        if (rand() < 0.38) park(x, z + 7.6)
        for (let i = -8; i <= 8; i += 2) {
          const fy = elevation(x + i, z - 8)
          detail(0x896348, x + i, fy + 0.5, z - 8, 2, 0.96, 0.13)
          detail(white, x + i, fy + 0.55, z - 8, 0.16, 1.34, 0.19)
        }
        world.add(x, z - 8, 17, 0.16)

        for (const s of [-1, 1]) {
          add(block, tiles, roofColor, x, y + 4.75, z + s * 2.35, 13, 0.4, 5.8, 0, s * 0.51)
          for (const dx of [-4, 0, 4]) {
            detail(white, x + dx, y + 2, z + s * 4.54, 2.1, 2.1, 0.18)
            detail(0x283544, x + dx, y + 2, z + s * 4.64, 1.7, 1.74, 0.15)
            if (Math.sin(x + z + dx * s) > 0.025 || (dx === 0 && s > 0))
              add(
                block,
                bright,
                dx === 0 ? 0xffcb83 : 0xffe1b5,
                x + dx,
                y + 2,
                z + s * 4.73,
                1.51,
                1.62,
                0.06,
              )
            detail(white, x + dx, y + 2, z + s * 4.77, 1.7, 0.095, 0.15)
            detail(white, x + dx, y + 2, z + s * 4.75, 0.1, 1.8, 0.12)
          }
        }
        detail(steel, x, y + 6.21, z, 13.4, 0.28, 0.42)
        for (const k of [-1, 1]) detail(white, x, y + 3.46, z + k * 4.96, 13.2, 0.19, 0.22)
        box(brick, x + 3, y + 5.9, z, 1.1, 3, 1)
        for (const s of [-1, 1]) {
          detail(0x754e40, x + 6 * s, y + 1.47, z, 0.22, 3.3, 1.79)
          detail(steel, x + 6.53 * s, y + 3.26, z, 1.6, 0.16, 2.55, 0, 0, -s * 0.2)
          detail(white, x + 6 * s, y + 3.3, z, 0.19, 0.32, 9.3)
        }
        continue
      }
      if (clear > 14 && clear < 42 && x > 1020 && z < -230 && rand() < 0.5) {
        const h = 10 + rand() * 18
        add(block, walls, 0xbda48e, x, y + h / 2 - 2, z, 14, h + 4, 13)
        world.add(x, z, 15, 14, true)
        box(steel, x, y + h, z, 15, 0.8, 14)
        if (rand() < 0.4) {
          pole(brick, x, y + h + 9, z, 3, 19, 3)
          for (let i = 0; i < 3; i++) pole(white, x, y + h + 10 + 3 * i, z, 3.1, 1.4, 3.1)
        }
        continue
      }
      if ((z > 1650 || x < -3000) && !village && clear > 26 && Math.sin(x * 0.021 + z * 0.007) > 0.12) {
        if (rand() < 0.968) continue
        pole(0xc19846, x, y + 0.74, z, 2.1, 1.48, 2.1)
        world.add(x, z, 2, 2)
        continue
      }
      const h = 8 + rand() * 15
      if (clear < 25) {
        for (let n = 0; n < 3; n++)
          add(species[n], forest, 0x98a44e, x + n - 1, y + 0.69, z + 1, 2.4, 1.67, 1, n * 1.14)
      }
      if (clear < 19 && clear > 7) {
        for (let i = 0; i < 3; i++) {
          const u = x + Math.sin(z + i * 2) * 2.3,
            v = z + Math.cos(x + i) * 2.3
          add(shrub, lit, [0x948134, 0x86622a, 0x596331][i], u, elevation(u, v) + 0.42, v, 2.4, 1.3, 1.75)
        }
      }
      if (rand() < 0.09) {
        pole(0x5a3727, x, y + 1, z, 0.5, 4, 0.5)
        for (let j = 0; j < 3; j++)
          add(
            pine,
            lit,
            [0x244439, 0x325343, 0x46654a][j],
            x,
            y + h * (0.38 + j * 0.21),
            z,
            h * (0.42 - j * 0.08),
            h * 0.51,
            h * (0.42 - j * 0.08),
          )
      } else {
        const k = species[Math.floor(rand() * 3)]
        for (const angle of [0, Math.PI / 2, 2.4])
          add(k, forest, 0xffe6c6, x, y + h / 2 - 0.16, z, h * 0.58, h, 1, angle)
      }
      world.add(x, z, 0.58, 0.58)
    }
}
