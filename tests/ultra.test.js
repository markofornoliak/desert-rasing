import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync,statSync} from 'node:fs'
import {ultraRatio,resolutionController} from '../src/resolution.js'
import {boulder,erode} from '../src/ultra/geology.js'
import {raw} from '../src/mesh.js'

test('all scan channels are 2048 square, with a 2K Radiance panorama under budget',()=>{
  const root=new URL('../public/ultra/',import.meta.url)
  for(const name of ['earth','mud','sand','rock','face']){
    for(const channel of ['color','normal','surface']){
      const bytes=readFileSync(new URL(name+'-'+channel+'.jpg',root))
      assert.equal(bytes.readUInt16BE(0),0xffd8)
      const sof=bytes.indexOf(Buffer.from([0xff,0xc0]))
      assert.ok(sof>0)
      assert.equal(bytes.readUInt16BE(sof+5),2048)
      assert.equal(bytes.readUInt16BE(sof+7),2048)
    }
  }
  assert.match(readFileSync(new URL('sunset.hdr',root)).toString('ascii',0,64),/-Y 1024 \+X 2048/)
  const bytes=readdirSync(root).reduce((sum,f)=>sum+statSync(new URL(f,root)).size,0)
  assert.ok(bytes<60_000_000)
})

test('Ultra starts native up to UHD and scales down and back up with hysteresis',()=>{
  assert.equal(ultraRatio(1920,1080,2),2)
  assert.equal(ultraRatio(2160,3840,2),1)
  assert.equal(ultraRatio(7680,4320,1),.5)
  assert.equal(ultraRatio(844,390,3),3)
  const adjust=resolutionController()
  let scale=1
  const heavy={ms:32,p95:52,frames:27},light={ms:16.7,p95:18,frames:53}
  assert.equal(adjust(scale,heavy),1)
  assert.equal(adjust(scale,light),1)
  for(let i=0;i<20;i++)scale=adjust(scale,heavy)
  assert.equal(scale,.5)
  for(let i=0;i<5;i++)scale=adjust(scale,light)
  assert.equal(scale,.5)
  for(let i=0;i<60;i++)scale=adjust(scale,light)
  assert.equal(scale,1)
})

test('erosion shares edge vertices and leaves the base preset mesh untouched',()=>{
  const points=[0,0,0,1,0,0,1,1,0,0,1,0]
  const g=raw(points,[0,1,2,2,3,0],Array(8).fill(1))
  const result=erode(g)
  assert.equal(result.attributes.position.count,9)
  assert.equal(result.index.count,24)
  assert.deepEqual([...g.attributes.position.array],points)
  for(const geo of [result,boulder(3,false)]){
    for(const attr of Object.values(geo.attributes))assert.ok(attr.array.every(Number.isFinite))
  }
})
