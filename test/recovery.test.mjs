import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import * as island from '../src/game/routes/manhattan.js'
import * as summit from '../src/game/routes/course.js'
import {recoveryNote} from '../src/game/routes/hud.js'
import {raceOf} from '../src/game/courses/course.js'
import {decode,encode} from '../src/game/courses/code.js'

globalThis.__SITE__ = {origin:'https://example.com',title:'Swingverse'}
const {createRoutes} = await import('../src/game/routes.js')
const dt = 1/60
const made = raceOf(decode(encode({city:'sunset',start:{x:-100,y:40,z:0},
  orbs:[{x:0,y:40,z:0},{x:100,y:40,z:0}]})),summit)

// Run the actual route clock. Set up earlier marks directly, then approach
// the one under test on a straight line at 48 m/s, with the body centre
// (one metre above the feet) the given distance above and to one side.
function approach(plan=made,index=0) {
  const race = createRoutes({shapes:[],waterAt:()=>false},plan)
  const motor = {position:new Vector3()}
  let ticks = 0
  const step = (x,y,z)=>{
    motor.position.set(x,y,z)
    race.step(++ticks*dt,dt,motor,{})
  }
  const {start,rings} = plan
  step(start.x,start.y-(start.orb ? 1 : 0),start.z)
  for (let j=0;j<index;j++) {
    const [x,y,z] = rings[j]
    step(x,y-1,z)
  }
  const [x,y,z] = rings[index]
  const dx = x-motor.position.x, dz = z-motor.position.z, length = Math.hypot(dx,dz)
  const u = dx/length, v = dz/length
  const at = (along,above,side=0)=>step(x+along*u-side*v,y-1+above,z+along*v+side*u)
  function fly(above,side=0,end=30) {
    for (let i=-30;i<=end;i++) at(i*.8,above,side)
  }
  function news() {
    const all = []
    for (let e;(e=race.poll());) all.push(e)
    return all
  }
  return {at,fly,race,news}
}

for (const plan of [island,summit,made]) {
  test(plan.title+' gives a local cue at every sphere with no additional race events',()=>{
    for (let i=0;i<plan.rings.length;i++) {
      const {race,fly,news} = approach(plan,i)
      const target = race.way.course[i].point
      fly(19)
      assert.equal(race.mark,i)
      assert.equal(race.state,'run')
      assert.equal(race.target,target)
      assert.equal(recoveryNote(i,race.nearMiss),'Missed '+(i+1)+' · 3 m high')
      assert.deepEqual(news().map(e=>e.type),['start',...Array(i).fill('pass')])
    }
  })
  test(plan.title+' honours the full grace distance and clears hints on a pass',()=>{
    for (let i=0;i<plan.rings.length;i++) {
      const {race,fly,news} = approach(plan,i)
      fly(16)
      assert.equal(race.mark,i+1)
      assert.equal(race.nearMiss,null)
      assert.equal(news().filter(e=>e.type==='pass').length,i+1)
    }
  })
}

test('near misses distinguish low, sideways and diagonal approaches and sub-metre gaps',()=>{
  for (const [above,side,label] of [[-19,0,'3 m low'],[0,19,'3 m off'],[12,16,'4 m off'],
    [16.01,0,'<1 m high'],[26,0,'10 m high']]) {
    const {race,fly} = approach()
    fly(above,side)
    assert.equal(recoveryNote(0,race.nearMiss),'Missed 1 · '+label)
  }
})

test('no cue for a distant pass, a hover or a last-second correction',()=>{
  const {race,at,fly} = approach()
  fly(26.01)
  assert.equal(race.nearMiss,null)
  fly(19,0,2)
  for (let i=0;i<120;i++) at(1.6,19)
  assert.equal(race.nearMiss,null)
  at(0,16)
  assert.equal(race.mark,1)
  assert.equal(race.nearMiss,null)
})

test('a cue expires once, re-arms on another approach and clears on retry or free roam',()=>{
  const {race,at,fly} = approach()
  fly(19)
  assert(race.nearMiss)
  for (let i=0;i<180;i++) at(24+i*.2,19)
  assert.equal(race.nearMiss,null)
  for (let i=30;i>=-30;i--) at(i*.8,19)
  assert(race.nearMiss)
  at(-23,19)
  assert.equal(race.nearMiss,null)
  fly(19)
  assert(race.nearMiss)
  race.roam()
  assert.equal(race.nearMiss,null)
  assert.equal(race.target,null)
  const retry = approach()
  retry.fly(-19)
  assert(retry.race.nearMiss)
  retry.race.reset()
  assert.equal(retry.race.nearMiss,null)
})

test('turning back keeps the clock, normal pass events and finish splits intact',()=>{
  const {race,at,fly,news} = approach()
  fly(19)
  assert(race.nearMiss)
  const before = race.elapsed
  at(0,0)
  assert.equal(race.nearMiss,null)
  assert(race.elapsed > before)
  at(100,0)
  const events = news()
  assert.deepEqual(events.map(e=>e.type),['start','pass','pass','finish'])
  assert.deepEqual(race.result.splits,events.filter(e=>e.type==='pass').map(e=>e.split))
  assert.equal(race.result.time,Math.round(race.elapsed*100))
  assert.equal(race.nearMiss,null)
})
