import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { haze, paint } from './textures.js'

const metal = (color, metalness = 0.5, roughness = 0.29) =>
  new T.MeshStandardMaterial({ color, metalness, roughness })
const black = metal(0x101419, 0.32, 0.5),
  glass = metal(0x172636, 0.57, 0.13)
const rim = metal(0x929599, 0.83, 0.21),
  rubber = metal(0x101115, 0, 0.92)
const bulb = new T.MeshBasicMaterial({ color: 0xfff3d9 })
const red = new T.MeshBasicMaterial({ color: 0xff2914 })
const unit = new T.BoxGeometry()
function part(parent, geo, mat, x = 0, y = 0, z = 0) {
  const mesh = new T.Mesh(geo, mat)
  mesh.position.set(x, y, z)
  parent.add(mesh)
  return mesh
}
function box(parent, mat, x, y, z, w, h, d, r = 0) {
  const mesh = part(parent, r ? new RoundedBoxGeometry(w, h, d, 2, r) : unit, mat, x, y, z)
  if (!r) mesh.scale.set(w, h, d)
  return mesh
}

// Join immobile parts by material, keeping steering knuckles and wheels separate.
function weld(group) {
  const batches = new Map()
  for (const mesh of [...group.children]) {
    if (!mesh.isMesh || mesh.material.transparent) continue
    mesh.updateMatrix()
    const geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone()
    geo.deleteAttribute('uv1')
    geo.applyMatrix4(mesh.matrix)
    if (!batches.has(mesh.material)) batches.set(mesh.material, [])
    batches.get(mesh.material).push(geo)
    group.remove(mesh)
  }
  for (const [mat, list] of batches) {
    const m = part(group, mergeGeometries(list), mat)
    m.castShadow = true
  }
}

// Each station gives the longitudinal offset, half width, crown and shoulder.
function shell(parent, mat, stations, base) {
  const pos = [],
    idx = []
  let count = 0
  stations.forEach(([z, w, y, edge], i) => {
    const row = [
      [0, y],
      [0.68 * w, y - 0.012],
      [0.89 * w, y - 0.036],
      [0.974 * w, edge + 0.042],
      [w, edge],
      [w, base + 0.1],
      [0.93 * w, base],
      [0, base],
    ]
    row.push(
      ...row
        .slice(1, -1)
        .reverse()
        .map(([x, h]) => [-x, h]),
    )
    count = row.length
    for (let j = 0; j < count; j++) {
      pos.push(row[j][0], row[j][1], z)
      const n = i * count + j,
        next = i * count + ((j + 1) % count)
      if (i) idx.push(n - count, n, next, next, next - count, n - count)
    }
  })
  const end = (stations.length - 1) * count
  for (let j = 1; j < count - 1; j++) {
    idx.push(0, j, j + 1, end, end + j + 1, end + j)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(Array((pos.length / 3) * 2).fill(0), 2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  part(parent, geo, mat)
}

function rod(group, mat, a, b, size) {
  const dir = new T.Vector3(...b).sub(new T.Vector3(...a))
  const mesh = box(group, mat, ...a.map((v, i) => (v + b[i]) / 2), size, size, dir.length())
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), dir.normalize())
}
function tire() {
  const wheel = new T.Group()
  const cylinder = (r, h, mat, x) => {
    part(wheel, new T.CylinderGeometry(r, r, h, 32), mat, x).rotation.z = Math.PI / 2
  }
  cylinder(0.365, 0.285, rubber, 0)
  cylinder(0.28, 0.296, rim, 0)
  cylinder(0.253, 0.304, black, 0)
  cylinder(0.078, 0.34, rim, 0)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5
      box(
        wheel,
        rim,
        side * 0.158,
        0.162 * Math.cos(a),
        0.162 * Math.sin(a),
        0.027,
        0.192,
        0.025,
      ).rotation.x = a
    }
    for (const radius of [0.28, 0.34])
      part(wheel, new T.TorusGeometry(radius, 0.009, 5, 40), black, side * 0.141).rotation.y = Math.PI / 2
  }
  weld(wheel)
  return wheel
}

let wheelModel
const models=new Map()
export function factoryCar(spec){
  if(!models.has(spec.id))models.set(spec.id,buildCar(spec))
  return models.get(spec.id)
}

