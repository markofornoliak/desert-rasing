// Capture the same camera positions in two or more revisions.
import {webkit,chromium} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const env=process.env
const b=env.WEBKIT?await webkit.launch():await chromium.launch({executablePath:env.CHROMIUM||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage','--enable-precise-memory-info']})
const dst=env.OUTPUT||'qa-output/pass'
mkdirSync(dst,{recursive:true})
const scenes=(env.SHOTS||'menu,grid,dust,arch,oasis').split(','),issues=[],results={}
try{
 const page=await b.newPage({viewport:{width:+env.W||960,height:+env.H||540},hasTouch:!!env.TOUCH})
 page.on('pageerror',e=>{issues.push(e.message);console.error(e.message)})
 page.on('console',m=>{if(m.type()==='error'){issues.push(m.text());console.error(m.text())}})
 await page.goto((env.URL||'http://127.0.0.1:4173/')+'?qa')
 await page.waitForSelector('#start:enabled',{timeout:30000})
 await page.evaluate(q=>window.qa.quality(q),+(env.LEVEL??2))
 if(env.VERIFY){
   const laps=[]
   for(const flag of [false,true]){
     const result=await page.evaluate(flag=>window.qa.verifyRace(flag),flag)
     console.log(JSON.stringify(result))
     laps.push(result)
     writeFileSync(dst+'/race.json',JSON.stringify(laps,null,2))
   }
 }
 if(env.REAL){
   await page.click('#settings')
   await page.click('[data-action="realistic"]')
   await page.screenshot({path:dst+'/settings.jpg',quality:95})
   await page.click('[data-action="back"]')
 }
 const times={cabin:-1,side:-1,mirror:33.72,menu:-1,grid:0,dust:3,jump:7.22,wash:10.1,arch:14.17,approach:31.87,oasis:33.72,ford:35.21,dry:36.9,tail:53}
 let at=-1
 for(const name of scenes){
  const t=times[name]??Number(name)
  assert.ok(t>=at)
  const pose={cabin:[3.95,1.53,-.42,1.05,27],side:[6.5,1.58,1.04,1.21,32],mirror:[7.4,1.38,4.7,.64,28]}[name]
  const data=await page.evaluate(async({t,at,n,pose})=>{
   const q=window.qa
   if(at===-1&&t>=0){document.querySelector('#start').click();q.setGrid()}
   if(t>0)q.step(t-Math.max(at,0),true)
   if(q.inspect)q.inspect(pose)
   for(const selector of ['#hud','#menu','#shade'])document.querySelector(selector).style.visibility=pose?'hidden':''
   const canvas=document.querySelector('#view'),gl=canvas.getContext('webgl2')
   const one=new Uint8Array(4)
   const complete=[]
   for(let j=-1;j<n;j++){
    await new Promise(r=>requestAnimationFrame(r))
    if(j===0)q.reset()
    const before=performance.now()
    q.frame(0)
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,one)
    if(j>=0)complete.push(+(performance.now()-before).toFixed(2))
   }
   return {complete,state:q.state,...q.info}
  },{t,at,n:+env.N||3,pose})
  assert.equal(data.state.lost,false)
  await page.screenshot({path:dst+'/'+name+'.jpg',quality:95,animations:'disabled'})
  at=t;results[name]=data
  console.log(name,data.draw.calls,data.draw.triangles,data.complete)
  writeFileSync(dst+'/timing.json',JSON.stringify(results,null,2))
 }
 assert.deepEqual(issues,[])
 console.log('PASS')
}finally{await b.close()}
