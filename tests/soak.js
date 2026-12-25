// Accelerated restart test. Sample the same scenes after each reset, forcing
// collection between cycles to separate retained heap from transient objects.
import {chromium} from 'playwright'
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
  for(let i=0;i<Number(process.env.N||6);i++){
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
    console.log(JSON.stringify({cycle:i+1,usedSize,backingStorageSize,mem,laps:finish.laps}))
    samples.push(mem)
  }
  for(const sample of samples.slice(2))assert.deepEqual(sample,samples[1])
  assert.deepEqual(errors,[])
  console.log('PASS')
}finally{await browser.close()}
