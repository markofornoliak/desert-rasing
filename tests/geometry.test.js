import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {Batch,seesPond} from '../src/mesh.js'
import {vehicle} from '../src/cars.js'
import {Race,contacts,tireOffset} from '../src/race.js'
import {registerHooks} from 'node:module'
import {readFileSync} from 'node:fs'

test('indexed batches preserve every rendered corner and smooth normal',()=>{
  const parts=[new RoundedBoxGeometry(3,.8,1,1,.063),new T.CylinderGeometry(.41,.82,1,13),new T.DodecahedronGeometry(1,0)]
  const originals=parts.map(g=>g.index?g.toNonIndexed():g.clone())
  const b=new Batch()
  for(const g of parts)b.add(g,0xff8822)
  const packed=b.build(),expanded=packed.toNonIndexed()
  assert.ok(packed.attributes.position.count<expanded.attributes.position.count*.65)
  for(const key of ['position','normal']){
    assert.deepEqual([...expanded.attributes[key].array],originals.flatMap(o=>Array.from(o.attributes[key].array)))
  }
})

test('skip an off-screen mirror and retain the water at grazing views',()=>{
  const cam=new T.PerspectiveCamera(54,16/9,.12,985)
  const center=new T.Vector3(381,.12,-8)
  const clip=new T.Matrix4(),frustum=new T.Frustum()
  function check(x,y,z,lookX,lookZ){
    cam.position.set(x,y,z);cam.lookAt(lookX,0,lookZ);cam.updateMatrixWorld()
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
    return seesPond(frustum,center,44,26)
  }
  assert.equal(check(381,4,-42,381,-70),false)
  assert.equal(check(381,4,-42,381,-8),true)
  assert.equal(check(426,4,-42,426,-8),true)
  for(let i=0;i<420;i++){
    const a=i*.173
    const visible=check(381+Math.sin(a)*82,4,-8+Math.cos(a)*72,381+Math.sin(i)*141,-8+Math.cos(i)*128)
    if(visible)continue
    for(let n=0;n<64;n++){
      const u=n*Math.PI/32
      assert.equal(frustum.containsPoint(new T.Vector3(381+44*Math.cos(u),.12,-8+26*Math.sin(u))),false)
    }
  }
})

// Exercise the actual installed instance matrices, not a second copy of the
// drawing algorithm. No DOM/GPU is needed for these articulated fixtures.

