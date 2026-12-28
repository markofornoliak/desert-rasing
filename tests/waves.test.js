import test from 'node:test'
import assert from 'node:assert/strict'
import {Waves,halfAngle} from '../src/waves.js'
import {dt} from '../src/race.js'

test('measured travel between two probes follows sqrt(g H) within 10 percent',()=>{
  for(const H of [.06,.12,.21]){
    const f=new Waves(()=>H)
    const expected=Math.sqrt(9.81*H),center=f.width*f.height/2+f.width/2
    assert.ok(expected*f.step/f.dx<=.7)
    // Release a stationary Gaussian ridge, then track the outgoing crest.
    for(let i=0;i<f.h.length;i++){
      const x=(i%f.width-f.width/2)*f.dx
      f.h[i]=f.previous[i]=.01*Math.exp(-x*x/.65)
    }
    const first=[],last=[]
    for(let i=0;i*f.step<7/expected;i++){
      f.advance()
      first.push(f.h[center+6]);last.push(f.h[center+18])
    }
    const peak=a=>a.indexOf(Math.max(...a))
    const speed=12*f.dx/((peak(last)-peak(first))*f.step)
    console.log('Depth',H,'m, crest speed',speed,'expected',expected,'m/s')
    assert.ok(Math.abs(speed/expected-1)<.1)
  }
})

test('wedge only above c, moving sources leave a four-second foam trail',()=>{
  const field=new Waves(),c=Math.sqrt(9.81*.21)
  assert.equal(halfAngle(c,c),0)
  assert.ok(Math.abs(halfAngle(2*c,c)-Math.PI/6)<1e-8)
  for(let i=0;i<60;i++){
    field.disturb(381,-8+i*dt*25,.18,25,0,-1,true)
    field.tick()
  }
  assert.ok(field.h.some(h=>h>.01)&&field.h.some(h=>h<-.01))
  for(let i=0;i<3/dt;i++)field.tick()
  assert.ok(field.foam.some(f=>f>.5))
  for(let i=0;i<1.1/dt;i++)field.tick()
  assert.ok(field.foam.every(f=>f===0))
  field.clear()
  assert.ok(field.h.every(h=>h===0)&&field.previous.every(h=>h===0))
})
