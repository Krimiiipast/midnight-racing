import { fleet } from './fleet.js'
import { tuned, earned, condition } from './profile.js'
import { rating, grade, grades } from './performance.js'

const pool = fleet
  .filter((s) => !s.local)
  .flatMap((base) =>
    [0, 1, 2].map((level) => {
      const spec = tuned(base, { engine: level, brakes: level, suspension: level })
      return { spec, level, score: rating(spec) }
    }),
  )
const styles = ['Техник', 'Атакующий', 'Осторожный', 'Универсал']
export function eligibility(profile, course, spec) {
  if (!earned(profile, course.unlock)) return condition(profile, course.unlock)
  if (course.minimum && rating(spec) < course.minimum)
    return 'Нужно ' + grade(course.minimum) + ' · ' + course.minimum + ' PI'
  return ''
}
// Rank against a frozen catalog of attainable builds, never against live
// position or elapsed time. The driver keeps part of the upgrade advantage.
export function match(spec, course, n, difficulty, random) {
  const score = rating(spec)
  const base = fleet.find((c) => c.id === spec.id) ?? spec
  const target = score - 0.27 * Math.max(0, score - rating(base)) + [-35, 0, 20][difficulty]
  const used = new Map()
  const colors = [
    0xff7129, 0x743ac2, 0x46c9df, 0xe8c777, 0x9f253f, 0x2a867d, 0xc0cfeb, 0xe74884, 0x6180de, 0xe6e1d7,
    0x95c24b,
  ]
  return Array.from({ length: n }, (_, i) => {
    const aim = target + ((i % 5) - 2) * 13 + random() * 14
    const candidates = pool.filter((x) =>
      course.duel ? x.spec.name === course.duel : course.police ? x.spec.id === 'sedan' : true,
    )
    function cost(x) {
      const tierGap = Math.abs(grades.indexOf(grade(score)) - grades.indexOf(grade(x.score)))
      return (
        Math.abs(x.score - aim) +
        tierGap * 21 +
        65 * (used.get(x.spec.id) ?? 0) +
        (x.spec.id === spec.id ? 17 : 0)
      )
    }
    const car = candidates.reduce((a, b) => (cost(a) <= cost(b) ? a : b))
    used.set(car.spec.id, (used.get(car.spec.id) ?? 0) + 1)
    const style = (i + Math.floor(random() * 4)) % 4
    const skill = [0.73, 0.86, 0.956][difficulty] + (random() - 0.5) * 0.064
    return Object.freeze({
      ...car,
      spec: Object.freeze(car.spec),
      style,
      character: styles[style],
      skill,
      color: colors[i],
      kit: (i + car.level) % 3,
      pace: (car.spec.top / 3.6) * skill,
      accel: car.spec.launch * skill,
      seed: random() * 6.28 + i * 1.12,
    })
  })
}
export function gridSlot(course, total, slot) {
  const p = course.points[0]
  const lane = total === 1 ? 0 : slot % 2 ? 2.45 : -2.45
  const at =
    total === 1
      ? 0
      : course.police
        ? slot === 0
          ? 0
          : -9 - slot * 5
        : 1 + 7 * (Math.floor((total - 1) / 2) - Math.floor(slot / 2)) + (slot % 2 ? -1 : 0)
  return {
    at,
    lane,
    x: p.x + p.dx * at - p.dz * lane,
    z: p.z + p.dz * at + p.dx * lane,
    yaw: Math.atan2(p.dx, -p.dz),
  }
}

// Only draw distance is a graphics option. Physical opponents see the same cars.
export function raceTraffic(all, course, grid) {
  if (course.closed || course.id === 'autodrome') return []
  const wide = ['sprint0', 'bridges', 'final', 'banks', 'carbon'].includes(course.id)
  const count = wide ? 10 : course.total > 1800 ? 4 : grid.length > 5 ? 5 : 7
  return all.filter((t) => (t.id % 10 < count || t.type) && Math.hypot(t.x - course.x, t.z - course.z) > 55)
}
