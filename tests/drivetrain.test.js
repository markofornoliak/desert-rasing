import test from 'node:test'
import assert from 'node:assert/strict'
import {Race,dt,idle} from '../src/race.js'
import {drivetrain} from '../src/drivetrain.js'

test('free revs on the grid and in the air, no drive torque at a shift, blip on downshift',()=>{
  const race=new Race(),p=race.player
  race.stage(1,2,1)
  assert.ok(p.rpm>5800&&p.v===0&&race.time===0)
  p.numContact=0
  for(let i=0;i<60;i++)drivetrain(p,1,dt)
  assert.ok(p.rpm>7200&&p.gear===1)
  p.numContact=4;p.v=14.1
  let cut=0
  for(let i=0;i<120;i++)if(drivetrain(p,1,dt)===0)cut+=dt
  assert.ok(cut>=.1&&cut<=.2)
  p.v=12
  for(let i=0;i<120;i++)drivetrain(p,0,dt)
  assert.equal(p.gear,2)
  p.v=9.9
  for(let i=0;i<10;i++)drivetrain(p,0,dt)
  assert.ok(p.gear===1&&p.rpm>4800&&p.blip>.9)
})

test('coasting with the clutch engaged adds compression drag in both modes',()=>{
  for(const realistic of [false,true]){
    const r=new Race(realistic),a=r.player,b=new Race(realistic).player
    Object.assign(a,{v:20,rpm:5680,gear:2})
    Object.assign(b,{v:20,rpm:5680,gear:2,cut:.15})
    r.drive(a,idle);r.drive(b,idle)
    assert.ok((b.v-a.v)/dt>1)
  }
})

test('no reversal within half a second across three laps and both handling modes',()=>{
  const times=[]
  for(const realistic of [false,true]){
    const race=new Race(realistic)
    const changes=race.cars.map(()=>({gear:1,time:0,direction:0}))
    let shortest=Infinity
    while(race.time<300&&race.cars.some(c=>!c.finish)){
      race.tick(idle,true)
      for(const car of race.cars){
        const prev=changes[car.id],direction=Math.sign(car.gear-prev.gear)
        if(!direction)continue
        if(direction===-prev.direction)shortest=Math.min(shortest,race.time-prev.time)
        changes[car.id]={gear:car.gear,time:race.time,direction}
      }
    }
    assert.ok(race.cars.every(c=>c.laps.length===3&&c.shifts>0))
    assert.ok(Number.isFinite(shortest)&&shortest>=.5)
    times.push(race.player.finish)
    console.log(realistic?'Realistic':'Arcade',race.player.finish.toFixed(3),'s, shortest reversal',shortest.toFixed(3),'s')
  }
  assert.ok(times[1]<times[0]*1.25,'Realistic AI pace')
})
