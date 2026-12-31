import {test} from 'node:test'
import assert from 'node:assert/strict'
import {profile,buildFor,parse,install,quote} from '../src/profile.js'
import {design,layer} from '../src/design.js'

test('paint, parts and vinyls are charged atomically and round-trip for just the edited vehicle',()=>{
 const p=profile({cash:10000}), build={...buildFor(p,'coupe'),hood:1,tint:2}
 const a=design({finish:4,colors:{roof:'#142b37'},layers:[layer(),layer({side:3,number:84})]})
 const price=quote(p,'coupe',build,false,a)
 assert.equal(price,420+270+490+120+180)
 assert.equal(install({...p,cash:0},'coupe',build,false,a),false)
 assert.deepEqual(p.designs,{})
 assert.ok(install(p,'coupe',build,false,a))
 const loaded=parse(JSON.stringify(p))
 assert.equal(loaded.cash,10000-price)
 assert.deepEqual(loaded.designs.coupe,a)
 assert.equal(loaded.designs.sedan,undefined)
 assert.deepEqual(buildFor(loaded,'coupe'),build)
 assert.equal(quote(loaded,'coupe',build,false,a),0)
})
test('imported styles cannot supply arbitrary paths, shader input or unbounded layers',()=>{
 const a=design({colors:{body:'url(...)'},layers:Array(90).fill({angle:1000,side:-3})})
 assert.equal(a.layers.length,8)
 assert.equal(a.layers[0].angle,180)
 assert.equal(a.layers[0].side,0)
 assert.deepEqual(a.colors,{})
})
