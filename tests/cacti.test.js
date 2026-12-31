import test from 'node:test'
import assert from 'node:assert/strict'
import {Race,idle} from '../src/race.js'
import {Cacti,haptics} from '../src/cacti.js'
import {obstacle,obstacles,nearestBarrier} from '../src/course.js'

function setup(realistic,field,speed=25){
  const r=new Race(realistic,field),c=r.player
  c.yaw=0;c.v=speed;c.dents[7]=.6
  return r
}
for(const mode of [false,true])test('identical chassis for 120 ticks after contact, realistic='+mode,()=>{
  for(const speed of [25,-9,74]){
    const field=new Cacti(),a=setup(mode,new Cacti(),speed),b=setup(mode,field,speed)
    const {x,z}=a.player
    field.add(x+.94,z-2.8*Math.sign(speed),1)
    field.add(x-.84,z-2.8*Math.sign(speed),1)
    const k={...idle,gas:+(speed>0),nitro:speed>0}
    let at
    for(let i=0;i<150;i++){
      a.tick(k);b.tick(k)
      if(b.breaks.count===2)at??=i
      assert.deepEqual(b.player,a.player)
    }
    assert.ok(at<30)
    assert.equal(b.breaks.count,2)
    b.recover()
    assert.equal(b.breaks.broken.size,2)
    assert.equal(setup(mode,field).breaks.count,0)
  }
})
test('overflight, reverse brush, simultaneous AI and bounded pool',()=>{
  const field=new Cacti(),r=setup(false,field)
  const {x,z}=r.player
  field.add(x+1.37,z,1)
  assert.equal(nearestBarrier(x,z),undefined)
  r.breaks.test({...r.player,y:5},x,z,0)
  assert.equal(r.breaks.count,0)
  r.breaks.test({...r.player,id:2,v:-9},x,z-.1,1)
  r.breaks.test(r.player,x,z,1)
  assert.equal(r.breaks.count,1)
  assert.equal(r.breaks.pool[0].car,2)
  assert.ok(r.breaks.pool[0].dz>0)
  for(let i=0;i<24;i++)field.add(x,z,1)
  r.breaks.test(r.player,x,z,2)
  assert.equal(r.breaks.broken.size,25)
  assert.equal(r.breaks.active.size,16)
})
for(const realistic of [false,true])test('coincident stone keeps full solid response on the same step, realistic='+realistic,()=>{
  const f=new Cacti(),r=setup(realistic,f),a=setup(realistic,new Cacti())
  const {x,z}=r.player
  f.add(x,z-2.7,1);obstacle(x,z-2.7,.32)
  try{
    for(const sim of [a,r])sim.drive(sim.player,idle)
    assert.equal(r.breaks.count,1)
    assert.ok(a.player.impact&&Math.abs(a.player.v)<.1)
    assert.deepEqual(a.player,r.player)
    for(let i=0;i<120;i++){
      for(const sim of [a,r])sim.drive(sim.player,idle)
      assert.deepEqual(a.player,r.player)
    }
    assert.equal(r.breaks.count,1)
  }finally{obstacles.pop()}
})
test('haptics mock protects boost, settings, denial and unsupported devices',()=>{
  const pulse=haptics(),log=[],nav={vibrate:n=>{log.push(n);return true}}
  pulse(30,true,0,nav);pulse(15,true,10,nav);pulse(15,true,140,nav)
  pulse(15,true,210,nav);pulse(15,false,400,nav)
  pulse(15,true,420,{...nav,userActivation:{hasBeenActive:false}})
  assert.deepEqual(log,[30,15])
  for(const n of [{},{vibrate:()=>false},{vibrate(){throw Error()}}])
    assert.equal(haptics()(15,true,0,n),false)
})
