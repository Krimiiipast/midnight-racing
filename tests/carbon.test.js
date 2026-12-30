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
