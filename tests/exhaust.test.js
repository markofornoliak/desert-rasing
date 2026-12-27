import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {readFileSync} from 'node:fs'
import {exhaust,tailpipes} from '../src/exhaust.js'
import {Race} from '../src/race.js'

test('all 16 jets follow the chassis, flicker independently and smoke once on burnout',()=>{
  const {cars}=new Race(),scene=new T.Scene(),smoke=[]
  const models=cars.map(c=>{
    const root=new T.Group(),body=new T.Group()
    root.add(body)
    root.position.set(c.x,c.y,c.z)
    root.rotation.set(.16,-c.yaw,.1,'YXZ')
    body.rotation.x=.011
    return {root,body,pipes:tailpipes(c.id)}
  })
  const global={jetLights:{value:Array.from({length:16},()=>new T.Vector4())},jetCount:{value:0}}
  const shader=readFileSync(new URL('../src/exhaust.frag',import.meta.url),'utf8')
  const view=new T.OrthographicCamera(-50,50,50,-50,-50,50)
  const frustum=new T.Frustum().setFromProjectionMatrix(view.projectionMatrix)
  const jets=exhaust(scene,{global,frustum},models,(...p)=>smoke.push(p),shader)
  const [mesh]=scene.children
  jets.update(cars,0,false)
  assert.equal(mesh.count,0)
  for(const c of cars)c.flame=1
  jets.update(cars,0,false)
  assert.equal(mesh.count,16)
  const m=new T.Matrix4(),origin=new T.Vector3()
  let n=0
  for(const {pipes,body} of models)for(const tip of pipes){
    mesh.getMatrixAt(n++,m)
    origin.setFromMatrixPosition(m)
    assert.ok(origin.distanceTo(tip.clone().applyMatrix4(body.matrixWorld))<.00001)
  }
  const burn=mesh.geometry.getAttribute('burn'),cycles=Array(n).fill(0)
  const previous=cycles.map((_,i)=>burn.getX(i))
  assert.equal(new Set(previous).size,n)
  for(let tick=1;tick<=240;tick++){
    jets.update(cars,tick/240,false)
    for(let i=0;i<n;i++){
      const length=burn.getX(i)
      assert.ok(length>=.15&&length<=.35)
      if(length>.25&&previous[i]<=.25)cycles[i]++
      previous[i]=length
    }
  }
  assert.ok(cycles.every(c=>c>=20&&c<=30))
  for(const c of cars)c.flame=0
  jets.update(cars,1.1,false)
  jets.update(cars,1.2,false)
  assert.equal(smoke.length,n)
  assert.equal(global.jetCount.value,0)
  assert.equal(mesh.visible,false)
})
