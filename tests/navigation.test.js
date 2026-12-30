import {test} from 'node:test'
import assert from 'node:assert/strict'
import {directions} from '../src/navigation.js'
import {roads,places,workshops,circles,river,bridges} from '../src/roads.js'
import {spawn} from '../src/drive.js'
test('all road ends, landmarks and services are reachable',()=>{
 for(const r of [...roads.flatMap(r=>[r.path[0],r.path.at(-1)]).map(([x,z])=>({x,z})),...places,...workshops]){
  assert.ok(directions(spawn(),r),JSON.stringify(r))
 }
})
test('navigation uses bridges and goes around islands, with direct same-lane navigation',()=>{
 for(const dest of [{x:2000,z:4110},{x:-1122,z:27},{x:1510,z:0}]){
  const route=directions(spawn(),dest)
  for(const [i,[x,z]] of route.path.slice(1).entries()){
    const [a,b]=route.path[i]
    for(let n=0;n<100;n++){
      const u=x+(a-x)*n/100,v=z+(b-z)*n/100
      assert.ok(!circles.some(([cx,cz])=>Math.hypot(u-cx,v-cz)<23))
      if(Math.abs(u-river(v))<59)assert.ok(bridges.includes(v))
    }
  }
 }
 assert.equal(directions({x:0,z:4},{x:0,z:144}).length,140)
})
