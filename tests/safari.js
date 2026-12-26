// Standalone Safari integration test for an isolated macOS runner. Uses only the local production build.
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
  const res=await fetch('http://127.0.0.1:4445'+path,{method:method??(data?'POST':'GET'),headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(60000)})
  const obj=await res.json()
  if(!res.ok)throw Error(JSON.stringify(obj).slice(0,1200))
  return obj.value
}
let base
const js=(script,...args)=>request(base+'/execute/sync',{script,args})
async function capture(name,canvas=true){
  // Capture the WebGL drawing buffer before the compositor clears it. Some
  // WebDriver snapshots omit accelerated layers. Keep the viewport shot too.
  if(canvas){
    const sample=await js(`
      const c=document.querySelector('#view'),gl=c.getContext('webgl2')
      window.qa.frame(0)
      const pixel=new Uint8Array(4),colors=new Set()
      for(let j=1;j<8;j++)for(let i=1;i<12;i++){
        gl.readPixels(Math.floor(c.width*i/12),Math.floor(c.height*j/8),1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
        colors.add(pixel.join(','))
      }
      const target=document.querySelector(document.body.dataset.mode==='menu'?'#start':'#pause')
      const r=target.getBoundingClientRect()
      const hit=target.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
      return {data:c.toDataURL('image/jpeg',.94),colors:colors.size,hit}
    `)
    console.log('Raster',name,sample.colors,'distinct samples, hit test',sample.hit)
    writeFileSync(folder+name+'-canvas.jpg',Buffer.from(sample.data.split(',')[1],'base64'))
    assert.ok(sample.hit&&sample.colors>12,'Expected visible controls and varied rendered pixels')
  }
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
  await request(base+'/window/rect',{width:1200,height:800})
  await request(base+'/url',{url:'http://127.0.0.1:4173/?qa'})
  for(let i=0;i<40;i++){
    if(await js('return !!window.qa'))break
    await delay(500)
  }
  const ready=await js('return {ready:!!window.qa,status:document.querySelector("#status")?.textContent,agent:navigator.userAgent,webgl2:!!document.querySelector("canvas")?.getContext("webgl2")}')
  console.log('Readiness',JSON.stringify(ready))
  await capture('safari-menu')
  assert.ok(ready.ready,'WebGL game did not finish loading')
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
  for(const preset of ['medium','high']){
    await request(base+'/url',{url:'http://127.0.0.1:4173/?benchmark='+preset})
    let report
    for(let i=0;i<120&&!report;i++){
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
  console.log('Safari checks passed')
}finally{
  if(base)await request(base,undefined,'DELETE').catch(()=>{})
  driver.kill()
  server.httpServer.close()
}
