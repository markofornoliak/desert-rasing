// Accelerated restart test. Sample the same scenes after each reset, forcing
// collection between cycles to separate retained heap from transient objects.
import {chromium} from 'playwright'

// Optional local-only V8 heap census. Summarize objects by type. The snapshot
// itself can contain page text, so never write or transmit its raw content.
async function census(cdp){
  const blocks=[]
  const collect=msg=>blocks.push(msg.chunk)
  cdp.on('HeapProfiler.addHeapSnapshotChunk',collect)
  try{await cdp.send('HeapProfiler.takeHeapSnapshot',{reportProgress:false})}
  finally{cdp.off('HeapProfiler.addHeapSnapshotChunk',collect)}
  const {snapshot:{meta},nodes,strings}=JSON.parse(blocks.join(''))
  const ix=k=>meta.node_fields.indexOf(k)
  const type=ix('type'),name=ix('name'),size=ix('self_size')
  const classes=new Map()
  for(let i=0;i<nodes.length;i+=meta.node_fields.length){
    const t=meta.node_types[type][nodes[i+type]]
    const key=t==='object'||t==='native'?t+' '+strings[nodes[i+name]]:t
    if(!classes.has(key))classes.set(key,[0,0])
    const bin=classes.get(key)
    bin[0]++
    bin[1]+=nodes[i+size]
  }
  return Object.fromEntries([...classes.entries()].filter(([,v])=>v[0]>=3||v[1]>=1024))
}
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM || undefined,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage','--enable-precise-memory-info']})
try{
  const page=await browser.newPage({viewport:{width:480,height:270},hasTouch:true})
  const errors=[],samples=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.goto((process.env.URL||'http://127.0.0.1:4173/')+'?qa')
  await page.waitForSelector('#start:enabled',{timeout:60000})
  const cdp=await page.context().newCDPSession(page)
  const cycles=Number(process.env.N||6)
  const snapshots=new Set((process.env.CENSUS||'').split(',').map(Number))
  for(let i=0;i<cycles;i++){
    const finish=await page.evaluate(()=>{
      const draw=()=>{
        window.qa.frame(0)
        const gl=document.querySelector('#view').getContext('webgl2')
        gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))
      }
      document.querySelector('#start').click()
      for(const dt of [4.5,3,3.8,7.1,19,110,53]){
        window.qa.step(dt,true)
        draw()
      }
      const result=window.qa.state
      if(result.mode==='results'){
        document.querySelector('[data-action="home"]').click()
        draw()
      }
      return result
    })
    assert.equal(finish.laps.length,3)
    await cdp.send('HeapProfiler.collectGarbage')
    const {usedSize,backingStorageSize}=await cdp.send('Runtime.getHeapUsage')
    const mem=await page.evaluate(()=>window.qa.info.mem)
    const dom=await cdp.send('Memory.getDOMCounters')
    const heap=snapshots.has(i+1)?await census(cdp):undefined
    console.log(JSON.stringify({cycle:i+1,usedSize,backingStorageSize,mem,dom,laps:finish.laps,heap}))
    samples.push(mem)
  }
  for(const sample of samples.slice(2))assert.deepEqual(sample,samples[1])
  assert.deepEqual(errors,[])
  console.log('PASS')
}finally{await browser.close()}
