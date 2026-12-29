// Metres, seconds, kg, metric horsepower. Top speed is specified in km/h.
export const fleet = [
  {
    id: 'coupe',
    name: 'Orion GT',
    type: 'Купе',
    color: 0x4384ba,
    mass: 1420,
    power: 265,
    top: 238,
    launch: 6.1,
    braking: 11.2,
    grip: 9.6,
    turn: 2.06,
    length: 4.54,
    height: 1.36,
  },
  {
    id: 'sedan',
    name: 'Volna 4S',
    type: 'Седан',
    color: 0xc2c8ce,
    mass: 1650,
    power: 194,
    top: 207,
    launch: 4.45,
    braking: 10,
    grip: 8.7,
    turn: 1.85,
    length: 4.84,
    height: 1.49,
  },
  {
    id: 'hatch',
    name: 'Iskra S',
    type: 'Хетчбэк',
    color: 0xf9a326,
    mass: 1080,
    power: 132,
    top: 188,
    launch: 4.65,
    braking: 10.4,
    grip: 9.3,
    turn: 2.37,
    length: 3.96,
    height: 1.52,
  },
  {
    id: 'sport',
    name: 'Vektor R',
    type: 'Спорткар',
    color: 0xde3934,
    mass: 1320,
    power: 382,
    top: 282,
    launch: 8,
    braking: 12.3,
    grip: 11.2,
    turn: 2.18,
    length: 4.38,
    height: 1.21,
  },
]
export const findCar = (id) => fleet.find((c) => c.id === id) ?? fleet[0]

// Power-limited at speed, traction-limited at launch.
export function thrust(spec, speed) {
  const power = (spec.power * 735.5 * 0.85) / spec.mass
  const limit = spec.top / 3.6
  return Math.min(spec.launch, power / Math.max(1, speed)) - (power / limit) * (speed / limit) ** 2
}
export function sprint(spec) {
  let speed = 0,
    t = 0
  while (speed < 100 / 3.6 && t < 30) {
    speed += thrust(spec, speed) / 120
    t += 1 / 120
  }
  return t.toFixed(1)
}
