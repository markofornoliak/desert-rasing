// Chromium CDP multi-touch regression on production builds. All coordinates
// are CSS pixels; raw is qa.state.input.turn with steering assist disabled.
// The physics response is the game's actual smoothed steer, not a mock.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs'
const URL=process.env.URL||'http://127.0.0.1:4173/desert-rasing/'
const output=process.env.OUTPUT||'qa-output/steering/after'
const record=process.env.RECORD==='1',realistic=process.env.REALISTIC==='1'
mkdirSync(output,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,deviceScaleFactor:1})
const errors=[],trace=[],fail=[],moveReads=[],points=new Map()
page.on('pageerror',e=>errors.push(e.message))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
const check=(condition,label)=>{if(!condition)fail.push(label)}
const state=()=>page.evaluate(()=>qa.state)
const cdp=await page.context().newCDPSession(page)
const dispatch=type=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchCancel'||type==='touchEnd'?[]:[...points.values()]})
const down=async(id,x,y)=>{points.set(id,{id,x,y});await dispatch('touchStart')}
const move=async(id,x,y)=>{points.set(id,{id,x,y});await dispatch('touchMove')}
const cancel=async()=>{if(points.size)await dispatch('touchCancel');points.clear()}
const geo=()=>page.evaluate(()=>{
  const rect=k=>{const r=document.querySelector('[data-key='+k+']').getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,cx:r.x+r.width/2,cy:r.y+r.height/2}}
  const l=rect('left'),r=rect('right'),gas=rect('gas')
  return {l,r,gas,mid:(l.cx+r.cx)/2,y:(l.cy+r.cy)/2}
})
const frame=()=>page.evaluate(()=>qa.frame(0))
let frameId=0
async function shot(label,raw,steer){
  if(!record)return
  await page.evaluate(({pts,label,raw,steer})=>{
    document.querySelector('#qa-fingers')?.remove()
    const overlay=document.createElement('div')
    overlay.id='qa-fingers';overlay.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:99'
    const title=document.createElement('div')
    title.style.cssText='position:absolute;top:8px;left:50%;transform:translateX(-50%);background:#121e27ed;color:white;padding:6px 12px;border-radius:7px;font:700 14px monospace;white-space:nowrap;'
    title.textContent='SIMULATED CDP TOUCH | '+label+' | raw '+raw+' | steer '+steer.toFixed(3)
    overlay.append(title)
    for(const p of pts){const dot=document.createElement('div');dot.style.cssText='position:absolute;left:'+p.x+'px;top:'+p.y+'px;width:28px;height:28px;transform:translate(-50%,-50%);border-radius:50%;border:3px solid '+(p.id===1?'#ffba61':'#53f5df')+';background:#15242b70;box-shadow:0 0 0 1px #000;';overlay.append(dot)}
    document.body.append(overlay)
  },{pts:[...points.values()],label,raw,steer})
  await frame()
  await page.screenshot({path:output+'/'+String(frameId++).padStart(3,'0')+'.jpg',quality:92,animations:'disabled'})
}
async function sample(label,want,gas=1,advance=false,capture=false){
  const before=await state()
  const raw=before.input.turn
  check(raw===want,label+' raw '+raw+' expected '+want)
  check(before.input.gas===gas,label+' gas '+before.input.gas+' expected '+gas)
  if(advance)await page.evaluate(()=>qa.step(.1))
  const after=await state()
  if(advance){
    const predicted=want+(before.steer-want)*Math.pow(1-7.8/120,12)
    if(raw===want)check(Math.abs(after.steer-predicted)<.00001,label+' smoothing '+after.steer+' expected '+predicted)
  }
  trace.push({label,raw,expected:want,gas:before.input.gas,expectedGas:gas,steerBefore:before.steer,steerAfter:after.steer,v:after.v,d:after.d,mode:after.mode})
  if(capture)await shot(label,raw,after.steer)
}
async function restart(){
  await cancel()
  await page.evaluate(()=>{document.querySelector('#qa-fingers')?.remove();document.querySelector('#start').click();qa.setGrid()})
}
try{
  await page.addInitScript(realistic=>{
    localStorage.setItem('dr.realistic',String(realistic));localStorage.setItem('dr.assist','false');localStorage.setItem('dr.auto','false');localStorage.setItem('dr.level','0');localStorage.setItem('dr.sound','false')
    window.qaPointerDown=[]
    document.addEventListener('pointerdown',e=>window.qaPointerDown.push({id:e.pointerId,x:e.clientX,y:e.clientY}),true)
  },realistic)
  await page.goto(URL+'?qa')
  await page.waitForSelector('#start:enabled',{timeout:90000})
  await page.evaluate(async()=>{await qa.quality(0);document.querySelector('#start').click();qa.setGrid()})
  assert.equal((await state()).realistic,realistic)
  const geometry=await geo()
  if(process.env.REFERENCE){
    const ref=JSON.parse(readFileSync(process.env.REFERENCE)).geometry
    for(const k of ['l','r','gas'])for(const dim of ['x','y','w','h'])
      check(Math.abs(geometry[k][dim]-ref[k][dim])<.1,'visible '+k+'.'+dim+' unchanged')
  }
  await page.evaluate(()=>{
    window.qaRectReads=0
    for(const k of ['left','right']){
      const el=document.querySelector('[data-key='+k+']'),read=el.getBoundingClientRect.bind(el)
      el.getBoundingClientRect=()=>{window.qaRectReads++;return read()}
    }
  })
  const g=geometry
  const gas=()=>down(1,g.gas.cx,g.gas.cy)
  const path=async(pattern,label,cap=false)=>{
    await restart();await gas();await down(2,g.mid+pattern[0][0],g.y)
    for(let i=0;i<pattern.length;i++){
      const [x,want]=pattern[i]
      if(i){
        const reads=await page.evaluate(()=>window.qaRectReads)
        await move(2,g.mid+x,g.y)
        moveReads.push({label,offset:x,reads:await page.evaluate(()=>window.qaRectReads)-reads})
      }
      await sample(label+' '+(x>=0?'+':'')+x,want,1,true,cap)
    }
    await cancel();await sample(label+' cancelled',0,0)
  }
  await path([[40,1],[2,1],[0,1],[-2,-1],[-40,-1],[-2,-1],[0,-1],[2,1],[40,1]],'R to L to R',true)
  await path([[-40,-1],[-2,-1],[0,-1],[2,1],[40,1],[2,1],[0,1],[-2,-1],[-40,-1]],'L to R to L')
  await restart();await gas();await down(2,g.mid,g.y)
  await sample('initial midpoint',0);await move(2,g.mid+2,g.y);await sample('midpoint start +2',1)
  await move(2,g.mid,g.y);await sample('midpoint retains right',1);await move(2,g.mid-2,g.y);await sample('midpoint start -2',-1)
  await cancel()
  await restart();await gas();await down(2,g.l.x-8,g.y);await sample('8px left near miss',-1,1,true,true);await cancel()
  await restart();await gas();await down(2,g.r.x+g.r.w+8,g.y);await sample('8px right near miss',1);await cancel()
  await restart();await gas();await down(2,g.l.x-25,g.y);await sample('25px distant tap',0,1,false,true);await cancel()
  await restart();await gas();await down(2,g.mid+40,g.y);await down(3,g.mid-40,g.y)
  await sample('two steering fingers oppose',0,1,false,true)
  await move(3,g.mid+2,g.y);await sample('two steering fingers right',1,1,true,true)
  const lost=await page.evaluate(()=>{
    const list=window.qaPointerDown,id=list.at(-2).id
    const zone=document.querySelector('#touch .left')
    const owner=[zone,...zone.querySelectorAll('button')].find(e=>e.hasPointerCapture(id))
    if(owner)owner.releasePointerCapture(id)
    return {ownedByZone:owner===zone,id}
  })
  check(lost.ownedByZone,'both arrows capture on steering zone')
  await move(2,g.mid-40,g.y);await sample('one capture lost, other right',1)
  await cancel();await sample('multitouch cancel',0,0)
  // Keyboard aliases remain independently owned by code.
  await restart()
  await page.keyboard.down('KeyW');await page.keyboard.down('ArrowUp');await page.keyboard.up('KeyW')
  await sample('gas alias survives W up',0,1)
  await page.keyboard.down('KeyA');await page.keyboard.down('ArrowLeft');await page.keyboard.up('KeyA')
  await sample('left alias survives A up',-1,1)
  await page.keyboard.up('ArrowLeft');await page.keyboard.up('ArrowUp');await sample('keyboard released',0,0)
  // Physical response under identical raw command must be the same.
  await restart();await page.keyboard.down('KeyW');await page.keyboard.down('ArrowRight')
  await page.evaluate(()=>qa.step(.2));const keyboard=await state()
  await page.keyboard.up('KeyW');await page.keyboard.up('ArrowRight')
  await restart();await gas();await down(2,g.mid+40,g.y)
  await page.evaluate(()=>qa.step(.2));const touch=await state()
  for(const key of ['steer','v','d','rpm','gear'])check(Math.abs(keyboard[key]-touch[key])<1e-8,'matched keyboard/touch '+key)
  trace.push({label:'matched keyboard/touch .2s',keyboard:{steer:keyboard.steer,v:keyboard.v,d:keyboard.d},touch:{steer:touch.steer,v:touch.v,d:touch.d}})
  await cancel()
  await restart();await gas();await down(2,g.mid-40,g.y)
  await page.evaluate(()=>document.querySelector('#pause').click())
  await sample('pause clears holds',0,0);await cancel()
  await page.evaluate(()=>document.querySelector('[data-action=resume]').click())
  await sample('resume no stale holds',0,0)
  await restart();await gas();await down(2,g.mid+40,g.y);await page.evaluate(()=>dispatchEvent(new Event('blur')))
  await sample('blur clears holds',0,0);await cancel()
  await page.evaluate(()=>document.querySelector('[data-action=resume]').click())
  await restart();await gas();await down(2,g.mid+40,g.y)
  await page.setViewportSize({width:390,height:844})
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
  await sample('rotation clears holds',0,0);await cancel()
  const portrait=await geo()
  await page.setViewportSize({width:844,height:390})
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
  const landscape=await geo()
  await restart();await down(1,landscape.gas.cx,landscape.gas.cy);await down(2,landscape.mid-40,landscape.y)
  await sample('after rotation re-establish left',-1);await move(2,landscape.mid+2,landscape.y);await sample('after rotation cross right',1)
  await cancel();await sample('final released',0,0)
  check(moveReads.filter(r=>r.reads>0).length<=2,'no per-move layout reads')
  writeFileSync(output+'/trace.json',JSON.stringify({browser:browser.version(),viewport:[844,390],realistic,simulated:true,geometry,portrait,landscape,lost,moveReads,trace,fail,errors},null,2))
  for(const row of trace)console.log(JSON.stringify(row))
  console.log('FAILURES',JSON.stringify(fail),'ERRORS',JSON.stringify(errors))
  assert.deepEqual(errors,[])
  assert.deepEqual(fail,[])
}finally{await browser.close()}
