import { sprint } from './fleet.js'
export const grades = ['D', 'C', 'B', 'A', 'S', 'S+']
// The same physical spec is used for the shop preview, workshop and race grid.
// Cosmetic parts deliberately have no performance value.
export function rating(s) {
  const acceleration = Number(sprint(s))
  const powerWeight = (s.power * 1000) / s.mass
  const value =
    powerWeight * 0.78 +
    s.top * 0.65 +
    s.launch * 14 +
    330 / acceleration +
    s.braking * 7 +
    s.grip * s.turn * 4.4 +
    (s.nitroLevel ?? 0) * 14 -
    185
  return Math.max(100, Math.min(999, Math.round(value)))
}
export const grade = (n) => grades[[350, 440, 535, 630, 730].filter((limit) => n >= limit).length]
export function badge(spec) {
  const score = rating(spec)
  return grade(score) + '  ' + score
}
