import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene} from 'three'
import {Race,dt,sampleTires} from '../src/race.js'
import {forWetWheels,fly,spray} from '../src/spray.js'

test('all 24 immersed tires are independent sources, including along a bank',()=>{
  const {cars}=new Race()
  for(const c of cars)Object.assign(c,{x:370+4*c.id,y:-.58,z:-8,yaw:0,v:20})
  const collect=()=>{
    cars.forEach(sampleTires)
    const seen=new Set()
    forWetWheels(cars,(index,x,z,depth)=>{
      assert.ok(depth>0&&depth<=.21)
      seen.add(index)
    })
    return seen
  }
  assert.equal(collect().size,24)
  cars[0].numContact=0
  cars[1].v=0
  cars[2].z=18
  const wet=collect()
  assert.equal(wet.size,14)
  assert.ok(wet.has(8)&&wet.has(9)&&!wet.has(10)&&!wet.has(11))
})

test('spray flux scales quadratically with speed, gravity and air slow droplets',()=>{
  function count(speed){
    const scene=new Scene(),water=spray(scene,{})
    for(let i=0;i<120;i++)water.emit(0,381,-8,.21,speed,speed,0,1,1)
    water.draw(true)
    return scene.children[0].geometry.instanceCount
  }
  assert.ok(Math.abs(count(24)/count(12)-4)<.1)
  const p={x:0,y:0,z:0,vx:4,vy:1,vz:3,drag:0,age:0}
  fly(p)
  assert.ok(Math.abs((1-p.vy)/dt-9.81)<1e-10)
  p.drag=1
  fly(p)
  assert.ok(p.vx<4&&p.vz<3&&p.vy<1-2*9.81*dt)
})

test('expired spray leaves the instance buffer even before hitting the surface',()=>{
  const scene=new Scene(),water=spray(scene,{}),mesh=scene.children[0]
  for(let n=0;n<90;n++)water.emit(0,381,-8,.21,38,38,0,1,1)
  for(let i=0;i<1/dt;i++){
    water.tick(1)
    water.draw(true)
    const {attributes,instanceCount}=mesh.geometry
    for(let j=0;j<instanceCount;j++)assert.ok(attributes.motion.getW(j)>0)
  }
  assert.equal(mesh.geometry.instanceCount,0)
  assert.equal(mesh.visible,false)
})
