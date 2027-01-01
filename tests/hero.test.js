import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {heroShell,adaptiveRows} from '../src/hero.js'
import {vehicle,precisionExterior} from '../src/cars.js'
import {Race,contacts,tireOffset} from '../src/race.js'

test('07 adaptive shell retains the input bounds and spends segments on curved regions',()=>{
 const rows=[[-2,.85,.67,.992],[-1.85,1.028,.60,1.121],[-1.50,1.136,.59,1.19],[.12,1.055,.54,1.143],[1.35,1.153,.59,1.236],[2.28,1.038,.638,1.164],[2.36,.98,.69,1.11]]
 const low=adaptiveRows(rows,0),high=adaptiveRows(rows,2)
 assert.ok(high.length>=low.length&&high.length>rows.length)
 for(const tier of [0,1,2]){
   const g=heroShell(rows,tier);g.computeBoundingBox()
   assert.equal(g.boundingBox.min.z,-2);assert.ok(Math.abs(g.boundingBox.max.z-2.36)<1e-6)
   for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite))
   const n=g.attributes.normal
   for(let i=0;i<n.count;i++)assert.ok(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)<2e-5)
   g.dispose()
 }
})
test('07 lower preset wheel and suspension remain coaxial, connected and rigid through both locks, travel and mirror',()=>{
 const race=new Race(),c=race.cars[0],m=vehicle(new T.Scene(),c,new T.Texture()),g=m.heroGear.group
 const hub=g.getObjectByName('07 road knuckles'),arms=g.getObjectByName('07 road links'),housing=g.getObjectByName('07 rigid damper housing')
 const mat=new T.Matrix4(),hm=new T.Matrix4(),tm=new T.Matrix4(),s=new T.Vector3(),p=new T.Vector3(),q=new T.Quaternion(),axis=new T.Vector3(1,0,0)
 const close=(a,b)=>assert.ok(a.distanceTo(b)<2e-6)
 const end=(part,i,y)=>{part.getMatrixAt(i,mat);return new T.Vector3(0,y,0).applyMatrix4(mat)}
 for(const level of [0,1,2])for(const steer of [-1,0,1])for(const wheel of [-.18,.11]){
   Object.assign(c,{steer,wheel:[wheel,-.18,.11,wheel],spin:.733,squat:1.6});m.update(c,0,0,level,true,110)
   for(let i=0;i<4;i++){
     const [side,z]=contacts[i]
     hub.getMatrixAt(i,hm);m.tires.getMatrixAt(i,tm)
     close(new T.Vector3().setFromMatrixPosition(hm),new T.Vector3(side*tireOffset,.585+c.wheel[i],z))
     close(new T.Vector3(1,0,0).transformDirection(tm),new T.Vector3(side,0,0).transformDirection(hm))
     for(let j=0;j<6;j++){const upper=j===2||j===3;close(end(arms,i*6+j,1),new T.Vector3(-.215,upper?.099:j===4?.035:j===5?0:-.085,j===4?side*.12:0).applyMatrix4(hm))}
     close(end(m.springs,i,.46),new T.Vector3(side*.744,.917,z).applyAxisAngle(axis,m.body.rotation.x))
     close(end(housing,i,0),end(m.springs,i,0))
     housing.getMatrixAt(i,mat);mat.decompose(p,q,s);close(s,new T.Vector3(1,1,1))
   }
   const before=hub.instanceMatrix.array.slice();c.spin+=2;m.update(c,0,0,level,true,110);assert.deepEqual(hub.instanceMatrix.array,before)
   m.root.userData.reflectDistant(true);assert.equal(g.visible,false);assert.equal(m.springs.visible,false)
   m.root.userData.reflectDistant(false);assert.equal(g.visible,true)
 }
})
test('07 projected-size hysteresis never changes the other five model LODs or creates gear on them',()=>{
 const race=new Race(),c=race.cars[0],m=vehicle(new T.Scene(),c,new T.Texture())
 m.update(c,0,0,1,true,125);assert.equal(m.mesh.geometry,m.heroLiteGeometry)
 m.update(c,0,0,1,true,185);const high=m.mesh.geometry;assert.notEqual(high,m.baseBody);assert.notEqual(high,m.heroLiteGeometry)
 m.update(c,0,0,1,true,165);assert.equal(m.mesh.geometry,high)
 m.update(c,0,0,1,true,149);assert.equal(m.mesh.geometry,m.baseBody)
 m.update(c,0,0,1,true,125);assert.equal(m.mesh.geometry,m.heroLiteGeometry)
 m.update(c,0,0,2,true,90);assert.equal(m.mesh.geometry,high)
 m.update(c,0,0,2,true,49);assert.equal(m.mesh.geometry,m.heroLiteGeometry)
 m.update(c,0,0,2,true,55);assert.equal(m.mesh.geometry,m.heroLiteGeometry)
 m.update(c,0,0,2,true,63);assert.equal(m.mesh.geometry,high)
 m.update(c,0,0,2,true,55);assert.equal(m.mesh.geometry,high)
 m.update(c,0,0,0,true,220);assert.equal(m.mesh.geometry,m.baseBody);assert.equal(m.highGeometry,null)
 for(const rival of race.cars.slice(1)){
   const v=vehicle(new T.Scene(),rival,new T.Texture());assert.equal(v.heroGear,null);assert.equal(v.heroLiteGeometry,null)
   v.update(rival,0,4,1,true,200);assert.equal(v.mesh.geometry,v.baseBody)
   v.update(rival,0,4,2,true,5);assert.notEqual(v.mesh.geometry,v.baseBody)
 }
})

test('07 compact mesh keeps the complete exterior and tire envelope while removing only close-up construction',()=>{
 const c=new Race().cars[0],m=vehicle(new T.Scene(),c,new T.Texture())
 m.baseBody.computeBoundingBox();m.heroLiteGeometry.computeBoundingBox()
 const a=m.baseBody.boundingBox,b=m.heroLiteGeometry.boundingBox
 for(const axis of ['x','y','z']){assert.ok(Math.abs(a.min[axis]-b.min[axis])<.006);assert.ok(Math.abs(a.max[axis]-b.max[axis])<.006)}
 assert.ok(m.heroLiteGeometry.index.count<m.baseBody.index.count)
 m.update(c,0,0,0,true,100);assert.equal(m.mesh.geometry,m.heroLiteGeometry);assert.equal(m.tires.geometry,m.baseTire)
 m.update(c,0,0,0,true,180);assert.equal(m.mesh.geometry,m.baseBody);assert.equal(m.tires.geometry,m.baseTire)
})

test('context loss releases retained rich 07 geometry before a lower preset can dispose stale handles',()=>{
 const c=new Race().cars[0],m=vehicle(new T.Scene(),c,new T.Texture())
 m.update(c,0,0,2,true,200);const rich=m.highGeometry
 assert.ok(rich);let disposals=0;rich.addEventListener('dispose',()=>disposals++)
 m.update(c,0,0,1,true,90);assert.equal(m.highGeometry,rich)
 m.releaseTransientBody();assert.equal(disposals,1);assert.equal(m.highGeometry,null)
 m.update(c,0,0,0,true,90);assert.equal(disposals,1)
 m.update(c,0,0,2,true,200);assert.notEqual(m.highGeometry,rich)
})
