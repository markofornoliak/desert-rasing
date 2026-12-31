import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {vehicle,updateWheelCoat} from '../src/cars.js'
import {Race,contacts,tireOffset,sampleTires,dt} from '../src/race.js'
import {elevation} from '../src/course.js'
import {tailpipes} from '../src/exhaust.js'

test('only immersed tires wet and accumulate clay; the gloss dries before the clay',()=>{
  for(const mask of [1,2,4,8,5,10]){
    const wet=new T.Vector4(0,0,0,0),mud=new T.Vector4(0,0,0,0)
    const c={wetMask:mask,immersion:[.15,.15,.15,.15],v:22}
    for(let i=0;i<120;i++)updateWheelCoat(wet,mud,c,1/120)
    for(let j=0;j<4;j++){
      assert.equal(wet.getComponent(j),mask&(1<<j)?1:0)
      assert.equal(mud.getComponent(j),mask&(1<<j)?1:0)
    }
    // Outside the basin wetMask is cleared even if immersion data is stale.
    c.wetMask=0
    for(let i=0;i<720;i++)updateWheelCoat(wet,mud,c,1/120)
    for(let j=0;j<4;j++){
      assert.equal(wet.getComponent(j),0)
      assert.ok(mask&(1<<j)?mud.getComponent(j)>.59:mud.getComponent(j)===0)
    }
    for(let i=0;i<1200;i++)updateWheelCoat(wet,mud,c,1/120)
    assert.deepEqual(mud.toArray(),[0,0,0,0])
  }
})

test('course bank supplies real left-only and right-only immersion to every exterior',()=>{
  for(const realistic of [false,true])for(const c of new Race(realistic).cars){
    for(const [yaw,mask] of [[Math.PI/2,5],[-Math.PI/2,10]]){
      const wet=new T.Vector4(0,0,0,0),mud=new T.Vector4(0,0,0,0)
      Object.assign(c,{x:381,z:17,y:elevation(381,17),yaw,v:15})
      sampleTires(c)
      assert.equal(c.wetMask,mask)
      for(let j=0;j<240;j++)updateWheelCoat(wet,mud,c,dt)
      for(let i=0;i<4;i++){
        assert.equal(wet.getComponent(i)>0,!!(mask&(1<<i)))
        assert.equal(mud.getComponent(i)>0,!!(mask&(1<<i)))
      }
      Object.assign(c,{x:300,z:17});sampleTires(c)
      assert.equal(c.wetMask,0)
      assert.ok(c.immersion.some(d=>d>0))
      updateWheelCoat(wet,mud,c,dt)
      assert.ok(wet.getComponent(mask===5?0:1)<1)
    }
  }
})

test('exterior wheels follow existing contact offsets and travel, pipes are unchanged and LODs are finite',()=>{
  const scene=new T.Scene(),race=new Race(),map=new T.Texture(),matrix=new T.Matrix4(),hub=new T.Vector3()
  for(const c of race.cars){
    const m=vehicle(scene,c,map)
    c.wheel=[-.18,.11,-.04,.02];c.steer=.84;c.spin=1.27;c.squat=.6
    m.update(c,0,0,2)
    assert.deepEqual(m.pipes.map(p=>p.toArray()),tailpipes(c.id).map(p=>p.toArray()))
    // A view directly down every bore must reach the recessed cap, not a
    // solid bumper at the shared emission origin. Work in body-local axes.
    const shell=new T.Mesh(m.mesh.geometry,new T.MeshBasicMaterial({side:T.DoubleSide}))
    for(const tip of m.pipes){
      const ray=new T.Raycaster(tip.clone().add(new T.Vector3(0,0,.2)),new T.Vector3(0,0,-1),0,.5)
      const hits=ray.intersectObject(shell)
      assert.ok(hits.length&&hits[0].point.z<tip.z-.08,'obstructed exhaust on car '+c.id)
    }

    for(let i=0;i<4;i++){
      m.tires.getMatrixAt(i,matrix);hub.setFromMatrixPosition(matrix)
      const [x,z]=contacts[i]
      assert.ok(hub.distanceTo(new T.Vector3(x*tireOffset,.585+c.wheel[i],z))<1e-6)
      const expected=new T.Matrix4().makeRotationFromEuler(new T.Euler(c.spin,i<2?-c.steer*.421:0,0,'YXZ'))
      const actual=matrix.clone().setPosition(0,0,0)
      assert.ok(actual.elements.every((v,j)=>Math.abs(v-expected.elements[j])<1e-6))
    }
    const spring=m.root.children.find(n=>n.isInstancedMesh&&n!==m.tires)
    if(c.id===0||c.id===3){
      assert.ok(spring)
      for(let i=0;i<4;i++){
        spring.getMatrixAt(i,matrix)
        const top=new T.Vector3(0,.46,0).applyMatrix4(matrix)
        const [x,z]=contacts[i],anchor=new T.Vector3(x*.744,c.id===3?1.32:.917,z)
          .applyAxisAngle(new T.Vector3(1,0,0),m.body.rotation.x)
        assert.ok(top.distanceTo(anchor)<1e-6)
      }
    }
    for(const level of [0,1,2,3]){
      m.update(c,1,60,level)
      assert.equal(m.body.visible,c.id===0)
      if(spring)assert.equal(spring.visible,c.id===0)
      m.root.userData.reflectDistant(true)
      assert.equal(m.body.visible,false)
      assert.equal(m.tires.visible,false)
      if(spring)assert.equal(spring.visible,false)
      m.root.userData.reflectDistant(false)
      m.update(c,1,0,level)
      assert.equal(m.body.visible,true)
    }
    c.wetMask=1;c.immersion[0]=.15;m.update(c,1.25,0,2)
    assert.ok(m.mesh.material.userData.data.wetLocal.value.x>0)
    m.update(new Race().cars[c.id],1.3,0,2)
    assert.deepEqual(m.mesh.material.userData.data.wetLocal.value.toArray(),[0,0,0,0])
    m.root.traverse(o=>{
      if(!o.geometry)return
      assert.ok(o.geometry.attributes.position.array.every(Number.isFinite))
      if(o.geometry.index)assert.ok(o.geometry.index.array.every(v=>v<o.geometry.attributes.position.count))
    })
  }
})
