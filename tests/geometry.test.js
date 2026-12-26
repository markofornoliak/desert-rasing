import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {Batch,seesPond} from '../src/mesh.js'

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
