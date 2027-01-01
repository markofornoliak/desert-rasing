import test from 'node:test'
import assert from 'node:assert/strict'
import {Race} from '../src/race.js'
import {engineFrame} from '../src/audio.js'
import {Engines} from '../src/v8-worklet.js'

// Parseval: subtract the DC and paired low bins from the windowed total.
// A quarter second gives 4 Hz bins. Include 300 Hz in the low band.
function measure(pcm,rate){
  const n=rate/4,x=new Float64Array(n)
  let squares=0,total=0,low=0,dc=0
  for(let i=0;i<n;i++){
    const s=pcm[pcm.length-n+i]
    squares+=s*s;dc+=s
    x[i]=s*(.5-.5*Math.cos(2*Math.PI*i/n))
    total+=x[i]*x[i]
  }
  for(let k=0;k<=75;k++){
    let re=0,im=0
    for(let i=0;i<n;i++){
      const angle=2*Math.PI*i*k/n
      re+=x[i]*Math.cos(angle);im-=x[i]*Math.sin(angle)
    }
    low+=(re*re+im*im)*(k?2:1)
  }
  return {rms:Math.sqrt(squares/n),high:1-low/(n*total),mean:dc/n}
}

for(const rate of [44100,48000])test('3500 rpm, full throttle to closed at '+rate+' Hz',()=>{
  const player=new Race().player,mixer=new Engines(rate)
  player.rpm=3500
  const render=throttle=>{
    player.throttle=throttle
    mixer.set(engineFrame(player,[player]))
    const pcm=new Float32Array(rate)
    mixer.render(pcm,new Float32Array(rate))
    assert.ok(pcm.every(s=>Math.abs(s)<1))
    return measure(pcm,rate)
  }
  const on=render(1),off=render(0)
  const drop=20*Math.log10(on.rms/off.rms)
  console.log(rate,'Hz:',drop.toFixed(2),'dB drop,',(100*on.high).toFixed(2),'% above 300 Hz')
  assert.ok(drop>=6&&on.high>=.4)
  assert.ok(Math.abs(on.mean)<.005&&Math.abs(off.mean)<.005)
})

test('passing car moves across the listener, falls in pitch and loses treble at distance',()=>{
  const [p,r]=new Race().cars
  Object.assign(p,{x:0,y:0,z:0,yaw:0})
  Object.assign(r,{x:-3,y:0,z:28,yaw:0,v:42,rpm:5200})
  const read=()=>engineFrame(p,[r]).cars[1]
  const approach=read()
  r.z=0
  const near=read()
  r.z=-28;r.x=3
  const away=read()
  assert.ok(approach.rpm>near.rpm&&near.rpm>away.rpm)
  assert.ok(near.left>near.right&&away.right>away.left)
  assert.ok(near.left>approach.left&&near.hz>away.hz)
  r.z=97
  assert.equal(read(),undefined)
  p.loc.d=440
  assert.ok(engineFrame(p,[p]).echo>0)
  p.loc.d=570
  assert.ok(engineFrame(p,[p]).echo>0)
  p.loc.d=1200
  assert.equal(engineFrame(p,[p]).echo,0)
})

test('six engines, shift transients and canyon echo stay finite and below full scale',()=>{
  const {cars,player}=new Race(),mixer=new Engines(48000)
  player.loc.d=440
  for(const c of cars)Object.assign(c,{x:player.x+c.id,z:player.z,rpm:5100,throttle:1})
  const left=new Float32Array(128),right=new Float32Array(128)
  let peak=0
  for(let i=0;i<375;i++){
    if(i===90||i===220)for(const c of cars)c.boost=i===90
    if(i===150)for(const c of cars)c.shifts++
    if(i===250)for(const c of cars)c.throttle=0
    if(i%5===0)mixer.set(engineFrame(player,cars))
    mixer.render(left,right)
    for(let j=0;j<left.length;j++)peak=Math.max(peak,Math.abs(left[j]),Math.abs(right[j]))
  }
  assert.ok(peak>.25&&peak<1)
})

