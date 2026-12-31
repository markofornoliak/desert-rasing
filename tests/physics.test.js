import test from 'node:test'
import assert from 'node:assert/strict'
import {Race,dt,idle} from '../src/race.js'
import {length,sample,project,angle,elevation,wet,obstacles,obstacle,cutAt,branchDistance,clamp,steering} from '../src/course.js'

const gas={...idle,gas:1}
function advance(r,t,controls=idle,auto=false){
  for(let i=0;i<Math.round(t/dt);i++)r.tick(controls,auto)
  return r.player
}
test('projection wraps across the finish and preserves offsets',()=>{
  for(let d=0;d<length;d+=2.35){
    const p=sample(d,3),s=project(p.x,p.z)
    assert.ok(Math.abs(s.side-3)<.03)
    assert.ok(Math.abs(angle(s.theta-p.theta))<.013)
    assert.ok(Math.min(Math.abs(s.d-d),Math.abs(length-Math.abs(s.d-d)))<.24)
  }
})
test('braking, reverse and throttle',()=>{
  const r=new Race()
  for(const c of r.cars.slice(1))c.ghost=9
  const p=advance(r,2,gas)
  assert.ok(p.v>15)
  advance(r,1.9,{...idle,brake:1})
  assert.ok(p.v<0)
  assert.equal(p.laps.length,0)
})
test('nitro spends charge, drift increases slip and recovers charge',()=>{
  const r=new Race(),q=new Race()
  for(const v of [r,q])for(const c of v.cars.slice(1))c.ghost=8
  const p=advance(r,1.8,{...gas,nitro:true})
  const base=advance(q,1.8,gas)
  assert.ok(p.v>base.v+9)
  const before=p.nitro
  advance(r,.37,{...gas,turn:1,drift:true})
  advance(q,.37,{...gas,turn:1})
  assert.ok(p.drift&&p.nitro>before)
  assert.ok(Math.abs(p.sideSpeed)>Math.abs(base.sideSpeed))
})
test('recovery cannot skip the next gate',()=>{
  const r=new Race()
  r.player.d=length*2.7
  r.recover()
  assert.ok(r.player.d<length/12&&r.player.ghost>0)
  assert.equal(r.player.gate,1)
  assert.equal(r.player.v,0)
})
test('barrier resolves penetration and motion',()=>{
  const r=new Race(),p=r.player
  // Put the obstacle on the actual forward axis, not the global z axis.
  obstacle(p.x+Math.sin(p.yaw)*1.6,p.z-Math.cos(p.yaw)*1.6,1)
  p.v=12
  try{
    r.tick(idle)
    assert.ok(p.impact.life>0&&p.dents[11]>0&&p.dents[11]<=.32)
    assert.equal(p.hit,0,'body impact is not a camera shake')
    assert.ok(Math.abs(p.v)<.1,'direct collision stops without reversing')
  }finally{obstacles.pop()}
})
test('all six drivers finish three laps, cross water and land after jumps',()=>{
  const r=new Race()
  let ford=false,maxAir=0,landed=false
  for(let i=0;i<240/dt&&!r.cars.every(c=>c.finish);i++){
    r.tick(idle,true)
    const p=r.player
    maxAir=Math.max(maxAir,p.air)
    if(maxAir>.12&&p.numContact===4)landed=true
    ford||=p.wet
    assert.ok(r.cars.every(c=>!c.ghost))
    assert.ok(Number.isFinite(p.y)&&p.y>=elevation(p.x,p.z)-.101)
    assert.ok(p.wheel.every(v=>v>=-.18&&v<=.11))
  }
  assert.ok(ford&&wet(381,-8))
  assert.ok(landed,'longest jump '+maxAir)
  for(const p of r.cars){
    assert.equal(p.laps.length,3)
    assert.equal(p.gate,37)
    assert.ok(Math.abs(p.laps.reduce((a,b)=>a+b,0)-p.finish)<.01)
  }
  assert.deepEqual(r.cars.map(c=>c.position).sort(),[1,2,3,4,5,6])
})
test('fixed-timestep runs are reproducible',()=>{
  const a=advance(new Race(),12,idle,true)
  const b=advance(new Race(),12,idle,true)
  assert.deepEqual(a,b)
})

