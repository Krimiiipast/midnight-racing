import { bodyKit, lampColors } from './body-kit.js'
import { paintSurface } from './finish.js'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { modelBytes } from './imports.js'
import { parts } from './profile.js'
import { haze } from './textures.js'

export async function importedCar(spec) {
  const loader = new GLTFLoader(new T.LoadingManager())
  loader.manager.setURLModifier((url) => {
    if (!url.startsWith('blob:')) throw Error('Только встроенные ресурсы')
    return url
  })
  const { scene: root } = await loader.parseAsync(await modelBytes(spec.id), '')
  const body = root.getObjectByName('Body'),
    materials = new Map(),
    panels = []
  const wheels = ['FL', 'FR', 'RL', 'RR'].map((n) => root.getObjectByName(n))
  root.traverse((o) => {
    if (!o.isMesh) return
    o.castShadow = true
    o.receiveShadow = true
    const key = o.material.name.split('_')[0]
    if (key === 'paint') {
      const paint = new T.MeshPhysicalMaterial()
      T.MeshStandardMaterial.prototype.copy.call(paint, o.material)
      paint.defines = { STANDARD: '', PHYSICAL: '' }
      paint.clearcoat = 0.88
      paint.clearcoatRoughness = 0.14
      o.material = paint
    }
    const m = o.material
    for (const map of [m.map, m.normalMap]) if (map) map.anisotropy = 4
    if (key === 'lens' || key === 'glass') {
      m.depthWrite = false
      m.transparent = true
      m.side = T.FrontSide
    }

    if (!materials.has(key)) materials.set(key, new Set())
    materials.get(key).add(m)

    if (key === 'paint') {
      m.envMapIntensity = 1.38
      const pos = o.geometry.attributes.position
      panels.push([pos, pos.array.slice()])
    }
    if (key === 'light') m.emissive.setHex(0x9caec2)
  })
  const fade = haze()
  const shadow = new T.Mesh(
    new T.PlaneGeometry(3.9, 6.9),
    new T.MeshBasicMaterial({ color: 0x03050a, map: fade, transparent: true, depthWrite: false }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.045
  root.add(shadow)
  const fire = new T.Group()
  for (const s of [-1, 1]) {
    const mesh = new T.Mesh(new T.ConeGeometry(0.079, 0.74, 12), new T.MeshBasicMaterial({ color: 0x77deff }))
    mesh.rotation.x = Math.PI / 2
    mesh.position.set(s * 0.57, 0.21, spec.length / 2 + 0.24)
    fire.add(mesh)
  }
  root.add(fire)
  const smoke = new T.Sprite(
    new T.SpriteMaterial({ map: fade, transparent: true, opacity: 0.46, depthWrite: false, color: 0x68676a }),
  )
  smoke.scale.set(1.7, 2, 1)
  root.add(smoke)
  let last = -1,
    base = spec.color
  const finish = paintSurface(spec, materials.get('paint') ?? [])
  const kit = bodyKit(spec, body, wheels)
  let ride = 0,
    tint = 0.58
  function customize(build, look) {
    base = parts.body[1 + build.body][2] ?? spec.color
    const colors = look?.colors ?? {}
    finish.apply(look, base)
    ride = (build.stance ?? 0) * 0.025
    tint = [0.51, 0.74, 0.92][build.tint ?? 0]
    last = -1
    kit(build, colors, colors.body ?? base)
    for (const m of materials.get('light') ?? []) m.emissive.setHex(lampColors[build.lights ?? 0])
    for (const m of materials.get('rim') ?? []) m.color.set(colors.rims ?? parts.metal[1 + build.metal][2])
  }
  function update(p, dt) {
    root.position.x = p.x
    root.position.z = p.z
    for (const w of wheels) {
      w.userData.rest ??= w.position.y
      w.position.y =
        w.userData.rest + (p.bounce ?? 0) * Math.sign(w.position.z) * 0.46 - Math.min(0.06, p.lift ?? 0)
      w.rotation.order = 'YXZ'
      w.rotation.x -= (p.v * dt) / Math.max(0.26, w.position.y)
      if (w.position.z < 0) w.rotation.y = -p.steer * 0.43
    }
    body.rotation.z = p.roll ?? 0
    body.rotation.x = p.pitch ?? 0
    body.position.y = -Math.max(ride, (p.spec.suspension ?? 0) * 0.016) + (p.bounce ?? 0)
    fire.visible = !!p.boost
    smoke.visible = p.damage > 0.72
    smoke.position.set(0, 1.25 + 0.32 * Math.sin(performance.now() * 0.005), -1.42)
    finish.soil(p.dirt)
    for (const m of materials.get('rear') ?? [])
      m.emissive.setHex(p.brake ? 0xff2211 : p.lit === false ? 0x170102 : 0x8c0504)
    for (const m of materials.get('light') ?? [])
      m.emissiveIntensity = p.front > 0.37 || p.lit === false ? 0 : 0.46
    if (last === p.damage) return
    last = p.damage
    for (const m of materials.get('glass') ?? []) m.opacity = Math.min(0.98, tint + p.damage * 0.25)
    for (const [pos, orig] of panels) {
      for (let i = 0; i < pos.count; i++) {
        const x = orig[3 * i],
          y = orig[3 * i + 1],
          z = orig[3 * i + 2]
        const k = Math.max(0, Math.abs(z) - spec.length * 0.33) * (z < 0 ? p.front : p.rear)
        pos.setXYZ(
          i,
          x * (1 - 0.09 * p.sideDamage * Math.max(0, 1 - Math.abs(z))),
          y + k * (0.22 + 0.06 * Math.sin(20 * x)),
          z - Math.sign(z) * k * 0.36,
        )
      }
      pos.needsUpdate = true
    }
  }

  return { root, update, customize }
}
