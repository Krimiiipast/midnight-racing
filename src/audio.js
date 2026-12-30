import { clamp } from './drive.js'

// Original engine and tyre synthesis. A fixed bank of voices never stacks
// additional sources when the driver repeatedly taps a key.
export function sound() {
  const ctx = new AudioContext()
  const ramp = (param, value, t = 0.065) => param.setTargetAtTime(value, ctx.currentTime, t)
  function bus(dest) {
    const g = ctx.createGain()
    g.gain.value = 0
    g.connect(dest)
    return g
  }
  const compressor = ctx.createDynamicsCompressor()
  compressor.connect(ctx.destination)
  const master = bus(compressor),
    engine = bus(master),
    surround = bus(master),
    fx = bus(master)
  function tone(dest, type) {
    const node = ctx.createOscillator(),
      gain = bus(dest)
    node.type = type
    node.connect(gain)
    node.start()
    return { node, gain: gain.gain }
  }
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  const noise = ctx.createBufferSource()
  noise.buffer = buffer
  noise.loop = true
  noise.start()
  function band(dest, hz, q) {
    const f = ctx.createBiquadFilter(),
      g = bus(dest)
    f.type = 'bandpass'
    f.frequency.value = hz
    f.Q.value = q
    noise.connect(f).connect(g)
    return g.gain
  }
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.connect(engine)
  const motor = tone(filter, 'sawtooth'),
    pulse = tone(filter, 'triangle'),
    exhaust = tone(engine, 'sine')
  const intake = tone(filter, 'triangle'),
    rumble = tone(engine, 'triangle'),
    siren = tone(fx, 'sine')
  const city = band(surround, 132, 0.65),
    wind = band(surround, 720, 1.5),
    rainfall = band(surround, 3900, 0.7),
    scrape = band(fx, 2100, 1.2)
  const tyres = band(fx, 1520, 2.4),
    spin = band(fx, 2600, 4),
    boost = band(fx, 610, 0.5),
    crash = band(fx, 120, 0.6)
  const air = band(surround, 380, 0.7),
    ignition = band(engine, 183, 0.8),
    gravel = band(engine, 97, 0.7)
  const passing = Array.from({ length: 4 }, () => {
    const pan = ctx.createStereoPanner()
    pan.connect(surround)
    return { ...tone(pan, 'triangle'), pan: pan.pan }
  })
  let startTime = -2,
    lastImpact = -1,
    previous = 0
  function update({ player: p, rpm, impact, traffic, police, rural, rain }, input) {
    const now = ctx.currentTime,
      age = now - startTime
    const gas = Number(input.up || input.down),
      speed = Math.abs(p.v)
    const start = age < 1.32 ? Math.sin((Math.PI * age) / 1.32) ** 2 : 0
    const rev = clamp(
      rpm + start * 0.41 + (input.hand && gas ? 0.33 : 0) + Math.max(0, previous - rpm) * 0.24,
      0.09,
      1.08,
    )

    const shift = previous - rpm > 0.32 && gas && speed > 4
    const muscle = p.spec.type === 'Маслкар'
    const sport = ['sport', 'kaido', 'blitz', 'phantom', 'arrow'].includes(p.spec.id)
    previous = rpm
    const classic = p.spec.id === 'classic' || p.spec.id === 'mustang'
    const modern = ['blitz', 'giulia', 'phantom'].includes(p.spec.id)
    const pitch =
      (muscle ? 16 : modern ? 30 : classic ? 19 : sport || p.spec.local ? 32 : 24) +
      (1600 / p.spec.mass) * 9 +
      p.spec.power * 0.019
    const hz = pitch * (0.62 + rev * 3.1) + Math.sin(now * 29) * (classic ? 2.45 : 0.74)
    ramp(filter.frequency, 160 + p.spec.power * 0.65 + rev * 480 + gas * 380)
    ramp(rumble.node.frequency, hz * 0.751 + Math.sin(now * 24) * 1.3)
    ramp(rumble.gain, muscle ? (0.11 + 0.09 * gas) * (0.86 + 0.14 * Math.sin(now * 39)) : 0.018)
    ramp(intake.node.frequency, hz * (sport ? 3.02 : 2.52))
    ramp(intake.gain, (sport ? 0.091 : 0.028) * (rev + 0.3 * gas))
    ramp(city, rural ? 0.018 : 0.13, 0.7)
    ramp(wind, rural ? 0.11 + 0.025 * Math.sin(now * 0.92) : 0.02, 0.7)
    ramp(rainfall, Number(rain || 0) * 0.09, 0.35)
    ramp(motor.node.frequency, hz, 0.041)
    ramp(pulse.node.frequency, hz * (p.spec.power > 300 ? 2.01 : 1.51))
    ramp(exhaust.node.frequency, hz * 0.502)
    ramp(motor.gain, 0.069 + gas * 0.103 + start * 0.12)
    ramp(pulse.gain, 0.054 + rev * 0.07)
    ramp(exhaust.gain, (muscle ? 0.16 : modern ? 0.08 : 0.11) + rev * 0.08 + (shift ? 0.15 : 0))
    ramp(ignition, age < 0.29 ? 0.83 : 0, 0.04)
    ramp(
      gravel,
      (gas + start) * (classic ? 0.35 : 0.23) +
        p.damage * 0.46 +
        (shift ? 0.55 : 0) +
        Math.min(0.4, (p.grit ?? 0) * speed * 0.035),
    )
    ramp(air, Math.min(0.4, speed * 0.006))
    ramp(
      tyres,
      (p.grit ?? 0) * Math.min(0.22, Math.abs(p.v) * 0.013) +
        clamp((Math.abs(p.side) - 1.9) * 0.053, 0, 0.54),
    )
    ramp(spin, gas && ((speed < 6 && p.accel > 4) || input.hand) ? 0.32 : 0)
    ramp(boost, p.boost ? 0.48 : 0)
    if (impact > 3 && now - lastImpact > 0.16) {
      lastImpact = now
      scrape.cancelScheduledValues(now)
      ramp(scrape, Math.min(0.4, impact * 0.023), 0.008)
      scrape.setTargetAtTime(0, now + 0.017, 0.06)
      crash.cancelScheduledValues(now)
      ramp(crash, Math.min(1.7, impact * 0.079), 0.006)
      crash.setTargetAtTime(0, now + 0.03, 0.114)
    }
    const s = Math.sin(p.yaw),
      c = Math.cos(p.yaw)
    const nearby = []
    for (const a of traffic) {
      const x = a.x - p.x,
        z = a.z - p.z,
        d2 = x * x + z * z
      if (d2 < 75 * 75 && a.finish == null) nearby.push({ a, x, z, d: Math.max(1, Math.sqrt(d2)) })
    }
    nearby.sort((a, b) => a.d - b.d)
    ramp(siren.node.frequency, 790 + 260 * Math.sin(now * (police === 3 ? 5 : 3)), 0.033)
    ramp(siren.gain, police && nearby.length ? 0.082 / (1 + nearby[0].d / 21) : 0, 0.12)
    passing.forEach(({ node, gain, pan }, i) => {
      if (!nearby[i]) {
        ramp(gain, 0)
        return
      }
      const { a, x, z, d } = nearby[i]
      const radial = ((p.v * s - a.v * Math.sin(a.yaw)) * x + (a.v * Math.cos(a.yaw) - p.v * c) * z) / d
      ramp(pan, clamp((x * c + z * s) / d, -1, 1))
      ramp(
        node.frequency,
        (({ tram: 195, trolley: 244, bus: 42, minibus: 63, truck: 38 }[a.type] ?? 66) +
          a.v * (a.type === 'trolley' ? 12 : 3.5)) *
          clamp(340 / (340 - radial), 0.73, 1.36),
      )
      ramp(gain, 0.24 / (1 + (d / 10) ** 2))
    })
  }
  return {
    resume: () => ctx.resume(),
    start() {
      startTime = ctx.currentTime
    },
    update,
    settings(level, car, environment, effects) {
      ramp(master.gain, level, 0.035)
      ramp(engine.gain, car)
      ramp(surround.gain, environment)
      ramp(fx.gain, effects)
    },
  }
}
