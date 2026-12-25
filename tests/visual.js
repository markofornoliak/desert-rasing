// Automated visual test for the locally built game. No profile or network services required.
import {chromium} from 'playwright'
import fs from 'node:fs'
const root='qa-output/'
fs.mkdirSync(root,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM || undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage','--enable-precise-memory-info']})
const page=await browser.newPage({viewport:{width:Number(process.env.W||1280),height:Number(process.env.H||720)},hasTouch:!!process.env.TOUCH})
const errors=[]
page.on('requestfailed',r=>console.log('failed',r.url(),r.failure()))
page.on('console',m=>{if(m.type()!=='error')console.log(m.type(),m.text().slice(0,200))})
page.on('pageerror',err=>{errors.push(err.message);console.error(err.message)})
page.on('console',msg=>{if(msg.type()==='error'){errors.push(msg.text());console.error(msg.text())}})
try{
await page.goto((process.env.URL||'http://localhost:5173/')+'?qa')
console.log('page loaded',await page.locator('#status').textContent())
await page.waitForSelector('#start:enabled',{timeout:45000})
async function capture(name){
  await page.evaluate(()=>window.qa.reset())
  for(let i=0;i<Number(process.env.N||2);i++)await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>{window.qa.frame();r()})))
  await page.screenshot({path:root+name+'.jpg',quality:94,animations:'disabled'})
  console.log(name,await page.evaluate(()=>window.qa.info))
}
console.log('started')
await capture('menu')
await page.locator('#start').dispatchEvent('click')
await page.evaluate(()=>window.qa.setGrid())
await capture('grid')
if(process.env.DRIVE){
 await page.evaluate(()=>window.qa.step(3,true))
 await capture('dust')
 await page.evaluate(()=>window.qa.step(28,true))
 console.log(await page.evaluate(()=>window.qa.state))
 await capture('oasis')
}
if(errors.length)throw Error('Console errors')
}finally{await browser.close()}
