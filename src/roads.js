export const border = { x: 1700, z: 1460, east: 2590, south: 4720 }
export const bridges = [-565, 0, 565, 1360]
export const river = (z) => 833 + 41 * Math.sin(z * 0.004) + 20 * Math.sin(z * 0.009)
export const inCore = (x, z) => Math.max(Math.abs(x), Math.abs(z)) <= 576
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x))
export function elevation(x, z) {
  const edge = smooth((Math.max(Math.abs(x), Math.abs(z)) - 580) / 260)
  const valley = smooth((Math.abs(x - river(z)) - 103) / 210)
  if (!edge || !valley) return 0
  const hills =
    21 +
    14 * Math.sin(x * 0.006 + z * 0.003) +
    10 * Math.cos(z * 0.009 - x * 0.002) +
    6 * Math.sin(x * 0.012) * Math.cos(z * 0.013)
  let flat = 268 * 268
  for (const l of lots) flat = Math.min(flat, (x - l.x) ** 2 + (z - l.z) ** 2)
  return 0.62 * edge * valley * hills * smooth((Math.sqrt(flat) - 98) / 170)
}

export const circles = [
  [1330, 2120],
  [-864, 0],
  [1140, 0],
]
export const workshops = [
  { x: 2010, z: 4110, name: 'Пригорское · мастерская', site: [2025, 4110] },
  { x: 4, z: 53, name: 'Центральный бокс', site: [18, 53] },
  { x: 1140, z: 190, name: 'Гараж за рекой', site: [1162, 190] },
  { x: -1009, z: 733, name: 'Западный сервис', site: [-998, 733] },
]
export const stations=[
 {x:192,z:215,name:'АЗС · Крупской'},
 {x:1510,z:2790,name:'АЗС · Рославльское шоссе'},
 {x:1140,z:190-38,name:'АЗС · Заречье'}
].map(s=>({...s,kind:'fuel'}))
export const washes=[[1510,2790],[192,215],[2000,4110]].map(([x,z])=>({x:x-25,z:z+20,kind:'wash',name:'Автомойка'}))
export const services=[...workshops,...stations,...washes]
export const lots = [
  { x: 2000, z: 4110, w: 95, d: 84, name: 'Пригорское' },
  { x: 1510, z: 2790, w: 90, d: 76, name: 'АЗС · Рославльское шоссе' },
  { x: 2210, z: 2290, w: 80, d: 76, name: 'Богородицкое' },
  { x: 1880, z: 3790, w: 78, d: 80, name: 'Вербовка' },
  { x: -1060, z: -435, w: 151, d: 116, name: 'ТЦ «Орбита»' },
  { x: 1300, z: -565, w: 159, d: 126, name: 'ТЦ «Пассаж»' },
  { x: -1020, z: 760, w: 83, d: 90, name: 'Западный сервис' },
  { x: 1140, z: 190, w: 88, d: 92, name: 'Гараж за рекой' },
  { x: 275, z: 968, w: 161, d: 122, name: 'Южный парк' },
]
export const secrets = [
  { x: -1450, z: -925, name: 'Каменный маяк' },
  { x: 1420, z: 1050, name: 'Забытая обсерватория' },
  { x: -653, z: 1195, name: 'Лесная часовня' },
  { x: 695, z: -835, name: 'Причал' },
]
export const places = [
  ...secrets,
  lots[1],
  { x: 2150, z: 2320, name: 'Богородицкое' },
  { x: 1790, z: 3780, name: 'Вербовка' },
  { x: 1170, z: 1700, name: 'Южный выезд' },
  ...lots.filter((l) => l.w > 100),
  { x: 36, z: -49, name: 'Собор' },
  { x: -340, z: 60, name: 'Крепость' },
  { x: 697, z: 315, name: 'Набережная' },
]