test('jet ignition, sustained roar and release are audible separately from the V8',()=>{
  const p=new Race().player,rate=48000
  const dry=new Engines(rate),wet=new Engines(rate)
  const diff=(boost,ms)=>{
    const a=new Float32Array(ms*48),b=new Float32Array(a.length)
    for(const [mixer,buf] of [[dry,a],[wet,b]]){
      p.boost=boost&&mixer===wet
      mixer.set(engineFrame(p,[p]))
      mixer.render(buf,new Float32Array(a.length))
    }
    return Math.sqrt(a.reduce((sum,x,i)=>sum+(x-b[i])**2,0)/a.length)
  }
  assert.equal(diff(false,250),0)
  const pop=diff(true,30),roar=diff(true,400),hold=diff(true,30)
  const tail=diff(false,180),end=diff(false,50)
  assert.ok(pop>roar*1.5&&roar>.04&&hold<pop*.8)
  assert.ok(tail>0&&tail<roar&&end<.002)
})

import {ContactAudio,roadFrame} from '../src/contacts.js'
import {Cacti} from '../src/cacti.js'
test('wheel events survive between draws, grouped by axle, with a quiet stop and one exit',()=>{
  const r=new Race(),c=r.player,audio=new ContactAudio()
  c.v=28;c.immersion.fill(.08)
  for(const mask of [1,3,3,7,15,15,15]){
    c.wetMask=mask;r.time+=1/120;audio.tick(r)
  }
  const events=audio.drain()
  assert.deepEqual(events.map(e=>e.axle),[0,1])
  assert.ok(events[1].time>events[0].time)
  assert.ok(roadFrame(c).water>0)
  c.v=0
  assert.ok(Object.values(roadFrame(c)).every(x=>x===0))
  c.v=-16;c.wetMask=0
  audio.tick(r);audio.tick(r)
  assert.deepEqual(audio.drain().map(e=>e.kind),['drops'])
  c.numContact=0
  assert.equal(roadFrame(c).clay,0)
})
test('one dry crack per broken plant, no collision, no retrigger during tail',()=>{
  const field=new Cacti(),race=new Race(false,field),p=race.player,audio=new ContactAudio()
  field.add(p.x,p.z,1)
  for(let i=0;i<20;i++){race.tick();audio.tick(race)}
  assert.equal(p.impact,null)
  assert.deepEqual(audio.drain().map(e=>e.kind),['cactus'])
})
test('distinct finite decaying contact voices with bounded polyphony',()=>{
  const levels=new Set()
  for(const kind of ['stone','metal','suspension','splash','drops','cactus']){
    const mixer=new Engines(48000),left=new Float32Array(72000),right=left.slice()
    mixer.set({cars:[],echo:0,road:{},events:[{kind,power:.8,pan:.4,time:1}]})
    mixer.render(left,right)
    assert.ok(left.every(Number.isFinite)&&right.every(Number.isFinite))
    assert.ok(left.slice(-2000).every(x=>x===0))
    levels.add(left.reduce((n,x)=>n+x*x,0))
    assert.equal(mixer.road.slots.length,16)
  }
  assert.equal(levels.size,6)
})

test('overrun shifts energy toward the low exhaust modes at 5581 rpm',()=>{
  const rate=48000,player=new Race().player,mixer=new Engines(rate)
  Object.assign(player,{rpm:5581,gear:4,throttle:0})
  mixer.set(engineFrame(player,[player]))
  const pcm=new Float32Array(rate)
  mixer.render(pcm,new Float32Array(rate))
  const low=1-measure(pcm,rate).high
  assert.ok(low>.41&&low<.69,'low energy '+low)
})

// Regression: the wet-mask edges are sampled at the 120 Hz physics clock,
// then the next display delivery contains several timestamped strikes.
function renderedDifference(rate,events,control,offset=0){
  const a=new Engines(rate),b=new Engines(rate)
  const frame={cars:[],echo:0,road:{}}
  const signal=rate/2|0,al=new Float32Array(signal),ar=al.slice(),bl=al.slice(),br=al.slice()
  a.set({...frame,events});b.set({...frame,events:control})
  a.render(al,ar);b.render(bl,br)
  return al.findIndex((v,i)=>Math.abs(v-bl[i])+Math.abs(ar[i]-br[i])>1e-8)-offset
}
for(const rate of [44100,48000])for(const reverse of [false,true])test('slow-frame axle sample order and spacing '+rate+' Hz '+(reverse?'reverse':'forward'),()=>{
  for(const ticks of [2,25]){
    const r=new Race(),c=r.player,audio=new ContactAudio()
    c.v=reverse?-28:28;c.immersion.fill(.06)
    c.wetMask=reverse?12:3;r.time=1/120;audio.tick(r)
    for(let i=1;i<ticks;i++){r.time+=1/120;audio.tick(r)}
    r.time+=1/120;c.wetMask=15;audio.tick(r)
    const e=audio.drain()
    assert.deepEqual(e.map(x=>x.axle),reverse?[1,0]:[0,1])
    const expected=Math.round((e[1].time-e[0].time)*rate)
    assert.equal(renderedDifference(rate,e,e.slice(0,1)),expected,'second axle audible at the physical sample offset')
  }
})

