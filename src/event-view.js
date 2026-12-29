import * as T from 'three'
import { clock } from './race.js'
import { sedan } from './car.js'

const $ = (s) => document.querySelector(s)
export function raceView(scene, events, player, followCam) {
  const gate = new T.Group()
  const color = new T.MeshBasicMaterial({
    color: 0xd2ff28,
    transparent: true,
    opacity: 0.83,
    depthWrite: false,
  })
  for (const x of [-5, 5]) {
    const pillar = new T.Mesh(new T.CylinderGeometry(0.13, 0.35, 5, 8), color)
    pillar.position.set(x, 2.5, 0)
    gate.add(pillar)
  }
  const beam = new T.Mesh(new T.BoxGeometry(10.3, 0.16, 0.17), color)
  beam.position.y = 5
  const stripe = new T.Mesh(new T.PlaneGeometry(10, 1.4), color)
  stripe.rotation.x = -Math.PI / 2
  stripe.position.y = 0.068
  gate.add(beam, stripe)
  scene.add(gate)
  const bots = [sedan(0xf89120, 1), sedan(0x5a4be0, 2)]
  scene.add(...bots)
  const accept = () => {
    if (events.phase === 'offer') {
      events.start(player)
      followCam.reset(player.yaw)
    } else if (events.phase === 'results') {
      events.clear()
      player.v = player.side = player.kmh = player.accel = 0
    }
  }
  const dismiss = () => {
    if (events.phase === 'results') accept()
    else if (events.phase !== 'free') events.clear()
  }
  $('#join').onclick = $('#continue').onclick = accept
  $('#skip').onclick = $('#quit').onclick = dismiss
  function update() {
    const { phase, target, course, rivals, time, next } = events
    const offer = phase === 'offer',
      racing = phase === 'running' || phase === 'countdown'
    $('#offer').hidden = !offer
    $('#raceInfo').hidden = !racing
    $('#count').hidden = phase !== 'countdown'
    $('#results').hidden = phase !== 'results'
    gate.visible = offer || racing
    bots.forEach((car, i) => {
      const r = rivals[i]
      car.visible = !!r && r.finish === null
      if (!car.visible) return
      car.position.set(r.x, 0, r.z)
      car.rotation.y = -r.yaw
    })
    if (gate.visible) {
      gate.position.set(target.x, 0, target.z)
      const prev = course.points[Math.max(0, next - 1)]
      gate.rotation.y = -Math.atan2(prev.dx, -prev.dz)
      color.color.setHex(offer ? 0xff9635 : 0xd2ff28)
    }
    if (offer) {
      $('#join').textContent = course.name + ' · ' + course.total + ' м   /   E — На старт'
    } else if (racing) {
      const dx = target.x - player.x,
        dz = target.z - player.z
      $('#count').textContent = Math.ceil(-time)
      $('#position').textContent = events.position(player) + ' / 3'
      $('#timer').textContent = clock(Math.max(0, time))
      $('#progress').textContent = next + ' / ' + (course.points.length - 1)
      $('#distance').textContent = Math.round(Math.hypot(dx, dz)) + ' м'
      $('#direction').style.transform = 'rotate(' + (Math.atan2(dx, -dz) - player.yaw) + 'rad)'
    } else if (phase === 'results') {
      $('#raceTitle').textContent = course.name
      $('#rank').textContent = events.rank + ' место'
      $('#resultTime').textContent = clock(time)
      $('#opponents').textContent = rivals
        .map((r, i) => ['Янтарь', 'Индиго'][i] + '  ' + (r.finish === null ? 'на трассе' : clock(r.finish)))
        .join('   ·   ')
    }
  }
  return { update, accept, dismiss }
}

export function mapRace(map, events, player) {
  if (!events.target) return
  const { points } = events.course
  // Clamp distant invitations and checkpoints to the rim of the rotating map.
  const dx = events.target.x - player.x,
    dz = events.target.z - player.z
  const scale = Math.min(1, 151 / Math.max(1, Math.hypot(dx, dz)))
  const x = player.x + dx * scale,
    z = player.z + dz * scale
  map.beginPath()
  map.moveTo(player.x, player.z)
  if (events.active) for (const p of points.slice(events.next)) map.lineTo(p.x, p.z)
  else map.lineTo(x, z)
  map.lineWidth = 5
  map.strokeStyle = events.active ? '#d2ff28' : '#ffb048'
  map.stroke()
  for (const r of events.rivals) {
    map.fillStyle = '#be80ff'
    map.fillRect(r.x - 4, r.z - 4, 9, 9)
  }
  map.fillStyle = map.strokeStyle
  map.beginPath()
  map.arc(x, z, 11, 0, Math.PI * 2)
  map.fill()
  map.strokeStyle = '#131b23'
  map.lineWidth = 3
  map.stroke()
}
