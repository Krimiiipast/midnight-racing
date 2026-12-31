import { vehicleLights } from './lighting.js'
import { conditions } from './weather.js'
import { raceTraffic } from './competition.js'
import { municipal } from './transit.js'
import { rearView } from './mirror.js'
import { atmosphere, spray } from './weather.js'
import { zoneAt, districtAt, streets } from './navigation.js'
import { terrain } from './terrain.js'
import { elevation, alignSlope, inCore } from './roads.js'
import * as T from 'three'
import { Events } from './race.js'
import { atlas } from './atlas.js'
import { career, buildFor, save, tuned, level, money, repairCost } from './profile.js'
import { raceView } from './event-view.js'
import { maple } from './textures.js'
import { puddles, lightTrails } from './puddles.js'
import { buildCity } from './city.js'
import { chase } from './camera.js'

import { findCar } from './fleet.js'
import { factoryCar, trafficPool } from './car.js'
import {
  repair,
  drive,
  spawn,
  roadsX,
  roadsZ,
  width,
  makeTraffic,
  moveTraffic,
  resetToRoad,
  damp,
  randomSeed,
} from './drive.js'

const $ = (s) => document.querySelector(s)

const speedometer = $('#speed span'),
  shift = $('#shift'),
  meter = $('.rpm div'),
  area = $('#district span')
function fallingLeaves(scene) {
  const n = 320,
    rand = randomSeed(978),
    dummy = new T.Object3D()
  const leaves = new T.InstancedMesh(maple(), new T.MeshBasicMaterial({ side: T.DoubleSide }), n)
  leaves.frustumCulled = false
  const states = Array.from({ length: n }, (_, i) => {
    leaves.setColorAt(i, new T.Color([0xcb5926, 0xffb03e, 0xd97516][i % 3]))
    return [rand() * 54, rand() * 13, rand() * 54]
  })
  scene.add(leaves)
  const wrap = (v) => v - Math.floor(v / 54) * 54 - 27
  return (p, time) => {
    const ground = elevation(p.x, p.z)
    states.forEach(([x, y, z], i) => {
      dummy.scale.setScalar(0.14)
      dummy.position.set(
        p.x + wrap(x - p.x + time),
        ground + 13 - ((y + time * (0.8 + (i % 4) * 0.32)) % 13),
        p.z + wrap(z - p.z + time * 0.34),
      )
      dummy.rotation.set(i + time * 3, i * 2 + time, i * 0.7 + time)
      dummy.updateMatrix()
      leaves.setMatrixAt(i, dummy.matrix)
    })
    leaves.instanceMatrix.needsUpdate = true
  }
}