// Roads are expressed in world metres. Round over bends without moving the endpoints.
// These junctions also serve as road endpoints. Keep them on both
// centrelines instead of rounding one branch away from the other.
const junctions = new Set([
  '995,1360',
  '1350,926',
  '1090,830',
  '1850,2010',
  '565,1125',
  '1880,3790',
  '1510,2700',
  '2000,4230',
  '1000,565',
])
function curve(nodes) {
  const path = [nodes[0]]
  for (let i = 1; i < nodes.length - 1; i++) {
    const [x, z] = nodes[i]
    if (junctions.has(x + ',' + z)) {
      path.push([x, z])
      continue
    }
    function towards([a, b]) {
      const f = Math.min(0.32, 38 / Math.hypot(a - x, b - z))
      return [x + (a - x) * f, z + (b - z) * f]
    }
    const a = towards(nodes[i - 1]),
      b = towards(nodes[i + 1])
    for (let n = 0; n <= 6; n++) {
      const u = n / 6,
        v = 1 - u
      path.push([v * v * a[0] + 2 * u * v * x + u * u * b[0], v * v * a[1] + 2 * u * v * z + u * u * b[1]])
    }
  }
  path.push(nodes.at(-1))
  return path
}
export const roads = []
function road(w, ...points) {
  roads.push({ w, path: curve(points),surface:({5:'mud',6:'sand',7:'dirt',8:'gravel',9:'old'})[w]??'asphalt' })
}
for (const z of bridges.slice(0, 3)) road(17, [565, z], [1050, z], [1510, z])
road(
  12,
  [695, -835],
  [695, -565],
  [695, -260],
  [695, 0],
  [695, 315],
  [695, 565],
  [578, 795],
  [275, 968],
  [0, 950],
  [-220, 1065],
  [-550, 1020],
  [-840, 925],
  [-1020, 760],
)
road(
  13,
  [1000, -920],
  [1000, -565],
  [1000, -255],
  [1000, 0],
  [1010, 296],
  [1000, 565],
  [1090, 830],
  [1350, 926],
  [1560, 755],
  [1510, 565],
  [1550, 315],
  [1510, 0],
  [1550, -270],
  [1510, -565],
  [1450, -795],
  [1170, -940],
  [1000, -920],
)
road(12, [1140, -565], [1140, 0], [1140, 190], [1260, 403], [1300, 565], [1250, 890])
road(10, [1000, -264], [1190, -330], [1300, -300], [1430, -260], [1540, -290])
road(9, [1300, -565], [1300, -300], [1390, -113], [1420, 0])
road(8, [1350, 926], [1420, 1050])
road(9, [1015, 285], [1215, 326], [1450, 300], [1540, 306])
road(14, [-565, 0], [-864, 0], [-1122, 27], [-1300, -53], [-1510, -200])
road(
  15,
  [-565, -565],
  [-865, -565],
  [-1060, -435],
  [-1370, -480],
  [-1510, -200],
  [-1480, 100],
  [-1350, 325],
  [-1270, 540],
  [-1020, 760],
  [-790, 731],
  [-565, 565],
)
road(11, [-565, 267], [-864, 267], [-1122, 350], [-1350, 325])
road(12, [-865, -565], [-864, 0], [-864, 267], [-913, 482], [-1020, 760])
road(11, [-565, -303], [-860, -303], [-1060, -435], [-1122, 27], [-1122, 350], [-1020, 760])
road(7, [-1122, 350], [-1234, 177], [-1370, 214])
road(8, [-1365, -470], [-1390, -716], [-1450, -925])
road(
  13,
  [-865, -565],
  [-930, -793],
  [-760, -985],
  [-565, -1130],
  [-275, -1065],
  [0, -1125],
  [320, -1006],
  [576, -1150],
  [695, -835],
)
road(12, [-275, -565], [-302, -734], [-540, -828], [-760, -985])
road(10, [0, -565], [48, -740], [0, -1125])
road(9, [412, -565], [412, -821], [320, -1006])
road(7, [-302, -734], [-70, -802], [48, -740], [415, -810])
road(8, [0, -1125], [-114, -1280], [-362, -1290])
road(12, [0, 565], [8, 780], [0, 950])
road(
  12,
  [290, 565],
  [342, 730],
  [320, 944],
  [275, 968],
  [185, 1170],
  [-150, 1270],
  [-405, 1180],
  [-550, 1020],
)
road(10, [-275, 565], [-204, 793], [-220, 1065])
road(8, [-550, 1020], [-690, 1117], [-653, 1195])
road(9, [-565, 565], [-465, 786], [-550, 1020])
road(7, [12, 779], [-210, 797], [-465, 786])
// Compressed southeast corridor. Split at junctions to keep the three
// village approaches connected to the same centreline as the race routes.
export const highway = curve([
  [290, 565],
  [342, 730],
  [440, 972],
  [565, 1125],
  [659, 1360],
  [995, 1360],
  [1150, 1590],
  [1250, 1860],
  [1330, 2120],
  [1410, 2380],
  [1510, 2700],
  [1510, 2930],
  [1610, 3220],
  [1780, 3510],
  [1880, 3790],
  [2000, 3980],
  [2000, 4230],
  [2160, 4560],
])
roads.push({ w: 16, path: highway })
road(12, [565, 565], [578, 795], [565, 1125])
road(12, [320, 944], [450, 990], [578, 795])
road(12, [1000, 565], [1090, 830], [1030, 1100], [995, 1360])
road(11, [1350, 926], [1660, 1140], [1890, 1660], [1850, 2010], [1680, 2150], [1330, 2120])
road(11, [1330, 2120], [1130, 2080], [1030, 2210], [1060, 2450], [1190, 2650], [1510, 2790])
road(
  10,
  [1850, 2010],
  [2090, 2100],
  [2210, 2290],
  [2330, 2490],
  [2150, 2650],
  [1890, 2800],
  [1590, 2700],
  [1510, 2700],
)
road(8, [2210, 2290], [2050, 2360], [1840, 2310], [1680, 2150])
road(9, [1190, 2650], [1090, 2990], [1220, 3270], [1170, 3550], [1420, 3650], [1630, 3750], [1880, 3790])
road(10, [1890, 2800], [1930, 3110], [2110, 3340], [2030, 3560], [1880, 3790])
road(
  8,
  [1420, 3650],
  [1470, 3880],
  [1700, 4170],
  [2000, 4230],
  [2270, 4190],
  [2320, 3990],
  [2150, 3890],
  [2000, 3980],
)
road(8, [1880, 3790], [1720, 3920], [1620, 4070])
road(8, [2000, 4110], [1840, 4090], [1700, 4170])
road(7, [2270, 4190], [2370, 4340], [2250, 4470], [2160, 4560])
road(8, [1610, 3220], [1400, 3200], [1220, 3270])
road(7, [1400, 3200], [1370, 3050])
road(8, [2101, 3341], [2330, 3300], [2400, 3170])
for (const [x, z] of circles) {
  roads.push({
    w: 13,
    path: Array.from({ length: 49 }, (_, i) => [
      x + 27 * Math.cos((i * Math.PI) / 24),
      z + 27 * Math.sin((i * Math.PI) / 24),
    ]),
  })
}
export const segments = roads.flatMap(({ w, path,surface }) =>
  path.slice(1).map(([b, d], i) => {
    const [a, c] = path[i]
    return { a, b, c, d, w,surface, length: Math.hypot(b - a, d - c) }
  }),
)
export function closest(x, z, list = segments) {
  let best = { dist: Infinity }
  for (const { a, b, c, d, w,surface, length } of list) {
    const f = Math.min(1, Math.max(0, ((x - a) * (b - a) + (z - c) * (d - c)) / (length * length)))
    const px = a + f * (b - a),
      pz = c + f * (d - c),
      dist = Math.hypot(px - x, pz - z)
    if (dist < best.dist) best = { x: px, z: pz, dist, w,surface, yaw: Math.atan2(b - a, c - d) }
  }
  return best
}
export function outerDistrict(x, z) {
  if (z > 3890) return 'Пригорское'
  if (z > 3440) return 'Вербовка'
  if (z > 1450) return x > 1740 && z < 2700 ? 'Богородицкое' : z > 2300 ? 'Рославльское шоссе' : 'Южный выезд'
  if (Math.abs(x - river(z)) < 145) return 'Днепровская набережная'
  if (x > 980) return z < 0 ? 'Заречный' : 'Сосновый бор'
  if (z < -600) return 'Северные высоты'
  if (x < -580) return z > 360 ? 'Малиновка' : 'Красный тракт'
  return 'Южные холмы'
}

