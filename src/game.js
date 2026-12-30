import {terrain} from './terrain.js'
import {elevation,alignSlope,inCore} from './roads.js'
import * as T from 'three'
import { Events } from './race.js'
import { raceView, mapRace } from './event-view.js'
import { maple } from './textures.js'
import { puddles } from './puddles.js'
import { buildCity } from './city.js'
import { chase } from './camera.js'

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
  district,
  damp,
  randomSeed,
} from './drive.js'

const $ = (s) => document.querySelector(s)
const map = $('#map').getContext('2d')
const speedometer = $('#speed span'),
  shift = $('#shift'),
  meter = $('.rpm div'),
  area = $('#district span')
function drawMap(player, world, traffic, events) {
  map.fillStyle = '#0a1119'
  map.fillRect(0, 0, 384, 384)
  map.save()
  map.translate(192, 192)
  map.rotate(-player.yaw)
  map.scale(1.13, 1.13)
  map.translate(-player.x, -player.z)
  map.fillStyle = '#303c45'
  for (const { x, z, w, d } of world.buildings) {
    if (Math.abs(x - player.x) < 245 && Math.abs(z - player.z) < 245) map.fillRect(x - w, z - d, w * 2, d * 2)
  }
  map.fillStyle = '#92a0a5'
  for (const n of roadsX) map.fillRect(n - width(n) / 2, -576, width(n), 1152)
  for (const n of roadsZ) map.fillRect(-576, n - width(n) / 2, 1152, width(n))
  map.fillStyle = '#ff834a'
  for (const car of traffic) map.fillRect(car.x - 2, car.z - 2, 5, 5)
  mapRace(map, events, player)
  map.restore()
  map.beginPath()
  map.moveTo(192, 168)
  map.lineTo(209, 213)
  map.lineTo(192, 205)
  map.lineTo(175, 213)
  map.closePath()
  map.lineWidth = 5
  map.strokeStyle = '#121519'
  map.stroke()
  map.fillStyle = '#d2ff28'
  map.fill()
}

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
    const ground=elevation(p.x,p.z)
    states.forEach(([x, y, z], i) => {
      dummy.scale.setScalar(0.14)
      dummy.position.set(
        p.x + wrap(x - p.x + time),
        ground+13 - ((y + time * (0.8 + (i % 4) * 0.32)) % 13),
        p.z + wrap(z - p.z + time * 0.34),
      )
      dummy.rotation.set(i + time * 3, i * 2 + time, i * 0.7 + time)
      dummy.updateMatrix()
      leaves.setMatrixAt(i, dummy.matrix)
    })
    leaves.instanceMatrix.needsUpdate = true
  }
}

export async function createGame() {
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
  const { world, chunks, groundMap, forest, signals, streetLight } = buildCity(scene, trees, sky)
  const stream=terrain(scene,groundMap,sky)
  const water = puddles(groundMap)
  scene.add(water)
  const player = spawn(),
    followCam = chase(),
    traffic = makeTraffic()
  const displayTraffic = trafficPool(scene)
  let trafficTime = 0,
    trafficStep = 0
  let car = factoryCar(player.spec)
  scene.add(car.root)
  const events = new Events(),
    race = raceView(scene, events, player, followCam)
  $('#fix').onclick = () => repair(player)
  const leaves = fallingLeaves(scene)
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
  function configure(q, lighting = 'night') {
    const night = lighting === 'night'
    scene.backgroundIntensity = night ? 0.115 : 1
    scene.environmentIntensity = night ? 0.7 : 1.08
    scene.fog.color.setHex(night ? 0x344268 : 0x9ca5b1)
    ambient.color.setHex(night ? 0xacbeff : 0xdce9ff)
    ambient.intensity = night ? 0.86 : 1.65
    sun.intensity = night ? 1.06 : 2.1
    sun.color.setHex(night ? 0x9abaff : 0xffdfbe)
    forest.color.setHex(night ? 0xc0ad9c : 0xffffff)
    streetLight(night)

    quality = q
    range = [160, 235, 335][q]
    water.visible = q === 2
    for (const mesh of chunks) if (mesh.material === forest) mesh.castShadow = q === 2
    renderer.shadowMap.enabled = q > 0
    scene.fog.density = [0.011, 0.0075, 0.0058][q]
    camera.far = range + 25
    resize()
  }
  window.addEventListener('resize', resize)
  document.body.append(renderer.domElement)

  function follow(dt) {
    followCam.update(camera, player, world, dt)
    const { x, z } = player
    sun.target.position.set(Math.round(x), elevation(x,z), Math.round(z))
    sun.position.copy(sun.target.position).add(new T.Vector3(-42, 65, -40))
    stream(player,range,ambient.intensity<1)
    for (const m of chunks) {
      const sphere = m.boundingSphere
      const visibleRange = Math.min(range, m.userData.range ?? range)
      m.visible = sphere.center.distanceToSquared(camera.position) < (visibleRange + sphere.radius) ** 2
    }
  }

  function tick(dt, input) {
    time += dt
    elapsed += dt
    const step = 1 / 120
    let impact = 0
    while (elapsed >= step) {
      if (!events.active && ++trafficStep === 4) {
        trafficTime += step * 4
        moveTraffic(traffic, player, step * 4, trafficTime)
        trafficStep = 0
      }
      if (!events.active || events.phase === 'running')
        drive(player, input, step, world, events.active ? [] : traffic)
      else player.impact = 0
      events.advance(player, step)
      impact = Math.max(impact, player.impact)
      elapsed -= step
    }
    race.update()
    signals(trafficTime)
    displayTraffic(traffic, player, events.active ? 0 : Math.min(220, range), trafficStep * step)
    car.update(player, dt)
    const onRoad =
      roadsX.some((n) => Math.abs(n - player.x) < width(n) / 2) ||
      roadsZ.some((n) => Math.abs(n - player.z) < width(n) / 2)
    const previous=car.root.position.y
    alignSlope(car.root,player)
    if(inCore(player.x,player.z))car.root.position.y=damp(Math.min(.13,previous),onRoad?0:.126,20,dt)
    follow(dt)
    leaves(player, time)
    renderer.render(scene, camera)
    const kmh = Math.round(player.kmh)
    const band = player.spec.top / 6
    const gear = player.v < -0.2 ? 'R' : kmh < 1 ? 'N' : Math.min(6, 1 + Math.floor(kmh / band))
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
      meter.style.width = rpm * 100 + '%'
      $('#fix').hidden = player.damage < 0.005
      $('#fix').textContent = 'Повреждения ' + Math.round(player.damage * 100) + '%  ·  F  Ремонт'
      area.textContent = district(player.x, player.z)
      drawMap(player, world, events.active ? [] : traffic, events)
      hudTime = 0.045
    }
    return { rpm, impact, slip: Math.abs(player.side) }
  }
  return {
    configure,
    tick,
    player,events,zoom:followCam.zoom,drag: followCam.drag,
    accept: race.accept,
    dismiss: race.dismiss,
    changeView: followCam.change,
    repair() {
      repair(player)
    },
    reset() {
      if (events.phase === 'countdown' || events.phase === 'results') return
      resetToRoad(player, events.active ? [] : traffic)
      followCam.reset(player.yaw)
    },
    restart(spec = player.spec) {
      scene.remove(car.root)
      car = factoryCar(spec)
      scene.add(car.root)
      Object.assign(player, spawn(spec))
      followCam.reset(0)
      events.clear(11)
      time = elapsed = hudTime = trafficTime = trafficStep = 0
      const fresh = makeTraffic()
      traffic.forEach((car, i) => Object.assign(car, fresh[i]))
    },
  }
}
