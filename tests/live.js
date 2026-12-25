// Smoke test with the real animation loop and auto quality. No manual frame hooks.
import {chromium,webkit} from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const wk=!!process.env.WEBKIT
const b=wk?await webkit.launch():await chromium.launch({executablePath:process.env.CHROMIUM || undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage']})
const issues=[]
try{
  const page=await b.newPage({viewport:{width:720,height:360},hasTouch:true,isMobile:true})
  const where=process.env.URL||'http://127.0.0.1:4173/'
  page.on('pageerror',e=>issues.push(e.message))
  page.on('response',r=>{if(r.status()>=400)issues.push([r.status(),r.url()])})
  page.on('console',m=>{if(m.type()==='error')issues.push(m.text())})
  // Optional CI transport for containers where Node alone trusts the managed HTTPS proxy.
  if(process.env.NODE_FETCH){
    const base=new URL(where)
    await page.route('**/*',async r=>{
      const url=new URL(r.request().url())
      if(url.origin!==base.origin||!url.pathname.startsWith(base.pathname))return r.abort()
      try{
        const res=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(30000)})
        await r.fulfill({body:Buffer.from(await res.arrayBuffer()),status:res.status,contentType:res.headers.get('content-type')})
      }catch(e){issues.push(e.message);await r.abort()}
    })
  }
  await page.goto(where,{timeout:90000})
  await page.waitForSelector('#start:enabled',{timeout:60000})
  console.log('READY',b.version(),where)
  assert.ok(await page.evaluate(()=>!window.qa))
  await page.locator('#start').tap({timeout:30000})
  await page.keyboard.down('w')
  await page.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>25,null,{timeout:120000})
  fs.mkdirSync('qa-output',{recursive:true})
  await page.screenshot({path:'qa-output/'+(wk?'wk':'ch')+'-live.jpg',quality:94})
  await page.keyboard.up('w')
  await page.locator('#pause').tap({timeout:30000})
  await page.waitForSelector('#heading')
  const result=await page.evaluate(()=>['#heading','#timer','#speed'].map(s=>document.querySelector(s).textContent))
  console.log('PAUSE',result)
  assert.equal(result[0],'Race paused')
  await page.locator('[data-action="resume"]').tap({timeout:30000})
  await page.waitForFunction(t=>document.querySelector('#timer').textContent!==t,result[1],{timeout:30000})
  console.log('Errors',issues)
  assert.deepEqual(issues,[])
  console.log('PASS')
}finally{await b.close()}
