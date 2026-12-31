import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {vehicle,precisionExterior,ultraWheel} from '../src/cars.js'
import {Race,contacts,tireOffset} from '../src/race.js'
import {tailpipes} from '../src/exhaust.js'

const box=g=>{g.computeBoundingBox();return g.boundingBox}
function valid(g){
  assert.ok(g.index&&g.index.count>0)
  for(const attr of Object.values(g.attributes))assert.ok(attr.array.every(Number.isFinite))
  assert.ok(g.index.array.every(v=>v<g.attributes.position.count))
  const n=g.attributes.normal
  for(let i=0;i<n.count;i++){
    const length=Math.hypot(n.getX(i),n.getY(i),n.getZ(i))
    assert.ok(length<1.002&&length>=0)
  }
}

test('precision body tiers keep chassis envelope and exact pipe openings for every model',()=>{
  const race=new Race(),scene=new T.Scene()
  for(const c of race.cars){
    const m=vehicle(scene,c,new T.Texture()),base=m.mesh.geometry
    const high=precisionExterior(c.id,c.t.paint,1),ultra=precisionExterior(c.id,c.t.paint,2)
    assert.ok(high.body.index.count>base.index.count)
    assert.ok(ultra.body.index.count>high.body.index.count)
    assert.ok(ultra.lenses)
    for(const g of [high.body,ultra.body,ultra.lenses,ultra.glass].filter(Boolean))valid(g)
    const b=box(base)
    for(const g of [high.body,ultra.body]){
      const a=box(g)
      // Surface hardware can protrude a few mm; no change in vehicle scale
      // or collision/suspension envelope.
      assert.ok(a.min.x>=b.min.x-.04&&a.max.x<=b.max.x+.04)
      assert.ok(a.min.y>=b.min.y-.04&&a.max.y<=b.max.y+.04)
      assert.ok(a.min.z>=b.min.z-.04&&a.max.z<=b.max.z+.04)
      const shell=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}))
      for(const tip of tailpipes(c.id)){
        const ray=new T.Raycaster(tip.clone().add(new T.Vector3(0,0,.2)),new T.Vector3(0,0,-1),0,.5)
        const hits=ray.intersectObject(shell)
        assert.ok(hits.length&&hits[0].point.z<tip.z-.08,'obstructed exhaust '+c.id)
      }
    }
    high.body.dispose();ultra.body.dispose();ultra.lenses.dispose();ultra.glass?.dispose()
  }
})

test('Ultra wheel profile stays inside the previous tire/rim envelope, including shoulder lugs',()=>{
  const cars=new Race().cars,scene=new T.Scene()
  for(const c of [cars[0],cars[1]]){
    const model=vehicle(scene,c,new T.Texture()),base=model.tires.geometry
    const detailed=ultraWheel(!c.id)
    valid(detailed);assert.ok(detailed.index.count>base.index.count)
    const a=box(detailed),b=box(base)
    for(const axis of ['x','y','z']){
      assert.ok(Math.abs(a.min[axis]-b.min[axis])<.009)
      assert.ok(Math.abs(a.max[axis]-b.max[axis])<.009)
    }
    detailed.dispose()
  }
})

test('High exterior is created lazily, remains stable near threshold and is released on Low',()=>{
  const c=new Race().cars[1],m=vehicle(new T.Scene(),c,new T.Texture()),base=m.mesh.geometry
  m.update(c,0,0,0);assert.equal(m.mesh.geometry,base)
  m.update(c,.01,0,1);assert.equal(m.mesh.geometry,base)
  m.update(c,.02,15,2);const high=m.mesh.geometry
  assert.notEqual(high,base)
  m.update(c,.03,17,2);assert.equal(m.mesh.geometry,high)
  m.update(c,.04,20,2);assert.equal(m.mesh.geometry,base)
  m.update(c,.05,17,2);assert.equal(m.mesh.geometry,base)
  m.update(c,.06,15,2);assert.equal(m.mesh.geometry,high)
  let disposed=0;high.addEventListener('dispose',()=>disposed++)
  m.update(c,.07,15,0);assert.equal(m.mesh.geometry,base);assert.equal(disposed,1)
  m.update(c,.08,15,2);assert.notEqual(m.mesh.geometry,high)
  const matrix=new T.Matrix4(),v=new T.Vector3()
  c.wheel=[-.18,.11,-.04,.02];c.steer=.84;c.spin=1.27
  m.update(c,.09,0,2)
  for(let i=0;i<4;i++){
    m.tires.getMatrixAt(i,matrix);v.setFromMatrixPosition(matrix)
    const [x,z]=contacts[i]
    assert.ok(v.distanceTo(new T.Vector3(x*tireOffset,.585+c.wheel[i],z))<1e-6)
  }
})
