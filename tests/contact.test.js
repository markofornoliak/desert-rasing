import test from 'node:test'
import assert from 'node:assert/strict'
import {Race,dt,idle} from '../src/race.js'
import {obstacle,obstacles,elevation,project,steering} from '../src/course.js'
import {ContactAudio} from '../src/contacts.js'

const near=(actual,expected,tol=.001,label='')=>assert.ok(Math.abs(actual-expected)<=tol,`${label}: ${actual} vs ${expected} (±${tol})`)
const world=c=>[Math.sin(c.yaw)*c.v+Math.cos(c.yaw)*c.sideSpeed,-Math.cos(c.yaw)*c.v+Math.sin(c.yaw)*c.sideSpeed]
const energy=cars=>cars.reduce((s,c)=>{const [x,z]=world(c);return s+x*x+z*z},0)
function at(c,x,z,yaw,v,sideSpeed=0){
  const y=elevation(x,z),loc=project(x,z)
  Object.assign(c,{x,z,y,yaw,v,sideSpeed,loc,d:loc.d,gate:1,pitch:0,roll:0,ground:y,vy:0,omega:0})
}
function pack(realistic,states){
  const r=new Race(realistic)
  r.cars.forEach((c,i)=>{
    if(i<states.length)at(c,...states[i])
    else c.ghost=10
  })
  // Isolate propulsion and position integration from contact impulses.
  r.drive=()=>{}
  r.driver=()=>idle
  return r
}
function integrate(c){
  const [x,z]=world(c)
  c.x+=x*dt;c.z+=z*dt
  if(c.impact?.life>0)c.impact.life-=dt
}
function barrier(realistic,v,sideSpeed=0,glance=false){
  const r=new Race(realistic),free=new Race(realistic)
  for(const s of [r,free]){
    at(s.player,0,-30,0,v,sideSpeed)
    s.player.numContact=0 // no drive torque, braking, or traction demand
  }
  free.drive(free.player,idle)
  const f=free.player,p=r.player,radius=8.5
  const x=glance?f.x+radius+.9:f.x
  const z=glance?f.z:f.z-Math.sign(v)*(1.32+radius+.9)
  obstacle(x,z,radius,15)
  try{r.drive(p,idle)}finally{obstacles.pop()}
  return {r,free,contact:p.impact,p,f,wall:{x,z,radius}}
}