function buildCar(spec) {
  const hatch=spec.id==='hatch', sport=spec.id==='sport', sedan=spec.id==='sedan'
  const four=sedan||hatch, high=spec.height, nose=sport?.56:.7
  const root=new T.Group(),body=new T.Group()
  root.scale.set(hatch?.9:sport?1:.945,1,spec.length/4.6)
  root.add(body)
  const paintwork=metal(spec.color,.47,.235)
  const lamps=new T.MeshBasicMaterial({color:0xff2717})
  const headlights=bulb.clone()
  const fade=haze()
  const halo=new T.MeshBasicMaterial({map:fade,transparent:true,blending:T.AdditiveBlending,depthWrite:false,color:0xff210a})
  const pool=part(root,new T.PlaneGeometry(4.5,7.4),new T.MeshBasicMaterial({map:fade,color:0x000000,transparent:true,depthWrite:false}))
  pool.rotation.x=-Math.PI/2
  pool.position.y=.044
  const belt=sport?.81:hatch?1.01:.95
  shell(body,paintwork,[
    [-2.32,.81,nose,nose-.115],[-2.25,.956,nose+.08,nose-.04],[-2,.99,nose+.13,nose],
    [-1.53,1.016,sport?.808:.895,.77],[-1,.986,belt-.05,belt-.16],[0,.952,belt-.04,belt-.15],
    [.7,.986,belt-.01,belt-.13],[1.44,1.028,belt+.04,belt-.09],
    [1.94,1.02,belt+.035,belt-.09],[2.25,.958,belt,belt-.106],[2.29,.89,belt-.026,belt-.132]
  ],.172)
  const front=four?-.69:-.47,back=hatch?1.61:sedan?.79:sport?.39:.57
  const edge=hatch?2.16:sport?1.83:1.55
  const top=sport?.68:.72
  shell(body,glass,[
    [-1.31,.88,belt-.044,belt-.135],[front,.778,high-.036,belt-.08],
    [front+.17,.78,high,belt-.08],[back-.15,.79,high,belt-.08],[back,.8,high-.04,belt-.08],
    [edge,.887,belt+.01,belt-.095]],belt-.158)
  box(body,paintwork,0,high-.027,(front+back)/2,top*2,.082,back-front+.07,.04)
  box(body,black,0,belt-.213,2.266,1.85,.236,.093,.045)
  box(body,black,0,.222,2.235,1.82,.128,.145,.045)
  box(body,black,0,.438,2.285,.753,.222,.044,.02)
  box(body,black,0,nose-.27,-2.294,sport?1.35:.98,.221,.112,.046)
  for(let i=0;i<3;i++)box(body,rim,0,nose-.32+i*.052,-2.352,sport?1.23:.86,.012,.008)
  box(body,rim,0,nose-.1,-2.341,.14,.065,.028,.012)
  box(body,rim,0,belt-.214,2.325,.162,.026,.014)
  const plate=paint(512,108,c=>{
    c.fillStyle='#11161f'
    c.fillRect(0,0,512,108)
    c.fillStyle='#eff4ff'
    c.font='italic bold 75px sans-serif'
    c.textAlign='center'
    c.fillText('MIDNIGHT',256,83)
  })
  box(body,new T.MeshBasicMaterial({map:plate}),0,.437,2.318,.615,.141,.02)
  const wheels=[],wheel=wheelModel??=tire(),beams=[]
  for(const side of [-1,1]){
    const b=(mat,x,y,z,...dim)=>box(body,mat,x*side,y,z,...dim)
    const strut=(mat,a,b,size)=>rod(body,mat,[a[0]*side,...a.slice(1)],[b[0]*side,...b.slice(1)],size)
    for(const z of [-1.47,1.48]){
      const group=new T.Group()
      group.position.set(side*.921,.367,z)
      const tireMesh=wheel.clone()
      tireMesh.scale.z=4.6/spec.length
      group.add(tireMesh)
      root.add(group)
      wheels.push(group)
      part(body,new T.CylinderGeometry(.405,.405,.053,28),black,side*1.013,.35,z).rotation.z=Math.PI/2
      part(body,new T.TorusGeometry(.416,.026,6,24,Math.PI),paintwork,side*1.024,.35,z).rotation.y=side*Math.PI/2
    }
    b(black,.974,.185,0,.06,.062,2.19,.027)
    b(paintwork,.972,.254,0,.061,.092,2.15,.027)
    b(rim,.988,belt-.196,four?-.052:.563,.035,.038,.221,.014)
    if(four)b(rim,1.013,belt-.196,.957,.027,.037,.21,.01)
    b(black,.988,belt+.031,-.834,.24,.093,.18,.043)
    b(paintwork,1.024,belt+.059,-.817,.211,.066,.164,.03)
    strut(paintwork,[.871,belt-.051,-1.27],[top,high-.033,front],.069)
    strut(paintwork,[top,high-.04,back],[.862,belt-.021,edge],hatch?.14:.112)
    strut(black,[top+.027,high-.043,four?.04:.29],[.824,belt-.029,four?.04:.23],.078)
    strut(rim,[.873,belt-.047,-1.219],[.89,belt+.031,edge-.05],.022)
    b(black,.653,nose-.09,-2.28,.529,.167,.124,.052).rotation.y=-side*.16
    b(headlights,.65,nose-.095,-2.319,.474,sport?.063:.096,.075,.033).rotation.y=-side*.16
    b(black,.73,.331,-2.28,.262,.111,.065,.026)
    if(spec.id==='coupe'){
      for(const x of [.54,.789]){
        part(body,new T.CircleGeometry(.098,24),black,x*side,belt-.211,2.32)
        part(body,new T.TorusGeometry(.082,.022,6,24),lamps,x*side,belt-.211,2.336)
      }
    }else{
      b(lamps,.65,belt-.188,2.324,sport?.565:.47,sedan?.132:.071,.035,.015)
      if(hatch)b(lamps,.841,belt-.121,2.306,.107,.301,.051,.021)
      if(sport)b(lamps,.65,belt-.253,2.324,.537,.026,.035,.012)
    }
    part(body,new T.PlaneGeometry(.91,.635),halo,side*.672,belt-.206,2.371)
    if(!four||side<0){
      part(body,new T.CylinderGeometry(.064,.064,.21,16),rim,side*.73,.222,2.268).rotation.x=Math.PI/2
      part(body,new T.CircleGeometry(.053,16),black,side*.73,.222,2.378)
    }
    const reflection=part(root,new T.PlaneGeometry(1.05,3.8),halo,side*.707,.051,2.53)
    reflection.rotation.x=-Math.PI/2
    const light=part(root,new T.PlaneGeometry(4,11),new T.MeshBasicMaterial({map:fade,color:0xffe6bc,transparent:true,opacity:.43,blending:T.AdditiveBlending,depthWrite:false}),side*.739,.048,-5.24)
    light.rotation.x=-Math.PI/2
    beams.push(light)
  }
  weld(body)
  const panel=body.children.find(m=>m.material===paintwork).geometry.attributes.position
  const original=panel.array.slice()
  const scratches=new T.Group()
  for(const side of [-1,1])for(let i=0;i<6;i++){
    const y=.42+i*.028
    rod(scratches,rim,[side*.991,y,.73],[side*.968,y+.067,.11+i*.057],.013)
    rod(scratches,rim,[side*.37,y,2.329],[side*.83,y-.045,2.302],.009)
  }
  weld(scratches)
  body.add(scratches)
  const smoke=new T.Group()
  for(let i=0;i<7;i++)smoke.add(new T.Sprite(new T.SpriteMaterial({map:fade,color:0x454954,transparent:true,opacity:.6,depthWrite:false})))
  root.add(smoke)
  scratches.visible=smoke.visible=false
  let time=0,previous=-1
  function damage(p){
    if(previous===p.damage)return
    previous=p.damage
    for(let i=0;i<original.length;i+=3){
      const x=original[i],y=original[i+1],z=original[i+2]
      const dent=Math.max(0,Math.abs(z)-1.75)*(z>0?p.rear:p.front)
      panel.setXYZ(i/3,x*(1-.12*p.sideDamage*Math.max(0,1-Math.abs(z))),y+dent*(.2+.07*Math.cos(21*x)),z-Math.sign(z)*dent*.3)
    }
    panel.needsUpdate=true
    scratches.visible=p.damage>.1
    smoke.visible=p.damage>=.72
    headlights.color.setHex(p.front>.38?0x343338:0xfff3d9)
    for(const beam of beams)beam.visible=p.front<=.38
  }
  function update(p,dt){
    time+=dt
    damage(p)
    root.position.set(p.x,root.position.y,p.z)
    root.rotation.y=-p.yaw
    if(smoke.visible)smoke.children.forEach((s,i)=>{
      const age=(time*.68+i/7)%1
      s.position.set(.35*Math.sin(6*age),.79+age*2.85,-1.6+age*Math.min(4,Math.abs(p.v)*.32))
      s.scale.setScalar(.68+age*1.85)
      s.material.opacity=.85*(1-age)
    })
    for(const wheel of wheels){
      wheel.children[0].rotation.x-=p.v*dt/.365
      if(wheel.position.z<0)wheel.rotation.y=-p.steer*.4
    }
    body.rotation.z=T.MathUtils.damp(body.rotation.z,p.steer*Math.min(.053,Math.abs(p.v)*.0027),7,dt)
    body.rotation.x=T.MathUtils.damp(body.rotation.x,p.accel*.003,9,dt)
    body.position.y=T.MathUtils.damp(body.position.y,Math.sin(p.z*1.28+p.x)*Math.min(.012,Math.abs(p.v)*.00057),18,dt)
    halo.opacity=p.brake?1:.54
    lamps.color.setHex(p.brake?0xff6542:0xff1d0b)
  }
  return {root,update}
}

export function sedan(color) {
  const car = new T.Group(),
    body = metal(color)
  box(car, body, 0, 0.59, 0, 1.86, 0.79, 4.35, 0.17)
  box(car, glass, 0, 1.06, 0.1, 1.65, 0.756, 2.69, 0.34)
  box(car, body, 0, 1.42, 0.1, 1.47, 0.094, 2.04, 0.045)
  for (const s of [-1, 1]) {
    box(car, bulb, 0.61 * s, 0.726, -2.163, 0.463, 0.159, 0.05)
    box(car, red, 0.64 * s, 0.756, 2.161, 0.421, 0.196, 0.05)
    box(car, body, 0.82 * s, 1.161, 0.184, 0.073, 0.57, 0.13)
    for (const z of [-1.32, 1.32]) {
      part(car, new T.CylinderGeometry(0.353, 0.353, 0.24, 12), rubber, s * 0.851, 0.356, z).rotation.z =
        Math.PI / 2
      part(car, new T.CylinderGeometry(0.216, 0.216, 0.25, 12), rim, s * 0.852, 0.356, z).rotation.z =
        Math.PI / 2
    }
  }
  weld(car)
  return car
}
