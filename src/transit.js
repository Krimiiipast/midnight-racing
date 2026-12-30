// Fixed corridors. All route coordinates are also used by the scenery and atlas.
export const lines = [
  {
    type: 'tram',
    number: 3,
    name: 'Трамвай',
    vertical: true,
    axis: -275,
    stops: [-516, -244, 76, 332, 506],
    length: 11.2,
  },
  {
    type: 'trolley',
    number: 1,
    name: 'Троллейбус',
    vertical: false,
    axis: 267,
    stops: [-508, -357, 65, 215, 491],
    length: 9.6,
  },
  {
    type: 'bus',
    number: 7,
    name: 'Автобус',
    vertical: true,
    axis: 0,
    stops: [-490, -209, 65, 214, 476],
    length: 8.4,
  },
  {
    type: 'minibus',
    number: 14,
    name: 'Маршрутка',
    vertical: false,
    axis: 0,
    stops: [-521, -368, -78, 212, 336, 505],
    length: 5.7,
  },
]
const lane = 6.9
export function point(line, t, d) {
  return line.vertical ? [line.axis - d, t] : [t, line.axis + d]
}
export const stops = lines.flatMap((l) =>
  l.stops.map((t) => {
    const [x, z] = point(l, t, 11.8)
    return { x, z, name: l.name + ' №' + l.number, icon: 'Т', color: '#8dabef' }
  }),
)
export function municipal() {
  return lines.flatMap((l) => {
    const path = []
    for (const s of [1, -1]) {
      const list = s === 1 ? l.stops : [...l.stops].reverse()
      for (const t of list) path.push([...point(l, t, s * lane), true])
      for (let j = 1; j < 12; j++) {
        const a = (j * Math.PI) / 12
        path.push(point(l, list.at(-1) + s * lane * Math.sin(a), s * lane * Math.cos(a)))
      }
    }
    return [0, path.length / 2].map((i, n) => {
      const [x, z] = path[i]
      return {
        x,
        z,
        path,
        step: i + 1,
        v: 0,
        wait: 2 + n,
        speed: l.type === 'minibus' ? 14 : 11,
        length: l.length,
        type: l.type,
        yaw: Math.atan2(path[i + 1][0] - x, z - path[i + 1][1]),
      }
    })
  })
}
export function lineScenery({ box, detail, neon, label }) {
  for (const l of lines) {
    const first = l.stops[0],
      last = l.stops.at(-1)
    const draw = (color, t, y, d, len, height, w, fn = detail) => {
      const [x, z] = point(l, t, d)
      fn(color, x, y, z, l.vertical ? w : len, height, l.vertical ? len : w)
    }
    for (const s of [-1, 1]) {
      for (const t of l.stops) {
        const [x, z] = point(l, t, s * 12.7)
        draw(0x243b52, t, 2.95, s * 12.7, 5, 0.22, 2.5, box)
        draw(0x3c596a, t, 1.49, s * 13.7, 5, 3, 0.18)
        draw(0xc89144, t, 0.61, s * 13, 3.8, 0.18, 0.61)
        draw(0xffdfb1, t, 2.78, s * 12, 4, 0.09, 0.16, neon)
        label(l.name + ' ' + l.number, '#196494', x, 3.32, z, 4.7, l.vertical ? Math.PI / 2 : 0)
      }
      if (l.type === 'bus' || l.type === 'minibus') continue
      for (let i = first; i < last; i += 30) {
        const size = Math.min(last - i, 30)
        draw(0x343b40, i, 3.4, s * 11.3, 0.16, 7, 0.16, box)
        draw(0x343b40, i, 6.1, s * 8.6, 0.15, 0.13, 5.4)
        for (const k of [-1, 1]) {
          draw(0x1d2123, i + size / 2, 5.91, s * lane + k * 0.28, size, 0.064, 0.053, box)
          if (l.type === 'tram')
            draw(0x85848a, i + size / 2, 0.029, s * lane + k * 0.76, size, 0.044, 0.135, box)
        }
      }
      if (l.type === 'tram') {
        for (const k of [-1, 1])
          for (let i = 0; i < 18; i++) {
            const a = ((i + 0.5) * Math.PI) / 18,
              r = lane + 0.76 * k
            box(
              0x878792,
              l.axis + r * Math.cos(a),
              0.029,
              (s === 1 ? last : first) + s * r * Math.sin(a),
              0.14,
              0.043,
              r * 0.18,
              -s * a,
            )
          }
        const z = s === 1 ? last : first
        label(s === 1 ? 'ДЕПО № 3' : 'КОНЕЧНАЯ', '#a34329', l.axis + 13, 4, z, 6, Math.PI / 2)
      }
    }
  }
}
