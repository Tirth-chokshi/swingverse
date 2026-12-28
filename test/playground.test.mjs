import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {makePlayer} from '../scripts/playground/runner.js'

const zero = new Vector3()
const tick = (player,action,reset=true,speed=0) =>
  player.update(0,1/60,speed,reset,{velocity:zero,mode:'ground',...action})

test('the playground runner supplies the throwing hand in world space on either side',()=>{
  const runner=makePlayer()
  runner.root.position.set(-40,89,150)
  runner.root.rotation.y=Math.PI/2
  const anchor=runner.root.position.clone().add(new Vector3(0,20,0))
  for(const hand of [1,-1]){
    tick(runner,{mode:'swing',anchor,hand})
    const [throwing,free]=hand===1?runner.wrists:[...runner.wrists].reverse()
    assert.ok(throwing.y>free.y)
    assert.ok(throwing.y>90.5)
    assert.ok(hand*(throwing.z-150)<0)
    assert.ok(throwing.distanceTo(runner.root.position)<2.2)
  }
})

test('the playground runner keeps a finite pose through changes of speed, activity and clothing',()=>{
  const runner=makePlayer()
  tick(runner,{})
  const body=runner.root.children[0]
  const first=body.instanceColor.array.slice()
  runner.wear('chalk')
  for(const mode of ['ground','jump','air','land','vault','wall','swim','swing']){
    for(const speed of [0,1.5,5,20,120]){
      const anchor=mode==='swing'?new Vector3(speed,10,-speed):null
      tick(runner,{mode,velocity:new Vector3(speed,-speed,speed),dive:speed>20,anchor},false,speed)
      assert.ok(body.count>0 && body.count<=body.instanceMatrix.count)
      assert.ok(body.instanceMatrix.array.every(Number.isFinite))
      for(const pt of [...runner.feet,runner.eyes,...runner.wrists])assert.ok(pt.length()<3)
    }
  }
  assert.notDeepEqual(first,body.instanceColor.array)
  assert.equal(runner.outfit.id,'chalk')
})
