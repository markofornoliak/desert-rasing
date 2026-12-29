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