test('all six Ultra running-gear assemblies retain attached joints and rigid housings at both steering locks and both travel limits',async()=>{
  const hook=registerHooks({load(url,context,next){
    if(url.endsWith('.glsl?raw'))return {format:'module',source:'export default '+JSON.stringify(readFileSync(new URL(url),'utf8')),shortCircuit:true}
    return next(url,context)
  }})
  let fittings
  try{({fittings}=await import('../src/ultra/cars.js'))}finally{hook.deregister()}
  const race=new Race(),scene=new T.Scene(),models=race.cars.map(c=>vehicle(scene,c,new T.Texture()))
  const base=models.map(m=>({body:m.mesh.geometry,tire:m.tires.geometry,spring:m.springs?.geometry}))
  const resources=new Set(),undo=[]
  const replace=(object,material)=>{const previous=object.material;object.material=material;undo.push(()=>{object.material=previous});resources.add(material)}
  fittings(models,{}, {},new Map(),replace,resources,undo)
  const mat=new T.Matrix4(),hubMat=new T.Matrix4(),tireMat=new T.Matrix4(),scale=new T.Vector3(),position=new T.Vector3(),rotation=new T.Quaternion(),pitchAxis=new T.Vector3(1,0,0)
  const close=(a,b,why)=>assert.ok(a.distanceTo(b)<2e-6,why+' '+a.toArray()+' vs '+b.toArray())
  const endpoint=(mesh,i,y)=>{mesh.getMatrixAt(i,mat);return new T.Vector3(0,y,0).applyMatrix4(mat)}
  for(const [id,m] of models.entries()){
    const c=race.cars[id],g=m.root.getObjectByName('Ultra running gear')
    const links=g.getObjectByName('Ultra control links'),hub=g.getObjectByName('Ultra steerable knuckles'),coil=g.getObjectByName('Ultra coilovers'),housing=g.getObjectByName('Ultra rigid damper housings')
    assert.equal(links.count,24);assert.equal(coil.count,4);assert.equal(housing.count,4)
    for(const part of [links,hub,coil,housing]){
      assert.ok(part.geometry.index.count>0)
      for(const attr of Object.values(part.geometry.attributes))assert.ok(attr.array.every(Number.isFinite))
    }
    // Carrier/calliper stay inside the .237 minimum barrel bore and behind
    // the spinning spoke plane; mirrored sides use a proper rotation.
    const hp=hub.geometry.attributes.position
    for(let i=0;i<hp.count;i++)if(hp.getX(i)>.08){
      assert.ok(hp.getX(i)<.190,'spoke clearance')
      assert.ok(Math.hypot(hp.getY(i),hp.getZ(i))<.237,'barrel clearance')
    }
    for(const steer of [-1,0,1])for(const wheel of [-.18,.11]){
      Object.assign(c,{steer,wheel:[wheel,-.18,.11,wheel],spin:.733,squat:1.6})
      const before=JSON.stringify(c.wheel)
      m.update(c,0,0,3)
      assert.equal(JSON.stringify(c.wheel),before)
      if(m.springs)assert.equal(m.springs.visible,false)
      for(let i=0;i<4;i++){
        const [side,z]=contacts[i],p=.011*c.squat
        hub.getMatrixAt(i,hubMat);m.tires.getMatrixAt(i,tireMat)
        close(new T.Vector3().setFromMatrixPosition(hubMat),new T.Vector3(side*tireOffset,.585+c.wheel[i],z),'hub center')
        close(new T.Vector3().setFromMatrixPosition(hubMat),new T.Vector3().setFromMatrixPosition(tireMat),'tire center')
        // The spindle axis is identical even though the tire spins.
        close(new T.Vector3(1,0,0).transformDirection(tireMat),new T.Vector3(side,0,0).transformDirection(hubMat),'spindle')
        for(let j=0;j<6;j++){
          const upper=j===2||j===3
          const want=new T.Vector3(-.215,upper?.099:j===4?.035:j===5?0:-.085,j===4?side*.12:0).applyMatrix4(hubMat)
          close(endpoint(links,i*6+j,1),want,'link joint')
        }
        const lower=endpoint(coil,i,0),upper=endpoint(coil,i,.46)
        close(upper,new T.Vector3(side*.744,id===3?1.32:.917,z).applyAxisAngle(pitchAxis,p),'upper damper')
        const expected=new T.Vector3(side*.39,.433,z).applyAxisAngle(pitchAxis,p).lerp(endpoint(links,i*6,1),.89)
        close(lower,expected,'lower damper')
        close(endpoint(housing,i,0),lower,'housing seat')
        housing.getMatrixAt(i,mat);mat.decompose(position,rotation,scale)
        close(scale,new T.Vector3(1,1,1),'rigid shock cylinder')
        assert.ok(upper.distanceTo(lower)>.184,'no bottomed rigid housing')
      }
      const previous=new Float32Array(hub.instanceMatrix.array)
      c.spin+=3;m.update(c,0,0,3)
      assert.deepEqual(hub.instanceMatrix.array,previous,'brakes and knuckles must not spin')
      m.root.userData.reflectDistant(true);assert.equal(g.visible,false)
      m.root.userData.reflectDistant(false);assert.equal(g.visible,true)
      if(m.springs)assert.equal(m.springs.visible,false,'mirror must not restore duplicate spring')
    }
    // Existing near/wheel hysteresis, then disposal/return to base.
    if(id!==0){
      m.update(c,0,16,3);assert.equal(m.tires.geometry,base[id].tire);assert.equal(g.visible,true)
      m.update(c,0,13,3);assert.equal(m.tires.geometry,base[id].tire)
      m.update(c,0,11,3);assert.notEqual(m.tires.geometry,base[id].tire)
      m.update(c,0,26,3);assert.equal(g.visible,false)
      m.update(c,0,22,3);assert.equal(g.visible,false)
      m.update(c,0,20,3);assert.equal(g.visible,true)
    }
  }
  while(undo.length)undo.pop()()
  for(const [id,m] of models.entries()){
    assert.equal(m.root.getObjectByName('Ultra running gear'),undefined)
    assert.equal(m.mesh.geometry,base[id].body);assert.equal(m.tires.geometry,base[id].tire)
    assert.equal(m.springs?.geometry,base[id].spring)
  }
  for(const r of resources)r.dispose()
})
