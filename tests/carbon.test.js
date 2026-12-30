import test from 'node:test'
import assert from 'node:assert/strict'
import {drive,spawn} from '../src/drive.js'
import {surfaces,surfaceAt} from '../src/roads.js'

test('wet asphalt and mud change grip, resistance and dirt accumulation',()=>{
 const run=(x,z,wet)=>{
   const p={...spawn(),x,z,wet}
   for(let i=0;i<240;i++)drive(p,{up:true,down:false,left:false,right:false},1/120,{height:()=>0,near:()=>[]})
   return p
 }
 const clean=run(0,0,0),wet=run(0,0,1),mud=run(1430,3800,1)
 assert.equal(Object.keys(surfaces).length,8)
 assert.equal(surfaceAt(0,0,1),'wet')
 assert.equal(mud.surface,'mud')
 assert.ok(clean.v>wet.v&&wet.v>mud.v)
 assert.ok(mud.dirt>wet.dirt&&wet.dirt>clean.dirt)
})

import {municipal} from '../src/transit.js'
import {moveTraffic} from '../src/drive.js'
test('transit vehicles move, brake at a marked stop, dwell and depart',()=>{
 for(const t of municipal()){
  const [x,z]=t.path[t.step]
  let stopped=false
  for(let i=0;i<1800;i++){
   moveTraffic([t],{x:999,z:999},1/30,i/30)
   if(Math.hypot(x-t.x,z-t.z)<.01&&t.wait>2&&t.v===0)stopped=true
  }
  assert.ok(stopped&&Math.hypot(x-t.x,z-t.z)>10,t.type)
 }
})
import {conditions} from '../src/weather.js'
test('auto weather passes through seven phases and dawn to night',()=>{
 const steps=Array.from({length:7},(_,i)=>conditions(48*i,'cycle','auto'))
 assert.equal(new Set(steps.map(v=>v.cloud)).size>=6,true)
 assert.equal(steps[2].wet,1)
 assert.equal(steps[5].day,1)
 assert.equal(conditions(480,'cycle','auto').day,0)
})
