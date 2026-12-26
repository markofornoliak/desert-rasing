// Standalone Safari integration test for an isolated macOS runner. Uses only the local production build.
import {captureBuffer} from './capture.js'
import {spawn} from 'node:child_process'
import {preview} from 'vite'
import {mkdirSync,writeFileSync} from 'node:fs'
import {setTimeout as delay} from 'node:timers/promises'
import assert from 'node:assert/strict'
const server=await preview({preview:{host:'127.0.0.1',port:4173,strictPort:true}})
const driver=spawn('/usr/bin/safaridriver',['-p','4445'],{stdio:'inherit'})
const folder='qa-output/'
mkdirSync(folder,{recursive:true})
async function request(path,data,method){
  const res=await fetch('http://127.0.0.1:4445'+path,{method:method??(data?'POST':'GET'),headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(130000)})
  const obj=await res.json()
  if(!res.ok)throw Error(JSON.stringify(obj).slice(0,1200))
  return obj.value
}
let base
const js=(script,...args)=>request(base+'/execute/sync',{script,args})
async function capture(name,canvas=true){
  if(canvas)await captureBuffer(js,folder+name+'-canvas.jpg')
  await delay(350)
  const image=await request(base+'/screenshot')
  writeFileSync(folder+name+'.png',Buffer.from(image,'base64'))
}
try{
  for(let i=0;i<20;i++){
    try{if(await request('/status'))break}catch{await delay(400)}
  }
  const session=await request('/session',{capabilities:{alwaysMatch:{browserName:'safari'}}})
  base='/session/'+session.sessionId
  console.log('Safari session',JSON.stringify(session.capabilities))
  await request(base+'/timeouts',{script:115000})
  await request(base+'/window/rect',{width:1200,height:800})
  for(const preset of ['medium','high']){
    await request(base+'/url',{url:'http://127.0.0.1:4173/?benchmark='+preset})
    let report
    for(let i=0;i<180&&!report;i++){
      await delay(500)
      report=await js('return document.querySelector("#dialog")?.dataset.report||null')
    }
    assert.ok(report,'Missing benchmark report')
    const decoded=JSON.parse(report)
    console.log('Safari benchmark',report)
    assert.ok(decoded.scenes.every(s=>s.fps>0&&s.draw.calls>5&&s.elapsedMs>=2500))
    writeFileSync(folder+'safari-'+preset+'.json',report)
    await capture('safari-'+preset,false)
  }
  await request(base+'/url',{url:'http://127.0.0.1:4173/?qa'})
  for(let i=0;i<40;i++){
    if(await js('return !!window.qa'))break
    await delay(500)
  }
  const ready=await js('return {ready:!!window.qa,status:document.querySelector("#status")?.textContent,agent:navigator.userAgent,webgl2:!!document.querySelector("canvas")?.getContext("webgl2")}')
  console.log('Readiness',JSON.stringify(ready))
  assert.ok(ready.ready,'WebGL game did not finish loading')
  await capture('safari-menu')
  const e=await request(base+'/element',{using:'css selector',value:'#start'})
  await request(base+'/element/'+Object.values(e)[0]+'/click',{})
  await js('window.qa.step(4.5);window.qa.frame()')
  console.log('Starting grid',JSON.stringify(await js('return window.qa.state')))
  await capture('safari-grid')
  const stats=await request(base+'/execute/async',{script:`
    const done=arguments[arguments.length-1],q=window.qa
    q.reset()
    let n=0
    function drive(){
      q.step(1/60,true)
      q.frame(0)
      if(++n<60)requestAnimationFrame(drive)
      else done({info:q.info,state:q.state})
    }
    requestAnimationFrame(drive)
  `,args:[]})
  console.log('Safari frames',JSON.stringify(stats))
  assert.ok(stats.info.draw.triangles>5000&&stats.state.v>0)
  await js('window.qa.step(3,true);window.qa.frame()')
  await capture('safari-racing')
  await js('document.querySelector("#pause").click()')
  assert.ok(await js('return window.qa.state.frozen'))
  await js('document.querySelector(\'[data-action="resume"]\').click();window.qa.step(204,true);window.qa.frame()')
  const result=await js('return window.qa.state')
  console.log('Safari finish',JSON.stringify(result))
  assert.equal(result.laps.length,3)
  assert.equal(result.mode,'results')
  console.log('Safari checks passed')
}finally{
  if(base)await request(base,undefined,'DELETE').catch(()=>{})
  driver.kill()
  server.httpServer.close()
}

