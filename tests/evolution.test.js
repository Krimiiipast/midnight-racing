import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Events,courses} from '../src/race.js'
import {spawn,makeTraffic,drive,Obstacles,resetToRoad} from '../src/drive.js'
import {findCar} from '../src/fleet.js'
import {tuned} from '../src/profile.js'
import {rating,grade} from '../src/performance.js'
import {match,raceTraffic,eligibility} from '../src/competition.js'

test('performance tiers unlock events and stronger cars receive stronger opponents',()=>{
 const base=findCar('coupe'), fast=findCar('phantom')
 assert.ok(rating(tuned(base,{engine:1}))>rating(base))
 assert.equal(grade(rating(fast)),'S+')
 const e=new Events(),prestige=courses.find(c=>c.id==='banks')
 e.profile.wins.push('sprint0')
 assert.match(eligibility(e.profile,prestige,base),/535/)
 assert.equal(eligibility(e.profile,prestige,fast),'')
 const sample=(spec,d)=>match(spec,courses[0],5,d,()=>.5)
 const score=grid=>grid.reduce((a,b)=>a+b.score,0)
 assert.ok(score(sample(fast,1))>score(sample(base,1)))
 const skills=[0,1,2].map(d=>sample(base,d)[0].skill)
 assert.ok(skills[0]<skills[1]&&skills[1]<skills[2])
})
test('fixed starting positions with clear lanes, preserved on retry even after switching presets',()=>{
 const e=new Events(),p=spawn(),course=courses[0]
 Object.assign(p,{x:course.x,z:course.z})
 e.quality=2
 e.advance(p,.01)
 assert.ok(e.start(p))
 assert.equal(e.position(p),6)
 const cars=[p,...e.rivals]
 for(const a of cars)for(const b of cars)if(a!==b)assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>4.8)
 const before=structuredClone(e.rivals)
 e.advance(p,3.01)
 e.quality=e.difficulty=0
 assert.ok(e.retry(p))
 assert.deepEqual(e.rivals,before)
 const traffic=makeTraffic()
 const dense=raceTraffic(traffic,course,before)
 assert.ok(dense.length>traffic.length*.8)
 assert.ok(dense.every(t=>Math.hypot(t.x-course.x,t.z-course.z)>55))
 assert.equal(raceTraffic(traffic,courses.find(c=>c.id==='autodrome'),before).length,0)
})
test('a hard side impact rolls the car, settles and permits recovery without repairs',()=>{
 const p={...spawn(),side:53}
 const wall=new Obstacles()
 wall.add(5,92,.2,50)
 let peak=0
 for(let i=0;i<240;i++){
  drive(p,{up:false,down:false,left:false,right:false},1/120,wall)
  peak=Math.max(peak,p.lift)
  assert.ok(p.x<4)
 }
 assert.ok(peak>.25&&peak<1)
 assert.equal(p.upsideDown,true)
 assert.equal(p.lift,0)
 resetToRoad(p,[])
 assert.equal(p.flip,0)
 assert.equal(p.upsideDown,false)
 assert.ok(p.sideDamage>0)
})
