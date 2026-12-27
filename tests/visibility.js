// Compare identical replay times at fixed quality in two local builds.
// Samples include a one-pixel fence. The full-buffer comparison runs separately.
import {chromium,webkit} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const engine=process.env.WEBKIT?'webkit':'chromium'
const browser=engine==='webkit'?await webkit.launch():await chromium.launch({
  executablePath:process.env.CHROMIUM || undefined,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage','--enable-precise-memory-info']})
const tests={prior:process.env.PRIOR||'http://127.0.0.1:4174/',current:process.env.URL||'http://127.0.0.1:4173/'}
const pages={},runs=[],issues=[]
const out='qa-output/visibility-'+engine
mkdirSync(out,{recursive:true})
const scenes=process.env.EXIT?[35.7,36.1,36.5,36.9,37.2,37.5]:process.env.SHORT?[3,13.9,32.8,36.1]:[0,3,6.6,10.1,13.9,21,29,31.2,32.8,33.6,34.8,36.1,37.2,42.8,50,58]
try{
  for(const [name,url] of Object.entries(tests)){
    const page=pages[name]=await browser.newPage({viewport:{width:640,height:360},hasTouch:true})
    page.on('pageerror',err=>issues.push(err.message))
    page.on('console',m=>{if(m.type()==='error')issues.push(m.text())})
    await page.goto(url+'?qa')
    await page.waitForSelector('#start:enabled',{timeout:60000})
    await page.evaluate(async level=>{
      document.querySelector('#start').click()
      await window.qa.quality(level)
      window.qa.setGrid()
    },Number(process.env.LEVEL||1))
  }
  let prev=0
  for(const [i,t] of scenes.entries()){
    const pair={t},buffers={}
    for(const name of (i%2===0?['prior','current']:['current','prior'])){
      const page=pages[name]
      await page.bringToFront()
      pair[name]=await page.evaluate(async({delta,n})=>{
        const q=window.qa,gl=document.querySelector('#view').getContext('webgl2')
        if(q.state.frozen)document.querySelector('[data-action="resume"]').click()
        q.step(delta,true)
        const px=new Uint8Array(4),times=[],calls=[],tris=[]
        for(let i=-2;i<n;i++){
          await new Promise(r=>requestAnimationFrame(r))
          if(i===0)q.reset()
          const t=performance.now()
          q.frame(0)
          gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px)
          if(i<0)continue
          times.push(+(performance.now()-t).toFixed(2))
          calls.push(q.info.draw.calls);tris.push(q.info.draw.triangles)
        }
        return {times,calls,tris,info:q.info,state:q.state}
      },{delta:t-prev,n:Number(process.env.N||8)})
      assert.ok(pair[name].state.mode==='race'&&!pair[name].state.frozen)
      const frame=await page.evaluate(()=>{
        const gl=document.querySelector('#view').getContext('webgl2')
        window.qa.frame(0)
        const rgba=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4)
        gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,rgba)
        const blocks=[]
        for(let j=0;j<rgba.length;j+=12288)blocks.push(btoa(String.fromCharCode(...rgba.subarray(j,j+12288))))
        return blocks.join('')
      })
      buffers[name]=Buffer.from(frame,'base64')
      if([3,32.8,36.1].includes(t))await page.screenshot({path:out+'/'+name+'-'+t+'.jpg',quality:94,animations:'disabled'})
    }
    prev=t
    assert.deepEqual(pair.current.state,pair.prior.state)
    const a=buffers.prior,b=buffers.current
    assert.ok(a.length===640*360*4&&b.length===a.length)
    let diff=0,max=0
    for(let i=0;i<a.length;i+=4){
      const offset=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))
      if(offset!==0)diff++
      max=Math.max(max,offset)
    }
    pair.changedPixels=diff;pair.maxChange=max
    console.log(t,pair.prior.calls[0],pair.current.calls[0],pair.prior.tris[0],pair.current.tris[0],diff,max)
    runs.push(pair)
    writeFileSync(out+'/comparison.json',JSON.stringify(runs,null,2))
  }
  assert.deepEqual(issues,[])
  console.log('PASS')
}finally{await browser.close()}