test('both alternate lines can traverse a checkpoint without forcing recovery',()=>{
  const r=new Race(),p=r.player
  let first=false,second=false
  for(let n=0;n<100/dt&&p.d<1450;n++){
    const t=sample(p.d+10,cutAt(p.d+10))
    const error=angle(Math.atan2(t.x-p.x,p.z-t.z)-p.yaw)
    r.tick({turn:clamp(error*3,-1,1),gas:clamp((20-p.v)/3),brake:0})
    assert.equal(p.ghost,0)
    if(p.loc.side>19&&branchDistance(p.loc)<4){
      if(p.d<400)first=true
      if(p.d>1180)second=true
    }
  }
  assert.ok(first&&second)
  assert.ok(p.d>=1450&&p.gate===9)
})
test('assist is bounded and does not override intentional slides',()=>{
  const c=new Race().player
  c.v=21;c.yaw=1.5
  assert.ok(Math.abs(steering(c,0,false))<=.38)
  assert.equal(steering(c,1,true),1)
  assert.equal(steering(c,.52,false,false),.52)
})
test('shortcut steering targets repeat on all laps',()=>{
  for(const d of [235,288,331,1227,1295,1362]){
    const p=sample(d,cutAt(d)),loc=project(p.x,p.z)
    const car={...p,loc,v:25,yaw:p.theta,d}
    for(const lap of [1,2]){
      const next=d+length*lap
      assert.ok(Math.abs(cutAt(next)-cutAt(d))<1e-8)
      assert.ok(Math.abs(steering(car,0,false)-steering({...car,d:next},0,false))<1e-8)
    }
  }
})

test('a held empty tank cannot generate free nitro pulses',()=>{
  const r=new Race(),control=new Race()
  for(const a of [r,control]){
    a.player.v=16
    a.player.nitro=0
  }
  const boost={...gas,nitro:true}
  for(let i=0;i<240;i++){
    r.tick(boost);control.tick(gas)
    assert.equal(r.player.boost,false)
    assert.equal(r.player.v,control.player.v)
  }
  assert.ok(r.player.nitro>.03)
  r.tick(gas)
  r.tick(boost)
  assert.ok(r.player.boost)
  advance(r,.3,boost)
  assert.equal(r.player.boost,false)
  for(let i=0;i<80;i++){
    r.tick(i%2?boost:gas)
    assert.equal(r.player.boost,false,'flickering the control must also respect minimum charge')
  }
})

test('Realistic full pedal gives about 0.7 g on clay and loads the front axle',()=>{
  const r=new Race(true),p=r.player
  p.v=22
  for(let i=0;i<120;i++)r.drive(p,{...idle,brake:1})
  const g=(22-p.v)/9.81
  assert.ok(g>.67&&g<.73,'g = '+g)
  assert.ok(p.loadFront>.63&&p.pitch<-.01)
  assert.equal(new Race().realistic,false)
})
test('Realistic clay, sand and water grip differ and airborne tires cannot deliver torque',()=>{
  const trial=(off,wet,air=false)=>{
    const r=new Race(true),p=r.player
    p.loc.side=off?16:0
    if(wet){p.x=381;p.z=-8;p.loc=project(p.x,p.z);p.d=p.loc.d;p.gate=7}
    p.numContact=air?0:4
    r.drive(p,gas)
    return {grip:p.grip,speed:p.v}
  }
  const clay=trial(false,false),sand=trial(true,false),water=trial(false,true)
  assert.ok(clay.grip>sand.grip&&clay.grip>water.grip)
  assert.ok(clay.speed>sand.speed&&clay.speed>water.speed)
  assert.equal(trial(false,false,true).speed,0)
})
// Resample the same flat patch under the car. Retain the gearbox, engine,
// acceleration, yaw and slip between steps, removing grade and route changes.
function patch(r,ford,k){
  const c=r.player,x=ford?381:0,z=ford?-8:-30,y=elevation(x,z),loc=project(x,z)
  Object.assign(c,{x,z,y,vy:0,ground:y,pitch:0,roll:0,numContact:4,loc,d:loc.d,gate:ford?7:1})
  r.drive(c,k)
  assert.ok(c.wet===ford&&!c.off&&!c.ghost&&!c.boost)
}
test('two seconds at full throttle from 25 m/s in third, no nitro, little lateral slip',()=>{
  function trial(realistic,ford,turn=0){
    const race=new Race(realistic),car=race.player
    Object.assign(car,{v:25,gear:3,rpm:5050})
    let slip=0
    for(let i=0;i<2/dt;i++){
      patch(race,ford,{...gas,turn})
      slip=Math.max(slip,Math.abs(car.sideSpeed))
    }
    return {speed:car.v,slip}
  }
  for(const realistic of [false,true]){
    const dry=trial(realistic,false),water=trial(realistic,true)
    const loss=1-water.speed/dry.speed
    const dryTurn=trial(realistic,false,.16),wetTurn=trial(realistic,true,.16)
    console.log(realistic?'Realistic':'Arcade','dry/wet m/s',dry.speed,water.speed,
      'loss %',100*loss,'peak lateral m/s at 16% steering',wetTurn.slip)
    assert.ok(loss>=.05&&loss<=.10)
    assert.equal(water.slip,0)
    assert.ok(wetTurn.slip<.75&&wetTurn.slip<dryTurn.slip+.08)
  }
})
test('water and wet clay dry over fifteen seconds after the last contact',()=>{
  const race=new Race(),car=race.player
  car.v=16
  for(let i=0;i<1/dt;i++)patch(race,true,gas)
  assert.equal(car.wetness,1)
  assert.equal(car.mud,1)
  for(let i=1;i<=15/dt;i++){
    patch(race,false,idle)
    assert.ok(Math.abs(car.wetness-(1-i*dt/15))<1e-8)
  }
  assert.ok(car.mud<1e-8)
})

