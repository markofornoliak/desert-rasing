import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {Batch} from '../src/mesh.js'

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
