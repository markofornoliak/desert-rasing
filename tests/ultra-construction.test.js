import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {Race} from '../src/race.js'
import {precisionExterior} from '../src/cars.js'
import {tailpipes} from '../src/exhaust.js'
import {construction,formedExterior} from '../src/ultra/construction.js'
import {boulder,erode} from '../src/ultra/geology.js'
import {raw} from '../src/mesh.js'
import {elevation} from '../src/course.js'

function valid(g){
 assert.ok(g.index.count>0&&g.index.count%3===0)
 for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite))
 assert.ok(g.index.array.every(v=>v<g.attributes.position.count))
}
test('six Ultra-only formed assemblies merge into the existing finish/deformation batch and retain open exhausts',()=>{
 for(const c of new Race().cars){
  const prior=precisionExterior(c.id,c.t.paint,2),detail=construction(c.id,c.t.paint)
  valid(detail);prior.body.computeBoundingBox();const old=prior.body.boundingBox.clone(),tri=prior.body.index.count
  const g=formedExterior(c.id,c.t.paint,prior.body);valid(g);g.computeBoundingBox()
  assert.equal(g.index.count,tri+detail.index.count)
  for(const key of ['position','normal','color','finish'])assert.ok(g.attributes[key])
  const a=g.boundingBox
  for(const axis of ['x','y','z']){
   assert.ok(a.min[axis]>=old.min[axis]-.06,`model ${c.id} min ${axis}: ${a.min[axis]} vs ${old.min[axis]}`)
   assert.ok(a.max[axis]<=old.max[axis]+.06,`model ${c.id} max ${axis}: ${a.max[axis]} vs ${old.max[axis]}`)
  }
  const shell=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}))
  for(const tip of tailpipes(c.id)){
   const ray=new T.Raycaster(tip.clone().add(new T.Vector3(0,0,.2)),new T.Vector3(0,0,-1),0,.5)
   const hit=ray.intersectObject(shell)[0]
   assert.ok(hit&&hit.point.z<tip.z-.08,'obstructed exhaust '+c.id)
  }
  detail.dispose();g.dispose();prior.lenses.dispose();prior.glass?.dispose()
 }
})
test('large layered boulders use compact closed ring topology and no greater tessellation than the former spheres',()=>{
 for(const type of [2,3]){
  const g=boulder(type,false),old=new T.IcosahedronGeometry(1,type===2?4:5)
  valid(g);assert.ok(g.index.count<old.attributes.position.count)
  const edges=new Map()
  for(let i=0;i<g.index.count;i+=3)for(let k=0;k<3;k++){
   const a=g.index.array[i+k],b=g.index.array[i+(k+1)%3],id=Math.min(a,b)+'/'+Math.max(a,b)
   edges.set(id,(edges.get(id)||0)+1)
  }
  assert.ok([...edges.values()].every(n=>n===2),'not closed')
  g.dispose();old.dispose()
 }
})
test('erosion leaves the original foot ring at the local ground elevation intact',()=>{
 const x=70,z=60,y=elevation(x,z)
 const p=[x,y,z,x+1,elevation(x+1,z),z,x,y+12,z+1]
 const g=raw(p,[0,1,2],[1,0,1,0,1,0]),h=erode(g)
 for(let i=0;i<6;i++)assert.equal(h.attributes.position.array[i],g.attributes.position.array[i])
 valid(h)
})

test('static prop culling patches preserve every indexed triangle and its vertex data',async()=>{
 const {patchGeometry}=await import('../src/ultra/props.js')
 const g=raw([0,0,0,1,1,0,1,0,1,65,0,0,66,0,0,66,1,0],[0,1,2,3,4,5])
 g.setAttribute('finish',new T.Float32BufferAttribute(Array.from({length:18},(_,i)=>i/18),3))
 const flatten=(geo,name)=>Array.from(geo.index.array,i=>Array.from(geo.attributes[name].array.slice(i*3,i*3+3)))
 const patches=patchGeometry(g)
 assert.equal(patches.length,2)
 for(const key of ['position','normal','finish'])assert.deepEqual(patches.flatMap(p=>flatten(p,key)),flatten(g,key))
 patches.forEach(p=>p.dispose());g.dispose()
})