test('Realistic AI takes all 36 gates, lands, dries out and finishes on its own',()=>{
  const r=new Race(true),p=r.player
  let airborne=false,landed=false,muddy=false,dry=false
  for(let i=0;i<330/dt&&r.cars.some(c=>!c.finish);i++){
    const vy=p.vy
    r.tick(idle,true)
    if(p.air>.28){
      airborne=true
      assert.ok(Math.abs((p.vy-vy)/dt+9.81)<1e-6)
    }
    if(airborne&&p.numContact===4)landed=true
    if(p.wet&&p.mud>.5)muddy=true
    if(muddy&&!p.wet&&p.mud<.15)dry=true
    assert.ok(r.cars.every(c=>!c.ghost))
  }
  assert.ok(airborne&&landed&&muddy&&dry)
  for(const car of r.cars)assert.ok(car.finish&&car.gate===37&&car.laps.length===3)
})

test('car contact creases opposing panels, survives recovery and resets on restart',()=>{
  const race=new Race(),[a,b]=race.cars
  Object.assign(b,{x:a.x+Math.sin(a.yaw)*4.7,z:a.z-Math.cos(a.yaw)*4.7,yaw:a.yaw})
  a.v=18
  race.tick(idle)
  assert.ok(a.dents[11]>0&&b.dents[15]>0)
  assert.ok(a.impact.life>0&&b.impact.life>0)
  race.recover()
  assert.ok(a.dents[11]>0)
  assert.ok(new Race().player.dents.every(v=>v===0))
})

test('Realistic dry clay jet reaches +4 m/s² in 150 ms, including during gear changes',()=>{
  const race=new Race(true),boost={...gas,nitro:true}
  let fullJetDuringShift=false
  for(let v=10;v<=40;v++){
    const p=new Race(true).player
    Object.assign(p,{v,gear:1+Math.ceil((v-14)/10),rpm:4200})
    for(let i=1;i<=24;i++){
      // Resample at the exact requested speed after the ramp. Compare from
      // identical states so drag and a gear change cannot mask the jet.
      if(i===19)p.v=v
      const base=structuredClone(p)
      race.drive(base,gas)
      race.drive(p,boost)
      const delta=(p.v-base.v)/dt
      assert.ok(!p.off&&!p.wet&&p.numContact===4)
      assert.ok(Math.abs(delta-4*Math.min(i/18,1))<.001,`${v} m/s tick ${i} Δa=${delta}`)
      if(i>=18&&p.cut>0)fullJetDuringShift=true
      assert.equal(p.flame,1)
      if(i===1)assert.equal(p.kick,.2)
    }
    race.drive(p,gas)
    assert.equal(p.boostTime,0)
    assert.ok(p.kick<1e-8)
    for(let i=2;i<=10;i++){
      race.drive(p,gas)
      assert.equal(p.flame>0,i<10)
    }
  }
  assert.ok(fullJetDuringShift)
})

test('Arcade retains immediate +17 on clay, Realistic jet works above tire grip',()=>{
  for(const realistic of [false,true]){
    const race=new Race(realistic),p=race.player
    Object.assign(p,{v:10,boostTime:realistic?.15:0,boost:realistic,rpm:4650})
    if(realistic)p.numContact=1
    const base=structuredClone(p)
    race.drive(base,gas)
    race.drive(p,{...gas,nitro:true})
    assert.ok(Math.abs((p.v-base.v)/dt-(realistic?4:17))<1e-6)
    race.recover()
    assert.equal(p.flame+p.kick+p.boostTime,0)
  }
})

test('one stationary submerged tire coats the car until the last wheel clears the bank',()=>{
  const r=new Race(),p=r.player
  const x=381,z=18.9,y=elevation(x,z),loc=project(x,z)
  assert.equal(wet(x,z),false)
  for(const [yaw,mask] of [[Math.PI/4,1],[-3*Math.PI/4,8]]){
    Object.assign(p,{x,z,y,yaw,ground:y,loc,d:loc.d,gate:7})
    for(let i=0;i<1/dt;i++)r.drive(p,idle)
    assert.equal(p.v,0)
    assert.equal(p.wetMask,mask)
    assert.equal(p.wetness,1)
    assert.ok(p.mud>0)
  }
  patch(r,false,idle)
  assert.equal(p.wetMask,0)
  assert.equal(p.wetness,1-dt/15)
})