for(const realistic of [false,true]){
  const mode=realistic?'Realistic':'Arcade'
  test(mode+' direct 25 m/s and reverse contact cancel normal without camera kick',()=>{
    for(const speed of [25,-9]){
      const {p,f,contact}=barrier(realistic,speed)
      console.log(mode,'wall',speed,'free',f.v,'post',p.v)
      near(p.v,0,.001,'normal velocity')
      near(p.sideSpeed,f.sideSpeed)
      assert.equal(contact.kind,'stone')
      assert.ok(contact.power>0)
      assert.equal(p.hit,0,'no chassis-induced camera shake')
      assert.ok(p.dents.some(v=>v>0)&&Math.max(...[3,7,11,15].map(i=>p.dents[i]))<=.32)
    }
  })
  test(mode+' wall stays non-rebounding for one second at zero propulsion',()=>{
    const {r,p,wall}=barrier(realistic,25)
    obstacle(wall.x,wall.z,wall.radius,15)
    try{
      const audio=new ContactAudio();audio.tick(r);audio.drain()
      let events=0
      for(let i=0;i<120;i++){
        r.time+=dt;r.drive(p,idle);audio.tick(r)
        events+=(audio.drain()??[]).filter(e=>e.kind==='stone').length
        assert.ok(p.v>=-.12,'no backward bounce during resting contact')
      }
      assert.ok(Math.abs(p.v)<.12)
      assert.equal(events,0)
    }finally{obstacles.pop()}
  })
  test(mode+' glancing wall preserves tangential travel and removes only normal speed',()=>{
    const {p,f}=barrier(realistic,20,6,true)
    console.log(mode,'glance tangent',f.v,p.v,'closing',f.sideSpeed,p.sideSpeed)
    near(p.v,f.v,.001,'tangent')
    near(p.sideSpeed,0,.001,'normal')
    assert.ok(p.v>19)
  })
  test(mode+' equal-mass rear push conserves normal momentum, tangent and no rebound',()=>{
    const r=pack(realistic,[[0,-30,0,28,2],[0,-34.65,0,16,-3]])
    const [a,b]=r.cars,old=energy([a,b])
    r.tick(idle)
    console.log(mode,'rear',a.v,b.v,'tangent',a.sideSpeed,b.sideSpeed)
    near(a.v,22);near(b.v,22)
    near(a.sideSpeed,2);near(b.sideSpeed,-3)
    assert.ok(energy([a,b])<old)
    assert.ok(a.dents[11]>0&&b.dents[15]>0)
    const audio=new ContactAudio();audio.tick(r)
    assert.ok(audio.drain().some(e=>e.kind==='metal'))
    r.drive=integrate
    let events=0
    for(let i=0;i<120;i++){
      r.tick(idle);audio.tick(r);events+=(audio.drain()??[]).filter(e=>e.kind==='metal').length
    }
    near(a.v,22);near(b.v,22)
    assert.equal(events,0,'no secondary impact sound after one second')
  })
  test(mode+' separating overlap receives position correction but no kick or dent',()=>{
    const r=pack(realistic,[[0,-30,0,16,1],[0,-34.7,0,28,-1]])
    const [a,b]=r.cars
    for(let i=0;i<120;i++){
      a.z=-30;b.z=-34.7  // continuously force overlapping but separating states
      r.tick(idle)
      near(a.v,16);near(b.v,28)
      near(a.sideSpeed,1);near(b.sideSpeed,-1)
      assert.ok(a.z-b.z>=4.88)
      assert.equal(a.impact,null);assert.equal(b.impact,null)
    }
  })
  test(mode+' reverse rear-to-front motion transfers the same signed momentum',()=>{
    const r=pack(realistic,[[0,-30,0,-16],[0,-34.65,0,-28]])
    const [a,b]=r.cars
    r.tick(idle)
    near(a.v,-22);near(b.v,-22)
  })
  test(mode+' perpendicular car uses shared world axes, not mismatched local forward speeds',()=>{
    const r=pack(realistic,[[0,-30,0,28,3],[0,-33.5,Math.PI/2,7,-16]])
    const [a,b]=r.cars
    r.tick()
    console.log(mode,'perpendicular',world(a),world(b))
    const [ax,az]=world(a),[bx,bz]=world(b)
    near(ax,3);near(bx,7);near(az,-22);near(bz,-22)
  })
  test(mode+' three-car compression converges in one physics step without creating energy',()=>{
    const r=pack(realistic,[[0,-30,0,28],[0,-34.6,0,22],[0,-39.2,0,10]])
    const cars=r.cars.slice(0,3),e=energy(cars)
    r.tick()
    console.log(mode,'compression',cars.map(c=>c.v))
    near(cars.reduce((sum,c)=>sum+c.v,0),60)
    for(const c of cars)near(c.v,20,.001)
    assert.ok(energy(cars)<e)
    assert.ok(cars[0].z-cars[1].z>=4.879&&cars[1].z-cars[2].z>=4.879)
    r.drive=integrate
    for(let i=0;i<120;i++)r.tick()
    for(const c of cars)near(c.v,20,.001)
  })
  test(mode+' nitro retains its drive increment and transfers only closing momentum',()=>{
    const states=[[0,-30,0,28],[0,-34.65,0,16]]
    const r=pack(realistic,states),free=pack(realistic,states)
    const boost={...idle,gas:1,nitro:true}
    const controls=c=>c.id?idle:boost
    const drive=(race,c)=>Race.prototype.drive.call(race,c,controls(c))
    for(const c of free.cars.slice(0,2))drive(free,c)
    r.drive=c=>{if(c.id<2)drive(r,c)}
    r.tick(boost)
    const [a,b]=r.cars,expected=(free.cars[0].v+free.cars[1].v)*.5
    near(a.v,expected,.002);near(b.v,expected,.002)
    assert.equal(a.boost,true);assert.equal(a.nitro,free.cars[0].nitro)
  })
  test(mode+' cosmetic dent does not impose permanent performance loss',()=>{
    const {p}=barrier(realistic,25)
    const r=new Race(realistic),s=new Race(realistic)
    at(r.player,0,-30,0,18)
    at(s.player,0,-30,0,18)
    r.player.dents.set(p.dents)
    const gas={...idle,gas:1}
    for(let i=0;i<120;i++){
      r.drive(r.player,gas);s.drive(s.player,gas)
      near(r.player.v,s.player.v,1e-8)
      near(r.player.x,s.player.x,1e-8);near(r.player.z,s.player.z,1e-8)
    }
  })
}

// Guard the manual launch from the packed original grid. Enlarging the
// envelope for differently yawed rivals changes a real contact's timing
// and can cause a needless early slow-down before the player reaches them.
test('Arcade manual start retains the original contact footprint and launch',()=>{
  const r=new Race()
  let wait=4.35
  for(let i=0;i<261;i++){r.stage(1,wait-1/60,1/60);wait-=1/60}
  for(let n=0;n<234;n+=2){
    const controls={...idle,gas:1,turn:steering(r.player,0,false)}
    r.tick(controls);r.tick(controls)
  }
  near(r.player.v,19.326508302419125,.01,'manual launch m/s')
  assert.equal(r.player.impact,null)
})