test('queued events from the next delivery never jump ahead of a delayed axle',()=>{
  const rate=48000,frame={cars:[],echo:0,road:{}}
  const e=[{kind:'splash',power:.6,pan:-.4,time:1,axle:0},
    {kind:'splash',power:.6,pan:.4,time:1.12,axle:1},
    {kind:'splash',power:.8,pan:0,time:1.14,axle:2}]
  const a=new Engines(rate),b=new Engines(rate)
  for(const m of [a,b]){m.set({...frame,events:e.slice(0,2)});m.render(new Float32Array(128),new Float32Array(128))}
  a.set({...frame,events:e.slice(2)})
  b.set(frame)
  const al=new Float32Array(rate/2),ar=al.slice(),bl=al.slice(),br=al.slice()
  a.render(al,ar);b.render(bl,br)
  assert.equal(al.findIndex((v,i)=>Math.abs(v-bl[i])+Math.abs(ar[i]-br[i])>1e-8),Math.round(.14*rate)-128)
})

test('player torque cut must not duck the neighbouring rival or the road',()=>{
  const r=new Race(),p=r.player,other=r.cars[1]
  Object.assign(p,{x:0,z:0,yaw:0,v:30,rpm:5200,throttle:1})
  Object.assign(other,{x:3,z:0,yaw:0,v:30,rpm:5100,throttle:1})
  const normal=engineFrame(p,r.cars),road=roadFrame(p)
  p.cut=.13
  const cut=engineFrame(p,r.cars)
  assert.deepEqual(cut.cars[1],normal.cars[1])
  assert.deepEqual(roadFrame(p),road)
  assert.ok(cut.cars[0].load<normal.cars[0].load)
})

for(const rate of [44100,48000])test('one missed torque-cut frame still gives a local audible shift in mono '+rate,()=>{
  const p=new Race().player,m=new Engines(rate),control=new Engines(rate)
  Object.assign(p,{rpm:4200,gear:2,throttle:1,cut:0})
  const initial=engineFrame(p,[p])
  for(const q of [m,control]){q.set(initial);q.render(new Float32Array(rate/2),new Float32Array(rate/2))}
  p.shifts++;p.gear++;m.set(engineFrame(p,[p]));control.set(initial)
  const size=Math.round(rate*.35),al=new Float32Array(size),ar=al.slice(),bl=al.slice(),br=al.slice()
  m.render(al,ar);control.render(bl,br)
  const rms=(l,r,from,to)=>Math.sqrt(l.slice(Math.round(from*rate),Math.round(to*rate)).reduce((acc,v,i)=>acc+((v+r[Math.round(from*rate)+i])*.5)**2,0)/(Math.round(to*rate)-Math.round(from*rate)))
  const cut=rms(al,ar,.075,.13),loaded=rms(bl,br,.075,.13)
  assert.ok(cut<loaded*.7,'local cut RMS ratio '+cut/loaded)
  const end=rms(al,ar,.27,.35)/rms(bl,br,.27,.35)
  assert.ok(end>.75&&end<1.25,'load recovers without permanent attenuation '+end)
})

test('joining an already shifted voice after a reset must not replay old gear clacks',()=>{
  const p=new Race().player,rate=48000
  Object.assign(p,{rpm:4200,gear:4,throttle:1,cut:0})
  const a=new Engines(rate),b=new Engines(rate),l=new Float32Array(2048),r=l.slice(),x=l.slice(),y=l.slice()
  p.shifts=12;a.set(engineFrame(p,[p]))
  p.shifts=0;b.set(engineFrame(p,[p]))
  a.render(l,r);b.render(x,y)
  assert.deepEqual(l,x);assert.deepEqual(r,y)
})

test('droplet tail can play and decay without a continuous road target',()=>{
  const rate=48000,m=new Engines(rate),l=new Float32Array(rate*2),r=l.slice()
  m.set({cars:[],echo:0,events:[{kind:'drops',time:1,power:.8,pan:0}]})
  m.render(l,r)
  assert.ok(l.slice(0,rate/2).some(x=>Math.abs(x)>1e-5))
  assert.ok(l.slice(-rate/8).every(x=>Math.abs(x)<1e-8))
})

