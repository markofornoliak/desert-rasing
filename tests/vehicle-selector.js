import {chromium,webkit} from 'playwright'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {MODELS,assignment} from '../src/vehicle-selection.js'
const ids=MODELS.map(m=>m.id),url=(process.env.URL||'http://127.0.0.1:4173/desert-rasing/')+'?qa'
const out=process.env.OUTPUT||'qa-output/selector'
mkdirSync(out,{recursive:true})
const wk=!!process.env.WEBKIT
const b=wk?await webkit.launch():await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--enable-precise-memory-info']})
const result={browser:b.version(),matrix:[],layouts:[],stress:[],transitions:[],gestures:[],storage:[]}
const save=()=>writeFileSync(out+'/selector.json',JSON.stringify(result,null,2))
const expected=id=>assignment(id).map(i=>ids[i])
const step=(p,s,auto=false)=>p.evaluate(([s,auto])=>qa.step(s,auto),[s,auto])
const frame=p=>p.evaluate(()=>{qa.frame(0);return qa.selector})
const state=p=>p.evaluate(()=>qa.state)
const action=(p,a)=>p.locator('[data-action="'+a+'"]').click()
const shot=(p,name)=>p.screenshot({path:out+'/'+name+'.jpg',quality:94,animations:'disabled'})
async function open({width=960,height=540,level=2,realistic=false,id=ids[0],sound=true,storage,raw,keep=false,dpr=1,motion='no-preference'}={}){
  const p=await b.newPage({viewport:{width,height},hasTouch:width<1100,deviceScaleFactor:dpr,reducedMotion:motion})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  p.on('requestfailed',r=>{if(!r.failure()?.errorText.includes('ABORT'))errors.push(r.url()+' '+r.failure()?.errorText)})
  await p.addInitScript(({level,realistic,id,sound,storage,raw,keep})=>{
    if(!keep||localStorage.getItem('dr.vehicle')===null){
      localStorage.setItem('dr.vehicle',raw??JSON.stringify(id));localStorage.setItem('dr.level',String(level))
      localStorage.setItem('dr.auto','false');localStorage.setItem('dr.realistic',JSON.stringify(realistic));localStorage.setItem('dr.sound',JSON.stringify(sound))
      localStorage.setItem('dr.best','300');localStorage.setItem('dr.bestRealistic','330')
    }
    if(storage==='blocked')Object.defineProperty(Storage.prototype,'getItem',{value(){throw Error('blocked')}})
    if(storage)Object.defineProperty(Storage.prototype,'setItem',{value(){throw Error('quota')}})
  },{level,realistic,id,sound,storage,raw,keep})
  const start=Date.now();await p.goto(url);await p.waitForSelector('#start:enabled',{timeout:90000});const ready=Date.now()-start
  await p.evaluate(async level=>{await qa.quality(level);qa.frame(0)},level)
  return {p,errors,ready}
}
async function choose(p,id,render=true){
  await p.evaluate(id=>{
    for(let i=0;i<6&&qa.selector.selected!==id;i++)document.querySelector('#nextVehicle').click()
    if(qa.selector.selected!==id)throw Error('cannot choose '+id)
    if(document.querySelector('#vehicleSelector').dataset.model!==id)throw Error('stale label')
  },id)
  if(render){await step(p,.2);const s=await frame(p);assert.deepEqual(s.visible,[id]);assert.equal(s.selected,id)}
}
async function checkRace(p,id,level){
  const s=await frame(p),t=await p.evaluate(()=>qa.telemetry)
  assert.deepEqual(s.active,expected(id));assert.deepEqual(s.driverModels,s.active);assert.equal(s.player,0);assert.deepEqual(t.map(c=>c.id),[0,1,2,3,4,5])
  for(const [i,model] of s.active.entries()){
    const m=s.models.find(q=>q.id===model);assert.ok(m.visible)
    const driver=t[i];for(const [j,key] of ['x','y','z'].entries())assert.ok(Math.abs(m.position[j]-driver[key])<.0001,'attachment '+model+' '+key)
    assert.equal(m.ultra,level===3);assert.ok(m.pipes.length>0)
  }
  assert.ok(s.models.find(q=>q.id===id).body&&s.models.find(q=>q.id===id).tire)
  return s
}
async function start(p,keyboard=false){if(keyboard)await p.keyboard.press('Enter');else await p.locator('#start').click();await p.evaluate(()=>qa.setGrid())}
async function home(p){await p.locator('#pause').click();await action(p,'home');assert.equal((await state(p)).mode,'menu')}
async function record(p,label){
  const cdp=wk?null:await p.context().newCDPSession(p)
  if(cdp){await cdp.send('HeapProfiler.collectGarbage');await cdp.detach()}
  const timed=process.env.TIMED_STRESS==='1'&&(!label.includes('-')||label.endsWith('-10'))
  const r=await p.evaluate(async timed=>{
    qa.frame(0);let timing=null
    if(timed){
      const gl=document.querySelector('#view').getContext('webgl2'),pixel=new Uint8Array(4),starts=[]
      for(let i=-3;i<12;i++){
        await new Promise(requestAnimationFrame);const t=performance.now();if(i===0)qa.reset()
        qa.frame(0);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);if(i>=0)starts.push(t)
      }
      const dt=starts.slice(1).map((t,i)=>t-starts[i]).sort((a,b)=>a-b)
      timing={intervals:dt,ms:dt[dt.length>>1],p95:dt[Math.floor(dt.length*.95)],p99:dt[Math.floor(dt.length*.99)],fps:1000/dt[dt.length>>1]}
    }
    return {resources:qa.resources(),selector:qa.selector,state:qa.state,timing}
  },timed)
  result.stress.push({label,...r});save();console.log(label,r.resources.geometries,r.resources.programs,r.resources.mem,r.resources.heap,r.timing?.ms)
}
async function matrix(){
  for(const realistic of [false,true])for(const level of [2,3]){
    const {p,errors,ready}=await open({level,realistic})
    for(const id of ids){
      await choose(p,id)
      if(!realistic)await shot(p,'menu-'+level+'-'+id)
      await start(p)
      await p.waitForFunction(()=>qa.state.engine==='AudioWorkletNode'&&qa.state.audio==='running',undefined,{timeout:15000})
      await p.keyboard.down('KeyW');await step(p,1.4)
      await p.keyboard.down('ArrowRight');await p.keyboard.down('ShiftLeft');await step(p,.36)
      let s=await state(p);assert.ok(s.v>8&&s.steer>.3&&s.boost,'acceleration/steering/boost '+id)
      const model=await checkRace(p,id,level)
      if(!realistic)await shot(p,'race-'+level+'-'+id)
      const a=await p.evaluate(()=>qa.telemetry)
      await p.keyboard.up('ShiftLeft');await p.keyboard.down('Space');await step(p,.3);assert.ok((await state(p)).drift)
      await p.keyboard.up('Space');await p.keyboard.up('ArrowRight');await p.keyboard.up('KeyW')
      await p.keyboard.down('ArrowDown');await step(p,.4);assert.equal((await state(p)).input.brake,1)
      await p.keyboard.up('ArrowDown')
      const brake=await p.evaluate(()=>qa.telemetry)
      await p.locator('#recover').click();assert.ok((await state(p)).ghost>0)
      const recovery=await p.evaluate(()=>qa.telemetry)
      await p.locator('#pause').click();await action(p,'start');assert.equal((await state(p)).mode,'intro')
      assert.deepEqual((await p.evaluate(()=>qa.selector)).active,expected(id))
      await p.evaluate(()=>qa.setGrid())
      const restart=await p.evaluate(()=>qa.telemetry)
      const cell={id,realistic,level,ready,status:'PASS',boost:s,model,a,brake,recovery,restart}
      const first=result.matrix.find(c=>c.realistic===realistic)
      if(first)for(const key of ['a','brake','recovery','restart'])assert.deepEqual(cell[key],first[key],key+' exact '+id+' '+level)
      if(level===3){
        await step(p,300,true);assert.equal((await state(p)).mode,'results')
        const finish=await p.evaluate(()=>({telemetry:qa.telemetry,records:[localStorage.getItem('dr.best'),localStorage.getItem('dr.bestRealistic')],text:document.querySelector('#dialog').textContent}))
        assert.equal(finish.telemetry[0].laps.length,3);assert.deepEqual(finish.records,['300','330'])
        const prior=result.matrix.find(c=>c.realistic===realistic&&c.finish)
        if(prior)assert.deepEqual(finish.telemetry,prior.finish.telemetry,'three-lap replay exact')
        cell.finish=finish
        await action(p,'home')
      }else await home(p)
      assert.equal((await p.evaluate(()=>qa.selector)).selected,id)
      result.matrix.push(cell);save();console.log('PASS matrix',id,realistic,level)
    }
    assert.deepEqual(errors,[]);await p.close()
  }
}
async function stress(){
  const {p,errors,ready}=await open({level:2,sound:false})
  result.initializationMs=ready
  await record(p,'T1')
  for(const a of ids)for(const c of ids){await choose(p,a,false);await choose(p,c,false);result.transitions.push([a,c]);assert.equal(await p.evaluate(()=>qa.selector.selected),c)}
  for(const id of ids)await choose(p,id)
  await record(p,'T2')
  for(const [label,n] of [['T3',50],['T4',100],['T5',500]]){
    await p.evaluate(n=>{for(let i=0;i<n;i++){document.querySelector(i%7===0?'#prevVehicle':'#nextVehicle').click();if(i%50===49)qa.frame(0)}qa.frame(0)},n)
    await record(p,label)
  }
  for(let i=0;i<10;i++){
    await p.evaluate(async()=>{document.querySelector('#nextVehicle').click();await qa.quality(3);qa.frame(0);document.querySelector('#nextVehicle').click();await qa.quality(2);qa.frame(0)})
    const selected=await p.evaluate(()=>qa.selector.selected);assert.deepEqual((await frame(p)).visible,[selected])
    await record(p,'T6-'+(i+1))
  }
  for(let i=0;i<10;i++){await choose(p,ids[i%6]);await start(p);await frame(p);await home(p);await frame(p);await record(p,'T7-'+(i+1))}
  await choose(p,ids[0]);await record(p,'T8')
  const t8=result.stress.at(-1),t2=result.stress.find(r=>r.label==='T2')
  assert.equal(t8.resources.objects,t2.resources.objects)
  assert.equal(t8.resources.renderers,1);assert.equal(t8.resources.canvas,1)
  await p.reload();await p.waitForSelector('#start:enabled',{timeout:90000});assert.equal(await p.evaluate(()=>qa.selector.selected),ids[0])
  assert.deepEqual(errors,[]);await p.close()
}
async function layouts(){
  for(const [width,height] of [[320,568],[375,667],[390,844],[430,932],[932,430],[768,1024],[1024,768],[1366,768],[1920,1080]]){
    const {p,errors}=await open({width,height,level:3,id:'bishop',sound:false})
    const rects=await p.evaluate(()=>Object.fromEntries(['#vehicleSelector','#prevVehicle','#nextVehicle','#start','#controls','#location','#brand h1'].map(sel=>{const r=document.querySelector(sel).getBoundingClientRect();return [sel,{x:r.x,y:r.y,w:r.width,h:r.height}]})))
    for(const key of ['#prevVehicle','#nextVehicle','#start','#controls']){
      const r=rects[key];assert.ok(r.x>=0&&r.y>=0&&r.x+r.w<=width+1&&r.y+r.h<=height+1,key+' at '+width)
      if(key.includes('Vehicle'))assert.ok(r.w>=43.9&&r.h>=43.9)
    }
    await shot(p,'layout-'+width+'x'+height)
    result.layouts.push({width,height,rects,status:'PASS'});save();assert.deepEqual(errors,[]);await p.close()
    console.log('PASS layout',width,height)
  }
}
async function scenes(){
  const {p,errors}=await open({level:3,sound:false,width:844,height:390})
  result.scenes=[]
  for(const id of ids){
    await choose(p,id);await start(p)
    const capture=async(name)=>{
      const s=await frame(p),t=await p.evaluate(()=>qa.telemetry[0]),model=s.models.find(m=>m.id===id)
      assert.ok(model.visible&&model.body&&model.tire&&model.ultra)
      for(const [i,k] of ['x','y','z'].entries())assert.ok(Math.abs(model.position[i]-t[k])<.0001)
      await shot(p,name+'-'+id);result.scenes.push({id,name,telemetry:t,model,camera:await p.evaluate(()=>qa.camera),resources:await p.evaluate(()=>qa.resources())});save()
    }
    await step(p,7.22,true);await capture('jump')
    await step(p,6.95,true);await capture('arch')
    const move=distance=>p.evaluate(distance=>{for(let i=0;i<60*90&&qa.state.d<distance;i++)qa.step(1/60,true);if(qa.state.d<distance)throw Error('distance missed')},distance)
    await move(1020);assert.ok((await state(p)).wet);await capture('ford')
    await move(1087);await capture('wet-clay')
    await home(p);console.log('PASS jump arch ford clay',id)
  }
  assert.deepEqual(errors,[]);await p.close();save()
}
async function lower(){
  for(const level of [0,1]){
    const {p,errors}=await open({level,sound:false,width:844,height:390})
    for(const id of ids){
      await choose(p,id);await start(p);await checkRace(p,id,level);await home(p)
    }
    assert.deepEqual(errors,[]);await p.close();console.log('PASS all six Low/Medium',level)
  }
  for(const [width,height,dpr] of [[390,844,3],[932,430,2]]){
    const {p,errors}=await open({width,height,dpr,motion:'reduce',id:'bishop',level:2,sound:false})
    await choose(p,'jett');assert.ok(await p.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches))
    assert.ok(await p.evaluate(()=>devicePixelRatio>1))
    // Simulate inset extremes; native iOS env() values require real hardware.
    const inset=await p.evaluate(()=>{const root=document.documentElement;root.style.setProperty('--t','48px');root.style.setProperty('--l','48px');root.style.setProperty('--r','48px');root.style.setProperty('--b','32px');return ['#prevVehicle','#nextVehicle','#start','#controls'].map(s=>{const r=document.querySelector(s).getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]})})
    for(const [x,y,r,bottom] of inset)assert.ok(x>=0&&y>=0&&r<=width+1&&bottom<=height+1)
    await shot(p,'reduced-dpr'+dpr)
    await start(p,true);await checkRace(p,'jett',2);assert.deepEqual(errors,[]);await p.close()
  }
  result.lower='PASS';save()
}
async function live(){
  const p=await b.newPage({viewport:{width:844,height:390},hasTouch:true})
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await p.addInitScript(()=>{localStorage.setItem('dr.auto','false');localStorage.setItem('dr.level','2')})
  await p.goto(url.split('?')[0]);await p.waitForSelector('#start:enabled',{timeout:90000});assert.equal(await p.evaluate(()=>!!window.qa),false)
  for(let i=0;i<3;i++)await p.locator('#nextVehicle').tap()
  assert.equal(await p.locator('#vehicleSelector').getAttribute('data-model'),'jett')
  await p.locator('#start').tap();await p.keyboard.down('KeyW')
  await p.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>25,null,{timeout:120000})
  await p.keyboard.up('KeyW');await shot(p,'live-jett')
  await p.locator('#recover').tap();await p.locator('#pause').tap();await action(p,'start')
  await p.waitForFunction(()=>document.body.dataset.mode==='race',null,{timeout:120000})
  await p.locator('#pause').tap();await action(p,'home')
  assert.equal(await p.locator('#vehicleSelector').getAttribute('data-model'),'jett')
  assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('dr.vehicle'))),'jett')
  assert.deepEqual(errors,[]);result.live='PASS';save();await p.close();console.log('PASS production live Jett')
}
async function lifecycle(){
  const {p,errors}=await open({level:2,sound:true})
  const id='jett';await choose(p,id,false)
  // Begin loading Ultra, start immediately while asynchronous installation is pending.
  await p.evaluate(()=>{window.pendingQuality=qa.quality(3);document.querySelector('#start').click();qa.setGrid()})
  await p.evaluate(()=>window.pendingQuality);await checkRace(p,id,3)
  for(let i=0;i<3;i++){
    await p.evaluate(async()=>{await qa.quality(2);qa.frame(0)});await checkRace(p,id,2)
    await p.evaluate(async()=>{await qa.quality(3);qa.frame(0)});await checkRace(p,id,3)
  }
  await p.locator('#recover').click();await frame(p);assert.equal((await p.evaluate(()=>qa.selector)).active[0],id)
  await p.locator('#pause').click();await action(p,'start');await p.evaluate(()=>qa.setGrid());await checkRace(p,id,3)
  await home(p);await choose(p,'bishop');await start(p);await checkRace(p,'bishop',3)
  await p.evaluate(async()=>{await qa.quality(2);qa.frame(0)});await checkRace(p,'bishop',2)
  await home(p);assert.equal((await p.evaluate(()=>qa.selector)).selected,'bishop')
  result.lifecycle='PASS';save();assert.deepEqual(errors,[]);await p.close();console.log('PASS race quality lifecycle')
}
async function gestures(){
  const {p,errors}=await open({width:390,height:844,sound:false,keep:true})
  const selected=()=>p.evaluate(()=>qa.selector.selected)
  const check=async(id,label)=>{assert.equal(await selected(),id,label);result.gestures.push({id,label,status:'PASS'});save()}
  await check(ids[0],'default')
  await p.mouse.move(300,450);await p.mouse.down();await p.mouse.move(220,450,{steps:4});await p.mouse.up()
  await check('vega','mouse swipe')
  await p.mouse.move(200,460);await p.mouse.down();await p.mouse.move(220,460);await p.mouse.up();await check('vega','below threshold')
  await p.mouse.move(200,460);await p.mouse.down();await p.mouse.move(208,650);await p.mouse.up();await check('vega','vertical')
  await p.mouse.move(300,450);await p.mouse.down();await p.mouse.move(220,450);await p.evaluate(()=>window.dispatchEvent(new Event('blur')));await p.mouse.up();await check('vega','blur cancellation')
  if(!wk){
    const cdp=await p.context().newCDPSession(p)
    const touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
    const a={id:1,x:300,y:475},c={id:2,x:160,y:480}
    await touch('touchStart',[a]);await touch('touchMove',[{...a,x:200}]);await touch('touchEnd',[]);await check('rook','touch swipe')
    await touch('touchStart',[a]);await touch('touchStart',[a,c]);await touch('touchMove',[{...a,x:180},c]);await touch('touchEnd',[]);await check('rook','multi-touch cancellation')
    await touch('touchStart',[a]);await touch('touchMove',[{...a,x:170}]);await touch('touchCancel',[]);await check('rook','pointer cancellation')
    await touch('touchStart',[a]);await p.setViewportSize({width:844,height:390});await touch('touchEnd',[]);await check('rook','rotation cancellation')
    await cdp.detach()
  }
  await p.keyboard.press('ArrowLeft');await check(wk?'turquoise-07':'vega','keyboard previous')
  await p.keyboard.press('ArrowRight');await check(wk?'vega':'rook','keyboard next')
  await p.locator('#nextVehicle').click()
  const last=await selected()
  await p.reload();await p.waitForSelector('#start:enabled',{timeout:90000});await check(last,'reload persistence')
  await p.locator('#nextVehicle').click();const immediate=await selected();await p.keyboard.press('Enter');assert.equal((await state(p)).mode,'intro');assert.equal((await p.evaluate(()=>qa.selector.active))[0],immediate);result.gestures.push({id:immediate,label:'immediate start during transition',status:'PASS'})
  assert.equal((await state(p)).input.gas,0);assert.equal((await state(p)).input.turn,0)
  assert.deepEqual(errors,[]);await p.close()
  for(const [raw,storage] of [['"bad"',undefined],['{',undefined],['"jett"','quota'],['"jett"','blocked']]){
    const {p,errors}=await open({raw,storage,sound:false})
    assert.equal(await p.evaluate(()=>qa.selector.selected),storage==='quota'?'jett':ids[0])
    await p.locator('#nextVehicle').click();const chosen=await p.evaluate(()=>qa.selector.selected)
    assert.equal(chosen,storage==='quota'?'bishop':'vega')
    await start(p);assert.equal((await p.evaluate(()=>qa.selector.active))[0],chosen)
    result.storage.push({raw,storage,chosen,status:'PASS'});save();assert.deepEqual(errors,[]);await p.close()
  }
}
try{
  const parts=(process.env.PARTS||'matrix,stress,layouts,gestures,lifecycle,live,lower,scenes').split(',')
  for(const [name,fn] of Object.entries({matrix,stress,layouts,gestures,lifecycle,live,lower,scenes}))if(parts.includes(name))await fn()
  save();console.log('PASS selector '+parts.join(','))
}finally{save();await b.close()}
