import {chromium,webkit} from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
const wk=!!process.env.WEBKIT
const b=wk?await webkit.launch():await chromium.launch({executablePath:process.env.CHROMIUM || undefined,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage']})
const issues=[]
try{
  const page=await b.newPage({viewport:{width:720,height:360},hasTouch:true})
  const where=process.env.URL||'http://127.0.0.1:4173/'
  page.on('pageerror',e=>{issues.push(e.message);console.log(e.message)})
  page.on('console',m=>{if(m.type()==='error')issues.push(m.text())})
  await page.addInitScript(()=>localStorage.setItem('dr.bestRealistic','330'))
  await page.goto(where+'?benchmark=medium')
  await page.waitForSelector('#save',{timeout:120000})
  const prefix=wk?'wk':'ch'
  await fs.mkdir('qa-output',{recursive:true})
  await page.screenshot({path:'qa-output/'+prefix+'-benchmark.jpg',quality:94})
  const [file]=await Promise.all([page.waitForEvent('download'),page.locator('#save').click()])
  const result=JSON.parse(await fs.readFile(await file.path(),'utf8'))
  console.log(JSON.stringify(result))
  assert.equal(result.scenes.length,3)
  assert.ok(result.scenes.every(s=>s.fps>0&&s.draw.calls>5&&s.elapsedMs>=2500&&s.ms>0))
  assert.equal(result.preset,'Medium')
  assert.equal(await page.evaluate(()=>localStorage.getItem('dr.best')),null)
  assert.equal(await page.evaluate(()=>localStorage.getItem('dr.bestRealistic')),'330')
  await page.locator('#play').click()
  await page.waitForSelector('#start:enabled',{timeout:60000})
  assert.deepEqual(issues,[])
  console.log('PASS')
}finally{await b.close()}
