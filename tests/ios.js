// Run on a clean macOS CI runner with Xcode. Restrict WebDriver to the
// selected Simulator UDID so an attached personal device can never be chosen.
import {spawn,execFileSync} from 'node:child_process'
import {preview} from 'vite'
import {mkdirSync,writeFileSync} from 'node:fs'
import {setTimeout as delay} from 'node:timers/promises'
import assert from 'node:assert/strict'
const kind=process.argv[2]
assert.ok(['iPhone','iPad'].includes(kind))
const sim=(...args)=>execFileSync('xcrun',['simctl',...args],{encoding:'utf8',timeout:180000})
const {devices}=JSON.parse(sim('list','devices','available','-j'))
const entry=Object.keys(devices).filter(k=>k.includes('.iOS-')).sort((a,b)=>b.localeCompare(a,'en',{numeric:true}))
  .flatMap(k=>devices[k]).find(x=>x.isAvailable&&x.name.startsWith(kind)&&x.state==='Shutdown')
assert.ok(entry,'No available '+kind+' simulator')
const id=entry.udid
console.log('Booting',entry.name)
sim('bootstatus',id,'-b')
const dir='qa-output/'
mkdirSync(dir,{recursive:true})
const server=await preview({preview:{host:'127.0.0.1',port:4173,strictPort:true}})
const driver=spawn('/usr/bin/safaridriver',['-p','4445'],{stdio:'inherit'})
let base
async function request(path,data,method){
  const res=await fetch('http://127.0.0.1:4445'+path,{method:method??(data?'POST':'GET'),headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(120000)})
  const result=await res.json()
  if(!res.ok)throw Error(JSON.stringify(result).slice(0,1200))
  return result.value
}
const js=script=>request(base+'/execute/sync',{script})
const tap=async selector=>{
  const e=await request(base+'/element',{using:'css selector',value:selector})
  await request(base+'/element/'+Object.values(e)[0]+'/click',{})
}
async function capture(stage){
  const pic=await js('window.qa.frame(0);return document.querySelector("#view").toDataURL("image/jpeg",.92)')
  const data=Buffer.from(pic.split(',')[1],'base64')
  writeFileSync(dir+kind+'-'+stage+'-canvas.jpg',data)
  await delay(500)
  sim('io',id,'screenshot',dir+kind+'-'+stage+'.png')
  assert.ok(data.length>9000,'Small WebGL canvas. Inspect the screenshot.')
}
try{
  for(let i=0;i<30;i++){
    try{if(await request('/status'))break}catch{await delay(400)}
  }
  const alwaysMatch={browserName:'safari',platformName:'iOS','safari:useSimulator':true,'safari:deviceType':kind,'safari:deviceUDID':id}
  const session=await request('/session',{capabilities:{alwaysMatch}})
  base='/session/'+session.sessionId
  console.log('Mobile Safari',JSON.stringify(session.capabilities))
  await request(base+'/url',{url:'http://127.0.0.1:4173/?qa'})
  for(let i=0;i<90;i++){
    if(await js('return !!window.qa'))break
    await delay(500)
  }
  const ready=await js('return {ready:!!window.qa,status:document.querySelector("#status")?.textContent,width:innerWidth,height:innerHeight,touch:navigator.maxTouchPoints}')
  console.log('Readiness',JSON.stringify(ready))
  assert.ok(ready.ready&&ready.touch>0)
  await capture('menu')
  await tap('#start')
  await js('window.qa.step(4.5);window.qa.frame(0)')
  const controls=await js(`
    return Array.from(document.querySelectorAll('#touch button')).map(b=>{
      const r=b.getBoundingClientRect()
      return [b.dataset.key,Math.round(r.width),Math.round(r.height),b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))]
    })
  `)
  console.log('Touch areas',JSON.stringify(controls))
  await js('window.qa.step(3,true);window.qa.frame(0)')
  await capture('dust')
  const s=await js('return window.qa.state')
  console.log('Mobile race',JSON.stringify(s))
  assert.ok(s.v>0&&s.mode==='race')
  assert.ok(controls.length===6&&controls.every(([,w,h,hit])=>w>=44&&h>=40&&hit))
  await tap('#pause')
  assert.equal(await js('return window.qa.state.frozen'),true)
  await tap('[data-action="resume"]')
  await js('window.qa.step(30,true)')
  await capture('oasis')
  await js('window.qa.step(180,true);window.qa.frame(0)')
  const result=await js('return window.qa.state')
  console.log('Mobile finish',JSON.stringify(result))
  assert.ok(result.laps.length===3&&result.mode==='results')
  console.log(kind,'simulator passed')
}finally{
  try{sim('io',id,'screenshot',dir+kind+'-last.png')}catch{}
  if(base)await request(base,undefined,'DELETE').catch(()=>{})
  driver.kill()
  server.httpServer.close()
  sim('shutdown',id)
}
