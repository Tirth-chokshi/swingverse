import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {radius,toursFor,placesFor} from '../src/game/routes/tours.js'
import * as manhattan from '../src/game/routes/manhattan.js'
import * as sunset from '../src/game/routes/course.js'
import {edgesOf} from '../src/game/courses/place.js'
import {stages} from '../src/game/courses/fit.js'

globalThis.__SITE__ = {origin:'https://example.org',title:'Swingverse'}
const {createRoutes} = await import('../src/game/routes.js')

function memory() {
  const data = new Map()
  return ()=>({getItem:key=>data.get(key),setItem:(key,n)=>data.set(key,n)})
}
function game(course) {
  const motor = {position:new Vector3()}
  const race = createRoutes({shapes:[],waterAt:()=>false},course)
  let t = 0
  function move({x,z,y=5}) {
    motor.position.set(x,y,z)
    race.step(t+=1/60,1/60,motor,{})
  }
  move(course.start)
  return {race,motor,move}
}

for (const [city,course] of Object.entries({sunset,manhattan})) {
  test(city+' tours use distinct, reachable map areas and stay out of the race',async()=>{
    const tours = await toursFor(city,memory()), {places} = await placesFor(city)
    const within = edgesOf(stages[city])
    assert.equal(tours.length,2)
    const visited = []
    for (const tour of tours) {
      const {race,motor,move} = game(course)
      assert(race.ready)
      race.explore(tour,motor)
      assert(race.roaming)
      assert(!race.active)
      assert.equal(tour.points.length,3)
      for (const [i,p] of tour.points.entries()) {
        assert(places.some(([label,x,z])=>label===p.name && x===p.x && z===p.z))
        assert(within(p.x,p.z,radius))
        assert(visited.every(q=>Math.hypot(q.x-p.x,q.z-p.z)>radius*2))
        visited.push(p)
        assert.equal(race.tour.index,i)
        assert.deepEqual(race.target.toArray(),[p.x,motor.position.y+1,p.z])
        move({...p,x:p.x+radius+.01,y:325})
        assert.equal(race.target.y,326)
        assert.equal(race.poll(),undefined)
        move({...p,x:p.x+radius,y:325})
        assert.deepEqual(race.poll(),{type:'visit',name:p.name,tour:tour.name,last:i===2})
        assert.equal(tour.count,i+1)
      }
      assert(tour.complete)
      assert.equal(race.tour,null)
      assert.equal(race.target,null)
      assert.equal(race.result,null)
      assert.equal(race.elapsed,0)
      assert.equal(race.mark,0)
      assert.equal(race.state,'idle')
      assert.equal(race.poll(),undefined)
    }
  })
}

test('only the next landmark counts, with a fresh entry after starting inside',async()=>{
  const [tour] = await toursFor('manhattan',memory())
  const {race,motor,move} = game(manhattan)
  const [a,b,c] = tour.points
  move(a)
  assert.equal(race.poll().type,'start')
  race.explore(tour,motor)
  assert(race.tour.inside)
  move(a)
  assert.equal(tour.count,0)
  move(b)
  assert.equal(tour.count,0)
  move(a)
  assert.equal(tour.count,1)
  for (let i=0;i<60*90;i++) move(c)
  assert.equal(race.tour.index,1)
  assert.equal(race.poll().name,a.name)
  assert.equal(race.poll(),undefined)
  race.explore(null,motor)
  move(b)
  assert.equal(race.target,null)
  assert.equal(tour.count,1)
})

test('progress survives a reload, belongs to its tour and stays complete on replay',async()=>{
  const store = memory()
  const [tour] = await toursFor('sunset',store)
  const {race,motor,move} = game(sunset)
  race.explore(tour,motor)
  move(tour.points[0])
  // Go here resets the player and then roams. The landing cannot count.
  race.reset()
  race.roam()
  move(tour.points[1])
  assert.equal(tour.count,1)
  assert.equal(race.tour,null)
  const [again,other] = await toursFor('sunset',store)
  assert.equal(other.count,0)
  assert.equal(again.count,1)
  assert((await toursFor('manhattan',store)).every(t=>!t.count))
  move(sunset.start)
  race.explore(again,motor)
  move(tour.points[1])
  move(tour.points[2])
  assert(again.complete)
  race.explore(again,motor)
  assert.equal(race.tour.index,0)
  move(tour.points[0])
  assert((await toursFor('sunset',store))[0].complete)
  race.reset()
  move(sunset.start)
  assert.equal(race.tour,null)
  assert(race.ready)
  assert.deepEqual(race.target.toArray(),sunset.rings[0].slice(0,3))
})

test('a malformed save or blocked storage leaves tours playable',async()=>{
  for (const storage of [()=>{throw Error('blocked')},()=>({getItem:()=>'-1'}),()=>({getItem:()=>'4'})]) {
    const [tour] = await toursFor('sunset',storage)
    assert.equal(tour.count,0)
    const trip = tour.start(sunset.start)
    for (const p of tour.points) trip.visit(p)
    assert(tour.complete)
    assert.equal(trip.visit(sunset.start),null)
  }
})