export function alignSlope(model, { x, z, yaw }) {
  const s = Math.sin(yaw),
    c = Math.cos(yaw)
  const grade = (a, b) => Math.atan((elevation(x + a, z + b) - elevation(x - a, z - b)) * 0.5)
  model.rotation.set(grade(s, -c), -yaw, grade(c, s), 'YXZ')
  model.position.y = elevation(x, z)
}

export const badges = [
  { x: -275, z: 130, name: 'Стена' },
  { x: 124, z: -415, name: 'Башня' },
  { x: 695, z: 402, name: 'Днепр' },
  { x: 1510, z: 2860, name: 'Магистраль' },
  { x: 2000, z: 4030, name: 'Село' },
]
export const barn = { x: 1370, z: 3050, name: 'Ангар' }

export const surfaces={
 // grip, resistance, roughness, soil transfer per metre, colour
 asphalt:[1,0,0,0,'#44444a'],old:[.91,.014,.19,.00002,'#616065'],
 wet:[.81,.018,.05,.000035,'#303a45'],gravel:[.71,.046,.53,.00055,'#847861'],
 sand:[.56,.127,.65,.001,'#c19c60'],dirt:[.64,.073,.55,.0017,'#966541'],
 mud:[.39,.19,.86,.004,'#593e2c'],grass:[.54,.092,.68,.0012,'#77713f']
}
export function surfaceAt(x,z,wet){
 let kind='asphalt'
 if(!inCore(x,z)&&!lots.some(l=>Math.abs(x-l.x)<l.w/2&&Math.abs(z-l.z)<l.d/2)){
  const r=closest(x,z)
  kind=r.dist<r.w/2?(r.surface??'asphalt'):r.dist<r.w/2+2?'gravel':'grass'
 }
 if(wet>.45){
  if(kind==='asphalt')return 'wet'
  if(kind==='dirt'||kind==='grass')return 'mud'
 }
 return kind
}
