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

test('outer crests of a single moving tire diverge at asin(c/v)',()=>{
  for(const [speed,H] of [[5,.12],[20,.21]]){
    const f=new Waves(()=>H)
    const ticks=Math.floor(36/speed/f.step)*Math.round(f.step/dt)
    for(let i=1;i<=ticks;i++){
      f.disturb(381-(ticks-i)*dt*speed,-8,H,speed,1,0,false)
      f.tick()
    }
    // Find the first crest seen from still water, on each side of the
    // track. Interpolate its peak from three heights to reduce grid error.
    function radius(behind,side){
      const col=f.width/2-Math.round(behind/f.dx)
      const at=j=>f.h[col+f.width*(f.height/2+(side>0?j:-1-j))]
      for(let j=f.height/2-2;j>0;j--){
        const a=at(j-1),b=at(j),c=at(j+1)
        if(b>1e-7&&b>=a&&b>c)return (j+.5+.5*(a-c)/(a+c-2*b))*f.dx
      }
      assert.fail('Missing wave crest')
    }
    const expected=Math.asin(Math.sqrt(9.81*H)/speed)
    for(const side of [-1,1]){
      const measured=Math.atan((radius(21,side)-radius(5,side))/16)
      console.log('Wake at',speed,'m/s, half-angle',measured*180/Math.PI,'expected',expected*180/Math.PI,'deg')
      assert.ok(Math.abs(measured/expected-1)<.1)
    }
  }
})
