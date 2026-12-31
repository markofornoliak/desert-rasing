// Synthetic event-to-simulation bound (two 120 Hz ticks), not input-to-photon.
import {chromium,webkit} from 'playwright'
import assert from 'node:assert/strict'
const {CHROMIUM,WEBKIT,URL='http://127.0.0.1:4173/desert-rasing/'}=process.env
const b=WEBKIT?await webkit.launch():await chromium.launch({executablePath:CHROMIUM,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
  const p=await b.newPage({viewport:{width:640,height:360}})
  await p.addInitScript(()=>{localStorage.setItem('dr.sound','false');localStorage.setItem('dr.assist','false')})
  await p.goto(URL+'?qa')
  await p.waitForSelector('#start:enabled',{timeout:90000})
  const result=await p.evaluate(()=>{
    document.querySelector('#start').click();qa.setGrid()
    const before=qa.state,results=[]
    const fire=(type,code,key)=>window.dispatchEvent(new KeyboardEvent(type,{code,key,bubbles:true,cancelable:true}))
    // Synchronous dispatch and fixed simulation, with no rendering or waiting
    // for a compositor or display scan; wall time is diagnostic CPU work.
    const t=performance.now()
    fire('keydown','KeyW','w');fire('keydown','KeyD','d')
    const raw=qa.state.input,dispatchMs=performance.now()-t
    qa.step(1/60,false)
    const after=qa.state,stepAndPoseMs=performance.now()-t-dispatchMs
    fire('keyup','KeyW','w');fire('keyup','KeyD','d')
    return {raw,dispatchMs,stepAndPoseMs,safeBoundSimulatedMs:(after.time-before.time)*1000,responded:{v:after.v,steer:after.steer},released:qa.state.input}
  })
  assert.equal(result.raw.gas,1)
  assert.equal(result.raw.turn,1)
  assert.ok(result.responded.v>0&&result.responded.steer>0)
  assert.ok(Math.abs(result.safeBoundSimulatedMs-1000/60)<1e-6)
  assert.equal(result.released.gas,0)
  assert.equal(result.released.turn,0)
  console.log(JSON.stringify(result))
}finally{await b.close()}