test('crowded contact queue and 16-voice bank retain both human axles',()=>{
  const audio=new ContactAudio(),rate=48000
  audio.emit('splash',.4,0,1,0)
  audio.emit('splash',.4,0,1.12,1)
  for(let i=0;i<28;i++)audio.emit('metal',.1,0,1.16+i*.001)
  const events=audio.drain()
  assert.equal(events.length,24)
  assert.deepEqual(events.filter(e=>e.axle!==undefined).map(e=>e.axle),[0,1])
  const m=new Engines(rate)
  m.set({cars:[],echo:0,road:{},events})
  assert.equal(m.road.slots.length,16)
  assert.ok(m.road.slots.some(v=>v.life&&v.delay===0),'first human axle retained')
  assert.ok(m.road.slots.some(v=>v.life&&v.delay===Math.round(.12*rate)),'second human axle retained')
})

test('reset cancels pending splashes and permits an immediate new race clock',()=>{
  const rate=48000,m=new Engines(rate),frame={cars:[],echo:0,road:{}}
  m.set({...frame,events:[{kind:'splash',power:.6,pan:0,time:10,axle:0},
    {kind:'splash',power:.6,pan:0,time:10.2,axle:1}]})
  m.render(new Float32Array(128),new Float32Array(128))
  m.set({cars:[],echo:0,reset:true})
  const silent=new Float32Array(rate/2),right=silent.slice()
  m.render(silent,right);assert.ok(silent.every(v=>v===0))
  m.set({...frame,events:[{kind:'splash',power:.6,pan:0,time:.1,axle:0}]})
  m.render(silent,right);assert.ok(Math.abs(silent[0])+Math.abs(right[0])>1e-8)
})

test('missed shift remains distinct in a mono traffic mix with unchanged road',()=>{
  const rate=48000,race=new Race(),p=race.player,r=race.cars[1]
  Object.assign(p,{x:0,z:0,yaw:0,v:25,rpm:4200,gear:2,throttle:1,cut:0})
  Object.assign(r,{x:3,z:-2,yaw:0,v:25,rpm:4100,gear:2,throttle:.85,cut:0})
  const a=new Engines(rate),b=new Engines(rate)
  const frame={...engineFrame(p,[p,r]),road:roadFrame(p)}
  for(const m of [a,b]){m.set(frame);m.render(new Float32Array(rate/2),new Float32Array(rate/2))}
  p.shifts++;p.gear++
  const shifted={...engineFrame(p,[p,r]),road:roadFrame(p)}
  assert.deepEqual(frame.cars[1],shifted.cars[1]);assert.deepEqual(frame.road,shifted.road)
  a.set(shifted);b.set(frame)
  const al=new Float32Array(rate*.3),ar=al.slice(),bl=al.slice(),br=al.slice()
  a.render(al,ar);b.render(bl,br)
  function rms(l,r){let power=0;for(let i=rate*.075;i<rate*.13;i++)power+=((l[i]+r[i])*.5)**2;return Math.sqrt(power/(rate*.055))}
  const ratio=rms(al,ar)/rms(bl,br)
  console.log('traffic mono cut RMS ratio',ratio.toFixed(3))
  assert.ok(ratio<.85)
})

test('actual course reverse entry emits rear then front in Arcade and Realistic',()=>{
  for(const realistic of [false,true]){
    const r=new Race(realistic),p=r.player
    while(p.d<1055&&r.time<80)r.tick(undefined,true)
    assert.ok(p.d>=1055&&p.wetMask===0)
    // Set a controlled reverse initial state just outside the east bank of
    // the real ford. Subsequent masks come only from the actual Race solver.
    p.v=-14;p.sideSpeed=0;p.omega=0;p.yaw=p.loc.theta??p.yaw;p.ghost=5
    for(const c of r.cars.slice(1))c.ghost=10
    const a=new ContactAudio()
    for(let i=0;i<120*4;i++){
      r.tick({gas:0,brake:1,turn:0,nitro:false,drift:false});a.tick(r)
      if(p.d<1035)break
    }
    const e=a.drain().filter(e=>e.kind==='splash'&&e.axle<2)
    assert.deepEqual(e.map(x=>x.axle),[1,0])
    assert.ok(e[1].time>e[0].time)
    console.log(realistic?'Realistic':'Arcade','reverse axle event times',e.map(x=>[x.axle,x.time]))
  }
})
