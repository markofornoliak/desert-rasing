// Cross-engine supplement: actual WebKit mouse pointer capture + a keyboard
// throttle hold on a touch-enabled viewport. This is NOT physical multi-touch.
import {webkit} from 'playwright'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
const URL=process.env.URL||'http://127.0.0.1:4173/desert-rasing/'
const output=process.env.OUTPUT||'qa-output/steering/webkit'
mkdirSync(output,{recursive:true})
const b=await webkit.launch()
try{
  const p=await b.newPage({viewport:{width:844,height:390},hasTouch:true})
  const errors=[],trace=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await p.addInitScript(()=>{localStorage.setItem('dr.assist','false');localStorage.setItem('dr.auto','false');localStorage.setItem('dr.level','0');localStorage.setItem('dr.sound','false')})
  await p.goto(URL+'?qa')
  await p.waitForSelector('#start:enabled',{timeout:90000})
  await p.evaluate(async()=>{await qa.quality(0);document.querySelector('#start').click();qa.setGrid()})
  const geo=()=>p.evaluate(()=>{
    const a=document.querySelector('[data-key=left]').getBoundingClientRect(),b=document.querySelector('[data-key=right]').getBoundingClientRect()
    return {mid:(a.left+a.right+b.left+b.right)/4,y:(a.top+a.bottom)/2,left:a.left}
  })
  let g=await geo(),initialGeometry=g
  // Playwright mouse reports whole CSS pixels in this WebKit backend.
  async function sample(label,want,gas=1){
    const pre=await p.evaluate(()=>qa.state);await p.evaluate(()=>qa.step(.1));const post=await p.evaluate(()=>qa.state)
    trace.push({label,raw:pre.input.turn,gas:pre.input.gas,steerBefore:pre.steer,steerAfter:post.steer})
    assert.equal(pre.input.turn,want,label);assert.equal(pre.input.gas,gas,label)
  }
  await p.keyboard.down('KeyW');await p.mouse.move(Math.round(g.mid)+40,g.y);await p.mouse.down()
  for(const [x,want] of [[40,1],[2,1],[0,1],[-2,-1],[-40,-1],[-2,-1],[0,-1],[2,1],[40,1]]){
    await p.mouse.move(Math.round(g.mid)+x,g.y);await sample('x='+x,want)
  }
  await p.mouse.up();await sample('pointer release, gas held',0)
  await p.mouse.move(g.left-8,g.y);await p.mouse.down();await sample('near miss -8px',-1);await p.mouse.up()
  await p.mouse.move(g.left-25,g.y);await p.mouse.down();await sample('distant tap',0);await p.mouse.up()
  await p.mouse.move(Math.round(g.mid),g.y);await p.mouse.down();await sample('initial midpoint',0);await p.mouse.move(Math.round(g.mid)-2,g.y);await sample('midpoint -2',-1)
  await p.setViewportSize({width:390,height:844})
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
  // Touch/pointer holds release on rotation, while the independent keyboard alias remains held.
  await sample('rotation',0);await p.mouse.up();await p.keyboard.up('KeyW');await sample('all released',0,0)
  g=await geo()
  await p.mouse.move(Math.round(g.mid)+40,g.y);await p.mouse.down();await sample('portrait right',1,0);await p.mouse.move(Math.round(g.mid)-2,g.y);await sample('portrait cross left',-1,0);await p.mouse.up()
  await sample('portrait released',0,0)
  writeFileSync(output+'/trace.json',JSON.stringify({browser:b.version(),simulated:'WebKit pointer with keyboard throttle',geometry:initialGeometry,roundedMidpoint:Math.round(initialGeometry.mid),trace,errors},null,2))
  assert.deepEqual(errors,[])
  console.log('PASS',JSON.stringify(trace))
}finally{await b.close()}
