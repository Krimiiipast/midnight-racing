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
    id: 'sport',unlock:'first',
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

 {id:'tourer',name:'Astra L',type:'Седан',color:0x507764,mass:1820,power:301,top:246,launch:5.7,braking:11.4,grip:10.4,turn:1.9,length:5.03,height:1.54,unlock:'courier'},
 {id:'mini',name:'Runa RS',type:'Хетчбэк',color:0x16a8a2,mass:1160,power:218,top:223,launch:5.95,braking:11.7,grip:10.2,turn:2.41,length:3.74,height:1.43,unlock:'explore'},
 {id:'retro',name:'Zenit V8',type:'Купе',color:0x843d67,mass:1645,power:348,top:253,launch:6.5,braking:10.75,grip:8.1,turn:2.15,length:4.91,height:1.32,unlock:'drift'},
 {id:'arrow',name:'Strela X',type:'Спорткар',color:0xf07221,mass:1265,power:459,top:311,launch:8.8,braking:13,grip:12,turn:2.03,length:4.56,height:1.14,unlock:'series'},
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