export async function createGame(onShop) {
  const loader = new T.TextureLoader()
  const [trees, sky] = await Promise.all(
    ['trees', 'sky'].map((name) => loader.loadAsync('./' + name + '.webp')),
  )
  trees.colorSpace = sky.colorSpace = T.SRGBColorSpace
  sky.mapping = T.EquirectangularReflectionMapping
  const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(61, 1, 0.08, 480)
  scene.background = scene.environment = sky
  scene.environmentIntensity = 1.1
  scene.fog = new T.FogExp2(0x9ca5b1, 0.0055)
  const sun = new T.DirectionalLight(0xffdfbe, 2.1)
  sun.position.set(-42, 65, -40)
  sun.castShadow = true
  sun.shadow.mapSize.set(1280, 1280)
  Object.assign(sun.shadow.camera, { left: -57, right: 57, top: 57, bottom: -57, near: 1, far: 190 })
  sun.shadow.normalBias = 0.035
  sun.shadow.bias = -0.0002
  renderer.shadowMap.type = T.PCFShadowMap
  const ambient = new T.HemisphereLight(0xdce9ff, 0xa68f7e, 1.65)
  scene.add(sun, sun.target, ambient)
  // Track the sun shadow only as fast as needed for vehicles at street level.
  renderer.shadowMap.autoUpdate = false
  let shadowAge = Infinity
  const { world, chunks, groundMap, forest, signals, streetLight } = buildCity(scene, trees, sky)
  const stream = terrain(scene, groundMap, sky)
  const water = puddles(groundMap)
  scene.add(water)
  const reflectLights = lightTrails(scene),
    lamps = vehicleLights(scene)
  const player = spawn(),
    followCam = chase(),
    allTraffic = makeTraffic().concat(municipal())
  let traffic = allTraffic,
    currentGrid,
    freeTraffic = allTraffic
  const displayTraffic = trafficPool(scene)
  let trafficTime = 0,
    trafficStep = 0,
    trafficFrame = 0
  let car = factoryCar(player.spec)
  scene.add(car.root)
  const events = new Events(Math.random, career, save),
    chart = atlas(world, player, events),
    race = raceView(scene, events, player, followCam, onShop)
  const quickRepair = () => {
    const price = repairCost(career, player.spec.id)
    if (!price || events.active || price > career.cash) return
    if (!confirm('Отремонтировать машину за ' + money(price) + '?')) return
    career.cash -= price
    career.damage[player.spec.id] = 0
    repair(player)
    career.panels[player.spec.id] = [0, 0, 0]
    save()
  }
  $('#fix').onclick = quickRepair
  let autosave = 0
  const leaves = fallingLeaves(scene),
    dust = spray(scene)
  let time = 0,
    quality = 1,
    range = 300,
    elapsed = 0,
    hudTime = 0
  function resize() {
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(devicePixelRatio, [0.72, 1, 1.6][quality]))
    renderer.setSize(innerWidth, innerHeight)
  }
  const renderMirror = rearView(renderer, scene)
  let config = {}
  function mirror(on) {
    config.mirror = on
    $('#rear').hidden = !on
  }
  let weather, lighting, lastDistrict
  const skyEffects = atmosphere(scene, ambient, sun, forest, streetLight)
  function configure(q, light = 'night', difficulty = 1, sky = 'cloud', settings = {}) {
    config = settings
    mirror(config.mirror)
    displayTraffic(allTraffic, player, 0, 0)
    if (!events.active) currentGrid = undefined
    freeTraffic = allTraffic.filter((t) => t.type || t.id % 10 < [4, 8, 10][config.density ?? 1])
    events.difficulty = difficulty
    events.quality = q
    events.modelQuality = config.modelQuality ?? 1
    lighting = light
    weather = sky
    skyEffects.configure(q, config.reflection)
    const high = config.reflection === 2
    water.getRenderTarget().setSize(high ? 720 : 448, high ? 405 : 252)
    quality = q
    range = [160, [160, 235, 335][q], 350][config.distance ?? 1]
    for (const m of chunks)
      if (m.material === forest) {
        m.userData.originalCount ??= m.count
        m.count = Math.ceil(m.userData.originalCount * [0.42, 0.78, 1][config.trees ?? 1])
      }
    for (const mesh of chunks) if (mesh.material === forest) mesh.castShadow = q === 2
    renderer.shadowMap.enabled = config.shadows === 2 || (config.shadows !== 0 && q > 0)
    shadowAge = Infinity
    const resolution = q === 2 ? 1280 : 1024
    if (sun.shadow.mapSize.x !== resolution) {
      sun.shadow.mapSize.set(resolution, resolution)
      sun.shadow.map?.dispose()
      sun.shadow.map = null
    }

    camera.far = range + 25
    resize()
  }
  window.addEventListener('resize', resize)
  document.body.append(renderer.domElement)

  // The scene graph only contains nearby batches. Static cells never need
  // a world-matrix update, including when reattached after a long drive.
  const lastEye = new T.Vector3(Infinity, Infinity, Infinity)
  const cells = new Map(),
    attached = new Set()
  let maxRadius = 0
  for (const m of chunks) {
    const { center, radius } = m.boundingSphere
    maxRadius = Math.max(maxRadius, radius)
    const key = Math.floor(center.x / 220) * 1000 + Math.floor(center.z / 220)
    if (!cells.has(key)) cells.set(key, [])
    cells.get(key).push(m)
  }
  let lastRange
  function follow(dt) {
    followCam.update(camera, player, world, dt, events.active ? events.rivals : traffic)
    const { x, z } = player
    sun.target.position.set(Math.round(x), elevation(x, z), Math.round(z))
    sun.position.copy(sun.target.position).add(new T.Vector3(-42, 65, -40))
    stream(player, range, ambient.intensity < 1.24, player.wet, config.reflection, config.textureQuality ?? 1)
    if (range === lastRange && lastEye.distanceToSquared(camera.position) < 36) return
    lastRange = range
    lastEye.copy(camera.position)
    const extent = range + maxRadius + 4,
      eye = camera.position
    for (const m of attached) {
      const sphere = m.boundingSphere
      if (
        sphere.center.distanceToSquared(eye) >
        (Math.min(range, m.userData.range ?? range) + sphere.radius + 4) ** 2
      ) {
        scene.remove(m)
        attached.delete(m)
      }
    }
    for (let i = Math.floor((eye.x - extent) / 220); i <= Math.floor((eye.x + extent) / 220); i++)
      for (let j = Math.floor((eye.z - extent) / 220); j <= Math.floor((eye.z + extent) / 220); j++)
        for (const m of cells.get(i * 1000 + j) ?? []) {
          if (m.parent) continue
          const sphere = m.boundingSphere
          const visibleRange = Math.min(range, m.userData.range ?? range)
          const near =
            sphere.center.distanceToSquared(camera.position) < (visibleRange + sphere.radius + 4) ** 2
          if (near) {
            scene.add(m)
            attached.add(m)
          }
        }
  }

  function tick(dt, input) {
    const raceConditions = events.active ? events.course : null
    const grid = events.active ? events.rivals : null
    if (currentGrid !== grid) {
      currentGrid = grid
      displayTraffic(allTraffic, player, 0, 0)
      traffic = grid ? raceTraffic(allTraffic, events.course, grid) : freeTraffic
    }
    const field = grid ? [...grid.filter((r) => r.finish === null), ...traffic] : traffic
    player.wet = skyEffects.update(
      camera,
      dt,
      time,
      raceConditions?.lighting ?? lighting,
      raceConditions?.weather ?? weather,
      config.drops,
    )
    time += dt
    if (events.phase !== 'results') career.stats.seconds += dt
    autosave += dt
    if (autosave >= 10) {
      save()
      autosave = 0
    }
    elapsed += dt
    const step = 1 / 120
    let impact = 0
    while (elapsed >= step) {
      if ((!events.active || events.phase === 'running') && ++trafficStep === 4) {
        trafficTime += step * 4
        moveTraffic(traffic, player, step * 4, trafficTime, ++trafficFrame, grid)
        trafficStep = 0
      }
      if (!events.active || events.phase === 'running') drive(player, input, step, world, field)
      else player.impact = 0
      if (!events.active || events.phase === 'running') {
        career.stats.meters += player.travel ?? 0
        career.stats.record = Math.max(career.stats.record, player.kmh)
        const id = player.spec.id
        career.damage[id] = player.damage
        if (player.washing > 0) {
          player.dirt *= Math.max(0, 1 - step / player.washing)
          player.washing -= step
        } else career.dirt[id] = player.dirt
        if (config.consumption && !events.active) {
          career.fuel[id] = Math.max(0, career.fuel[id] - player.travel / 115000)
          if (!career.fuel[id]) player.v = Math.min(player.v, 11)
        }
        if (player.impact > 2.5) career.panels[id] = [player.front, player.rear, player.sideDamage]
        if (player.impact > 2.5) save()
      }
      events.advance(player, step, traffic)
      impact = Math.max(impact, player.impact)
      elapsed -= step
    }
    if (events.phase === 'results') player.boost = false
    race.update(dt)
    signals(trafficTime)
    displayTraffic(
      traffic,
      player,
      events.active ? [74, 135, 202][config.raceDensity ?? 1] : [126, 174, 220][quality],
      trafficStep * step,
      dt,
      config.modelQuality ?? 1,
    )
    displayTraffic(world.parked, player, quality === 0 ? 78 : 122, 0, 0, config.modelQuality ?? 1)
    const env = conditions(time, raceConditions?.lighting ?? lighting, raceConditions?.weather ?? weather)
    const auto = env.day < 0.61 || player.wet > 0.25 || env.mist > 0.32
    player.autoLights = auto
    player.lit = player.lights ?? auto
    lamps(player, field, time, auto, quality, config.headlightQuality, followCam.bumper)
    reflectLights(player, field, quality, config.reflection, auto)
    car.update(player, dt)
    const onRoad =
      roadsX.some((n) => Math.abs(n - player.x) < width(n) / 2) ||
      roadsZ.some((n) => Math.abs(n - player.z) < width(n) / 2)
    const previous = player.curb ?? 0
    alignSlope(car.root, player)
    if (inCore(player.x, player.z))
      car.root.position.y += player.curb = damp(previous, onRoad ? 0 : 0.126, 20, dt)
    car.root.rotation.z += player.flip
    car.root.position.y +=
      player.lift +
      Math.abs(Math.sin(player.flip)) * 0.88 +
      player.spec.height * Math.max(0, -Math.cos(player.flip))
    $('#inverted').hidden = !player.upsideDown
    water.visible =
      (config.reflection === 2 || (config.reflection !== 0 && quality === 2)) &&
      player.wet > 0.12 &&
      Math.max(Math.abs(player.x), Math.abs(player.z)) < 600
    follow(dt)

    leaves(player, time)
    dust(player, time, car.root.position.y)
    shadowAge += dt
    if (renderer.shadowMap.enabled && (shadowAge >= (player.kmh > 45 ? 0.025 : 0.063) || player.impact > 0)) {
      renderer.shadowMap.needsUpdate = true
      shadowAge = 0
    }
    car.root.visible = !followCam.bumper
    renderer.render(scene, camera)
    car.root.visible = true
    if (config.mirror) renderMirror(player, car.root, water, dt, config.mirrorQuality ?? 1)
    const kmh = Math.round(player.kmh)
    const gears = { nsx: 5, mustang: 4, giulia: 8 }[player.spec.id] ?? 6
    const band = player.spec.top / gears
    const gear = player.v < -0.2 ? 'R' : kmh < 1 ? 'N' : Math.min(gears, 1 + Math.floor(kmh / band))
    const rpm =
      kmh < 1
        ? 0.09
        : typeof gear === 'number'
          ? Math.min(1, 0.28 + 0.72 * (kmh / band - gear + 1))
          : kmh / 48
    hudTime -= dt
    if (hudTime <= 0) {
      speedometer.textContent = String(kmh).padStart(3, '0')
      shift.textContent = gear
      $('#nitro').hidden = !player.nitro
      $('#charge').style.width = 100 * player.tank + '%'
      meter.style.width = rpm * 100 + '%'
      $('#wallet').textContent =
        money(career.cash) +
        '　·　Ур. ' +
        level(career) +
        '　' +
        (career.rep % 300) +
        '/300 REP' +
        (config.consumption ? ' · ⛽ ' + Math.round(100 * career.fuel[player.spec.id]) + '%' : '')
      $('#fix').hidden = player.damage < 0.005 || events.active
      $('#fix').textContent =
        'Повреждения ' +
        Math.round(player.damage * 100) +
        '%  ·  F  Ремонт ' +
        money(repairCost(career, player.spec.id))
      const districtName = zoneAt(player),
        district = districtAt(player)
      if (lastDistrict !== district) {
        lastDistrict = district
        const toast = $('#districtToast')
        toast.textContent = district
        toast.getAnimations().forEach((a) => a.cancel())
        toast.animate(
          [{ opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 1, offset: 0.74 }, { opacity: 0 }],
          2600,
        )
      }
      if (!career.visited.includes(districtName)) {
        career.visited.push(districtName)
        save()
      }
      const avenue = streets.find(
        ([, x, z, a]) =>
          Math.abs((player.x - x) * Math.sin(a) - (player.z - z) * Math.cos(a)) < 10 &&
          Math.hypot(player.x - x, player.z - z) < 202,
      )
      area.textContent = avenue ? avenue[0] : districtName
      chart.small(traffic)
      hudTime = 0.045
    }
    return {
      rpm,
      impact,
      player,
      police: events.phase === 'running' && events.course.police,
      rain: player.wet,
      rural: !inCore(player.x, player.z),
      traffic: field,
    }
  }
  return {
    configure,
    mirror,
    tick,
    showMap: chart.focus,
    waypoint: chart.target,
    player,
    events,
    zoom: followCam.zoom,
    drag: followCam.drag,
    retry() {
      if (!events.retry(player)) return false
      followCam.reset(player.yaw)
      return true
    },
    accept: race.accept,
    dismiss: race.dismiss,
    changeView: followCam.change,
    applyBuild(fix) {
      if (fix) repair(player)
      player.washing = 0
      player.dirt = career.dirt[player.spec.id]
      ;[player.front, player.rear, player.sideDamage] = career.panels[player.spec.id]
      const build = buildFor(career, player.spec.id)
      player.spec = tuned(findCar(player.spec.id), build)
      player.tintLight = build.lights
      player.ride = build.stance * 0.025
      car.customize(build, career.designs?.[player.spec.id])
      scene.add(car.root)
      player.nitro = build.nitro
      car.update(player, 0)
    },
    repair: quickRepair,
    reset() {
      if (events.phase === 'countdown' || events.phase === 'results') return
      resetToRoad(
        player,
        events.active ? [...events.rivals.filter((r) => r.finish === null), ...traffic] : traffic,
      )
      followCam.reset(player.yaw)
    },
    swap(spec) {
      if (spec.id === player.spec.id) return
      const { x, z, yaw } = player
      scene.remove(car.root)
      car = factoryCar(spec)
      Object.assign(player, spawn(spec), { x, z, yaw })
      player.damage = career.damage[spec.id]
      this.applyBuild(false)
      followCam.reset(yaw)
    },
    restart(spec = player.spec) {
      scene.remove(car.root)
      car = factoryCar(spec)
      scene.add(car.root)
      Object.assign(player, spawn(spec), {
        stopUntil: 0,
        hazards: false,
        turn: 0,
        lights: undefined,
        fogLamps: false,
      })
      player.damage = player.front = career.damage[spec.id] ?? 0
      followCam.reset(0)
      this.applyBuild(false)
      events.clear()
      events.ignored = events.last = events.bonus = null
      events.wait = 24
      shadowAge = Infinity
      chart.target(null)
      time = elapsed = hudTime = trafficTime = trafficFrame = trafficStep = 0
      const fresh = makeTraffic().concat(municipal())
      allTraffic.forEach((car, i) =>
        Object.assign(
          car,
          {
            pending: 0,
            wait: 0,
            front: 0,
            rear: 0,
            sideDamage: 0,
            damage: 0,
            dirt: 0,
            stopUntil: 0,
            turnUntil: 0,
            lastSpeed: undefined,
            lastYaw: undefined,
          },
          fresh[i],
        ),
      )
    },
  }
}
