// Production browser regression. Chromium CDP touch is simulated; WebKit
// uses a real browser mouse pointer + independent keyboard throttle.
import {chromium,webkit} from 'playwright'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
const URL=process.env.URL||'http://127.0.0.1:4173/desert-rasing/'
const realistic=process.env.REALISTIC==='1',wk=!!process.env.WEBKIT
const output=process.env.OUTPUT||'qa-output/wheel/'+(wk?'webkit':'chromium')+(realistic?'-realistic':'-arcade')
mkdirSync(output,{recursive:true})
const b=wk?await webkit.launch():await chromium.launch({executablePath:process.env.CHROMIUM,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
const p=await b.newPage({viewport:{width:844,height:390},hasTouch:true,deviceScaleFactor:1,...(wk?{}:{isMobile:true})})
const trace=[],errors=[],geometry=[]
p.on('pageerror',e=>errors.push(e.message))
p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
const state=()=>p.evaluate(()=>qa.state)
const action=cmd=>p.evaluate(cmd=>document.querySelector('[data-action='+cmd+']').click(),cmd)
const pause=()=>p.evaluate(()=>document.querySelector('#pause').click())
const resume=()=>action('resume')
const waitLayout=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
const start=()=>p.evaluate(()=>{document.querySelector('#start').click();qa.setGrid()})
const rects=()=>p.evaluate(()=>{
  const rect=q=>{const r=document.querySelector(q).getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,cx:r.x+r.width*.5,cy:r.y+r.height*.5}}
  return {wheel:rect('#wheel'),left:rect('[data-key=left]'),right:rect('[data-key=right]'),gas:rect('[data-key=gas]'),
    brake:rect('[data-key=brake]'),boost:rect('[data-key=boost]'),drift:rect('[data-key=drift]'),speedo:rect('#speedo'),map:rect('#map'),
    mode:document.querySelector('#touch').dataset.steering,pedals:document.querySelector('#touch').dataset.pedals,viewport:[innerWidth,innerHeight]}
})
const overlap=(a,b)=>a.x<b.x+b.w-.5&&a.x+a.w>b.x+.5&&a.y<b.y+b.h-.5&&a.y+a.h>b.y+.5
const layout=async(label,side,mode='wheel')=>{
  await waitLayout();const g=await rects();geometry.push({label,...g})
  assert.equal(g.mode,mode);assert.equal(g.pedals,side)
  const steer=mode==='wheel'?g.wheel:g.left
  assert.ok(side==='right'?steer.cx<g.gas.cx:steer.cx>g.gas.cx,label+' side')
  if(mode==='wheel'){
    assert.ok(g.wheel.w>=84&&Math.abs(g.wheel.w-g.wheel.h)<1,label+' fixed area')
    for(const key of ['gas','brake','boost','drift','speedo','map'])assert.ok(!overlap(g.wheel,g[key]),label+' wheel overlaps '+key)
    assert.ok(g.wheel.x>=0&&g.wheel.x+g.wheel.w<=g.viewport[0]&&g.wheel.y>=0&&g.wheel.y+g.wheel.h<=g.viewport[1],label+' safe area')
    if(g.viewport[0]>g.viewport[1])assert.ok(side==='right'?g.wheel.x+g.wheel.w<g.viewport[0]*.32:g.wheel.x>g.viewport[0]*.68,label+' lane clear')
  }else assert.equal(g.wheel.w,0)
  return g
}
const at=(g,deg,r=.82)=>({x:g.wheel.cx+g.wheel.w*.5*r*Math.cos(deg*Math.PI/180),y:g.wheel.cy+g.wheel.h*.5*r*Math.sin(deg*Math.PI/180)})
const mouseMove=async(g,d,r)=>{const a=at(g,d,r);await p.mouse.move(a.x,a.y)}
const mouseDown=async(g,d,r)=>{await mouseMove(g,d,r);await p.mouse.down()}
const expect=async(label,want,gas=1,advance=0,tolerance=.025)=>{
  const before=await state(),raw=before.input.turn
  assert.ok(Math.abs(raw-want)<=tolerance,label+': '+raw+' expected '+want)
  assert.equal(before.input.gas,gas,label+' throttle')
  const drawing=await p.evaluate(()=>document.querySelector('#wheel-rim').getAttribute('transform'))
  if(advance)await p.evaluate(t=>qa.step(t),advance)
  const after=await state()
  if(advance){
    const steps=Math.round(advance*120),predicted=raw+(before.steer-raw)*Math.pow(1-7.8/120,steps)
    assert.ok(Math.abs(after.steer-predicted)<.00001,label+' unchanged smoothing')
  }
  trace.push({label,expected:want,raw,angleDegrees:raw*105,gas,steerBefore:before.steer,steerAfter:after.steer,drawing,d:after.d,v:after.v})
  return after
}
async function setOptions(mode,side){
  await pause();await action('settings')
  const g=await rects()
  if(g.mode!==mode)await action('touch-'+mode)
  if(g.pedals!==side)await action('pedals')
  await action('back');await resume()
}
async function screenshot(name,g,d){
  if(process.env.RECORD!=='1')return
  // Real game draw, simulated touch/keyboard; no added visual decorations.
  await p.evaluate(()=>qa.frame(0))
  await p.screenshot({path:output+'/'+name+'.jpg',quality:94,animations:'disabled'})
}
try{
  await p.addInitScript(flag=>{
    localStorage.setItem('dr.realistic',String(flag));localStorage.setItem('dr.assist','false');localStorage.setItem('dr.auto','false');localStorage.setItem('dr.level','1');localStorage.setItem('dr.sound','false')
    window.wheelDown=[]
    document.addEventListener('pointerdown',e=>window.wheelDown.push({id:e.pointerId,x:e.clientX,y:e.clientY,target:e.target.id}),true)
  },realistic)
  await p.goto(URL+'?qa');await p.waitForSelector('#start:enabled',{timeout:90000})
  await p.evaluate(()=>qa.quality(1));await start()
  assert.equal((await state()).realistic,realistic)
  await layout('default arrows','right','arrows')
  await setOptions('wheel','right')
  let g=await layout('right pedals','right')
  await p.keyboard.down('KeyW')
  await mouseDown(g,179);await expect('pickup 179°',0)
  await mouseMove(g,-179);await expect('wrap 179° to −179°',2/105,1,.1)
  await mouseMove(g,179);await expect('wrap back',0)
  await p.mouse.up();await expect('release keeps throttle',0)
  await mouseDown(g,-90);await expect('quick regrab neutral',0)
  await mouseMove(g,-45);await expect('clockwise 45°',45/105,1,.1)
  await mouseMove(g,0,0);await expect('hub holds previous command',45/105)
  await mouseMove(g,135);await expect('exit hub fresh anchor',45/105)
  await mouseMove(g,155);await expect('resume +20°',65/105)
  await mouseMove(g,-25);await expect('sparse chord across center',65/105)
  await mouseMove(g,-45);await expect('after chord −20°',45/105)
  await p.mouse.up()
  await p.evaluate(()=>{const w=document.querySelector('#wheel'),read=w.getBoundingClientRect.bind(w);window.wheelRectReads=0;w.getBoundingClientRect=()=>{window.wheelRectReads++;return read()}})
  await mouseDown(g,0)
  const boxAtPickup=(await rects()).wheel
  const readsAtPickup=await p.evaluate(()=>window.wheelRectReads)
  for(const d of [60,120,180,-120,-60,0])await mouseMove(g,d)
  const settledRight=await expect('right lock after extra rotation',1,1,1)
  assert.equal(await p.evaluate(()=>window.wheelRectReads),readsAtPickup,'no per-move layout queries')
  await mouseMove(g,-5);const reversedRight=await expect('reverse 5° at right lock',100/105,1,.1)
  assert.ok(reversedRight.steer<settledRight.steer,'physical steering decreases from settled right lock')
  assert.deepEqual((await rects()).wheel,boxAtPickup,'no transformed hit area')
  await p.mouse.up();await expect('right release',0)
  await mouseDown(g,0)
  for(const d of [-60,-120,-180,120,60,0])await mouseMove(g,d)
  const settledLeft=await expect('left lock after extra rotation',-1,1,1)
  await mouseMove(g,5);const reversedLeft=await expect('reverse 5° at left lock',-100/105,1,.1)
  assert.ok(reversedLeft.steer>settledLeft.steer,'physical steering decreases in magnitude from settled left lock')
  await p.mouse.up();await expect('left release',0)
  await p.keyboard.up('KeyW');await expect('all released',0,0)
  // Matching full-lock keyboard and wheel physics from identical grid.
  await start();await p.keyboard.down('KeyW');await p.keyboard.down('ArrowRight')
  const keyboard=await expect('keyboard full lock',1,1,.2)
  await p.keyboard.up('ArrowRight');await p.keyboard.up('KeyW')
  await start();g=await rects();await p.keyboard.down('KeyW');await mouseDown(g,0)
  await mouseMove(g,60);await mouseMove(g,120)
  const wheel=await expect('wheel full lock',1,1,.2,1e-8)
  for(const key of ['steer','v','d','rpm','gear'])assert.ok(Math.abs(keyboard[key]-wheel[key])<1e-8,'matched keyboard/wheel '+key)
  trace.push({label:'matched full lock .2s',keyboard:{steer:keyboard.steer,v:keyboard.v,d:keyboard.d,rpm:keyboard.rpm,gear:keyboard.gear},wheel:{steer:wheel.steer,v:wheel.v,d:wheel.d,rpm:wheel.rpm,gear:wheel.gear}})
  await p.mouse.up();await p.keyboard.up('KeyW')
  // Capture and release only the wheel pointer while independent throttle is held.
  if(!wk){
    const cdp=await p.context().newCDPSession(p),points=new Map()
    const dispatch=type=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchCancel'||type==='touchEnd'?[]:[...points.values()]})
    const down=async(id,a)=>{points.set(id,{...a,id});await dispatch('touchStart')}
    const move=async(id,a)=>{points.set(id,{...a,id});await dispatch('touchMove')}
    await start();g=await rects()
    await down(1,{x:g.gas.cx,y:g.gas.cy});await down(2,at(g,-90))
    const wheelPointerId=await p.evaluate(()=>window.wheelDown.at(-1).id)
    await expect('two thumbs pickup',0)
    await move(2,at(g,-20));await expect('two thumbs clockwise',70/105,1,.1)
    await down(3,at(g,90));await move(3,at(g,0));await expect('second wheel finger cannot steal',70/105)
    // Forced capture loss should release wheel, leave throttle and ignore late moves.
    const owner=await p.evaluate(id=>{const w=document.querySelector('#wheel');if(w.hasPointerCapture(id)){w.releasePointerCapture(id);return id}},wheelPointerId)
    assert.notEqual(owner,undefined)
    await move(2,at(g,30));await expect('lost wheel capture retains gas',0)
    await dispatch('touchCancel');points.clear();await expect('touch cancel neutral',0,0)
    await cdp.detach()
  }
  await start();g=await rects();await p.keyboard.down('KeyW');await mouseDown(g,0);await mouseMove(g,45)
  await p.evaluate(()=>dispatchEvent(new Event('blur')))
  await expect('blur clears wheel and keyboard',0,0)
  await p.mouse.up();await p.keyboard.up('KeyW');await resume()
  await start();g=await rects();await p.keyboard.down('KeyW');await p.evaluate(()=>qa.step(.85));await mouseDown(g,-90);await mouseMove(g,-50)
  await expect('right layout visible wheel',40/105,1,.1)
  await screenshot('phone-right-pedals',g,-50)
  await pause();await expect('pause clears wheel and throttle',0,0)
  await p.mouse.up();await p.keyboard.up('KeyW')
  await action('settings');await action('pedals');await action('back');await resume()
  g=await layout('left pedals mirrored','left')
  await start();g=await rects();await p.keyboard.down('KeyW');await p.evaluate(()=>qa.step(.85));await mouseDown(g,-90);await mouseMove(g,-130)
  await expect('left pedals still counterclockwise left',-40/105,1,.1)
  await screenshot('phone-left-pedals',g,-130)
  await p.setViewportSize({width:390,height:844});await waitLayout()
  await expect('rotation clears wheel keeps keyboard',0)
  await p.mouse.up();await p.keyboard.up('KeyW')
  await layout('portrait left','left')
  await p.setViewportSize({width:640,height:360});await layout('small landscape left','left')
  await p.setViewportSize({width:1024,height:768});await layout('tablet left','left')
  await p.setViewportSize({width:844,height:390});await layout('landscape restored','left')
  await pause();await action('settings');await action('touch-arrows');await action('back');await resume()
  const a=await layout('paused switch arrows left pedals','left','arrows')
  await p.keyboard.down('KeyW');await p.mouse.move(a.right.cx,a.right.cy);await p.mouse.down()
  await expect('mirrored arrows right',1);await p.mouse.up()
  await p.keyboard.up('KeyW');await expect('arrows released',0,0)
  await setOptions('wheel','left');await layout('switch back to wheel','left')
  await p.reload();await p.waitForSelector('#start:enabled',{timeout:90000});await start()
  await layout('saved settings restored','left')
  assert.deepEqual(await p.evaluate(()=>[JSON.parse(localStorage.getItem('dr.touchMode')),JSON.parse(localStorage.getItem('dr.pedals'))]),['wheel','left'])
  assert.deepEqual(errors,[])
  // A separate blocked-storage context must still apply choices for this page.
  const denied=await b.newPage({viewport:{width:844,height:390},hasTouch:true})
  const deniedErrors=[]
  denied.on('pageerror',e=>deniedErrors.push(e.message))
  await denied.addInitScript(()=>{for(const key of ['getItem','setItem'])Object.defineProperty(Storage.prototype,key,{value(){throw Error('denied')}})})
  await denied.goto(URL+'?qa');await denied.waitForSelector('#start:enabled',{timeout:90000})
  await denied.evaluate(()=>{document.querySelector('#settings').click();document.querySelector('[data-action=touch-wheel]').click();document.querySelector('[data-action=pedals]').click();document.querySelector('[data-action=back]').click();document.querySelector('#start').click();qa.setGrid()})
  assert.deepEqual(await denied.evaluate(()=>[document.querySelector('#touch').dataset.steering,document.querySelector('#touch').dataset.pedals,document.querySelector('#wheel').hidden]),['wheel','left',false])
  await denied.reload();await denied.waitForSelector('#start:enabled',{timeout:90000})
  assert.deepEqual(await denied.evaluate(()=>[document.querySelector('#touch').dataset.steering,document.querySelector('#touch').dataset.pedals]),['arrows','right'])
  assert.deepEqual(deniedErrors,[]);await denied.close()
  writeFileSync(output+'/trace.json',JSON.stringify({browser:b.version(),realistic,simulated:wk?'WebKit pointer + keyboard':'Chromium CDP touch + mouse/keyboard',geometry,trace,errors,deniedErrors},null,2))
  console.log('PASS',JSON.stringify({realistic,engine:b.version(),samples:trace.length,geometry:geometry.length,errors,deniedErrors}))
}finally{await b.close()}
