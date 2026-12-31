// Production browser check. All DeviceOrientationEvent values, permissions,
// screen angles and visibility are simulated, never claimed as device data.
import {chromium,webkit} from 'playwright'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
const URL=process.env.URL||'http://127.0.0.1:4173/desert-rasing/'
const wk=!!process.env.WEBKIT,realistic=process.env.REALISTIC==='1'
const output=process.env.OUTPUT||'qa-output/tilt/'+(wk?'webkit':'chromium')+(realistic?'-realistic':'-arcade')
mkdirSync(output,{recursive:true})
const browser=wk?await webkit.launch():await chromium.launch({executablePath:process.env.CHROMIUM,
 args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
const errors=[],trace=[],layouts=[],negative=[]
const dimensions={width:932,height:430}
async function pageFor(config={}){
 const p=await browser.newPage({viewport:dimensions,hasTouch:true,deviceScaleFactor:1,...(wk?{}:{isMobile:true})})
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await p.addInitScript(({realistic,config})=>{
  localStorage.setItem('dr.assist','false');localStorage.setItem('dr.auto','false');localStorage.setItem('dr.level','1')
  localStorage.setItem('dr.sound','false');localStorage.setItem('dr.realistic',String(realistic))
  if(config.saved)localStorage.setItem('dr.touchMode',JSON.stringify('tilt'))
  if(config.blocked)for(const key of ['getItem','setItem'])Object.defineProperty(Storage.prototype,key,{value(){throw Error('denied')}})
  if(config.insecure)Object.defineProperty(window,'isSecureContext',{configurable:true,value:false})
  const m=window.mockMotion={beta:0,gamma:20,angle:90,legacy:undefined,enabled:!config.absent,calls:[],listeners:new Set(),events:0,target:new EventTarget()}
  const add=window.addEventListener.bind(window),remove=window.removeEventListener.bind(window)
  // Route the subscribed sensor stream to a controlled EventTarget. Otherwise
  // headless Chromium itself emits a genuine event with null values.
  window.addEventListener=function(type,fn,...rest){if(type==='deviceorientation'){m.listeners.add(fn);return m.target.addEventListener(type,fn,...rest)}return add(type,fn,...rest)}
  window.removeEventListener=function(type,fn,...rest){if(type==='deviceorientation'){m.listeners.delete(fn);return m.target.removeEventListener(type,fn,...rest)}return remove(type,fn,...rest)}
  const orientation=new EventTarget()
  Object.defineProperty(orientation,'angle',{get:()=>m.angle})
  Object.defineProperty(screen,'orientation',{configurable:true,value:orientation})
  Object.defineProperty(window,'orientation',{configurable:true,get:()=>m.legacy})
  if(config.absent)Object.defineProperty(window,'DeviceOrientationEvent',{configurable:true,value:undefined})
  else{
   class MotionEvent extends Event {}
   if(!config.noRequest)MotionEvent.requestPermission=()=>{
    m.calls.push({active:navigator.userActivation?.isActive??null,time:performance.now()})
    return Promise.resolve(config.denied?'denied':'granted')
   }
   Object.defineProperty(window,'DeviceOrientationEvent',{configurable:true,value:MotionEvent})
  }
  m.emit=()=>{if(!m.enabled)return;m.events++;m.target.dispatchEvent(Object.assign(new Event('deviceorientation'),{alpha:0,beta:m.beta,gamma:m.gamma}))}
  setInterval(m.emit,30)
 },{realistic,config})
 await p.goto(URL+'?qa')
 await p.waitForSelector('#start:enabled',{timeout:90000})
 return p
}
const act=(p,cmd)=>p.locator('[data-action='+cmd+']').click()
const click=(p,s)=>p.locator(s).click()
const state=p=>p.evaluate(()=>qa.state)
const status=p=>p.evaluate(()=>({mode:document.querySelector('#touch').dataset.steering,phase:qa.state.tilt.phase,
 active:qa.state.tilt.active,notice:document.querySelector('#tiltNotice').textContent,requests:mockMotion.calls.slice(),listeners:mockMotion.listeners.size}))
const waitPhase=async(p,phase)=>{try{await p.waitForFunction(phase=>qa.state.tilt.phase===phase,phase,{timeout:10000})}catch(e){console.error('WAIT PHASE',phase,await status(p),await p.evaluate(()=>({hidden:document.hidden,motion:mockMotion.events,beta:mockMotion.beta,gamma:mockMotion.gamma,angle:screen.orientation.angle,legacy:window.orientation,secure:isSecureContext,selected:localStorage.getItem('dr.touchMode')})));throw e}}
const setMotion=(p,beta,gamma=20)=>p.evaluate(({beta,gamma})=>{mockMotion.beta=beta;mockMotion.gamma=gamma;mockMotion.emit()},{beta,gamma})
const waitRaw=(p,value,tol=.03)=>p.waitForFunction(({value,tol})=>Math.abs(qa.state.input.turn-value)<=tol,{value,tol},{timeout:5000})
const rect=(p,key)=>p.locator('[data-key='+key+']').boundingBox()
async function sample(p,label,checks={}){
 const s=await state(p),t=await status(p)
 if(checks.turn!==undefined)assert.ok(Math.abs(s.input.turn-checks.turn)<(checks.tol??.035),label+' raw '+s.input.turn)
 for(const k of ['gas','brake','drift','nitro'])if(checks[k]!==undefined)assert.equal(s.input[k],checks[k],label+' '+k)
 if(checks.mode!==undefined)assert.equal(t.mode,checks.mode,label+' mode')
 if(checks.listeners!==undefined)assert.equal(t.listeners,checks.listeners,label+' listeners')
 const m=await p.evaluate(()=>({beta:mockMotion.beta,gamma:mockMotion.gamma,angle:mockMotion.angle,legacy:mockMotion.legacy??null}))
 trace.push({label,simulated:m,input:s.input,steer:s.steer,boost:s.boost,physicalDrift:s.drift,v:s.v,time:s.time,phase:t.phase,mode:t.mode,active:t.active,listeners:t.listeners,requests:t.requests.length})
 return s
}
async function layout(p,label,side){
 const l=await p.evaluate(()=>{
  const visible=e=>!e.hidden&&e.getBoundingClientRect().width>0
  const get=k=>{const el=document.querySelector('[data-key='+k+']'),r=el.getBoundingClientRect();return {visible:visible(el),x:r.x,y:r.y,w:r.width,h:r.height}}
  return {mode:document.querySelector('#touch').dataset.steering,side:document.querySelector('#touch').dataset.pedals,viewport:[innerWidth,innerHeight],
    gas:get('gas'),brake:get('brake'),boost:get('boost'),drift:get('drift'),left:get('left'),right:get('right'),wheel:visible(document.querySelector('#wheel')),pause:visible(document.querySelector('#pause')),recover:visible(document.querySelector('#recover'))}
 })
 assert.equal(l.mode,'tilt',label);assert.equal(l.side,side,label)
 assert.ok(l.gas.visible&&l.brake.visible&&l.pause&&l.recover)
 for(const k of ['boost','drift','left','right'])assert.equal(l[k].visible,false)
 assert.equal(l.wheel,false)
 for(const k of ['gas','brake']){
  assert.ok(l[k].w>=44&&l[k].h>=44&&l[k].x>=0&&l[k].x+l[k].w<=l.viewport[0])
  assert.ok(side==='right'?l[k].x>l.viewport[0]*.63:l[k].x+l[k].w<l.viewport[0]*.37,label+' lane clear')
 }
 layouts.push({label,...l})
}
const start=async p=>{await click(p,'#start');await p.evaluate(()=>qa.setGrid())}
const pause=p=>p.evaluate(()=>document.querySelector('#pause').click())
const resume=p=>act(p,'resume')
async function center(p,beta=0){
 await setMotion(p,beta);await act(p,'centerTilt');await waitPhase(p,'centered')
 assert.equal((await status(p)).listeners,0)
}
async function rotate(p,angle,beta,legacy){
 await p.evaluate(({angle,beta,legacy})=>{
  mockMotion.angle=angle;mockMotion.beta=beta;mockMotion.legacy=legacy??undefined
  screen.orientation.dispatchEvent(new Event('change'))
  window.dispatchEvent(new Event('orientationchange'));mockMotion.emit()
 },{angle,beta,legacy})
 await waitPhase(p,'ready')
}
async function mouseDown(p,key){const r=await rect(p,key);const point={x:r.x+r.width*.5,y:r.y+r.height*.5};await p.mouse.move(point.x,point.y);await p.mouse.down();return point}
const move=(p,point,up)=>p.mouse.move(point.x,point.y-up)
const step=(p,seconds,auto=false)=>p.evaluate(({seconds,auto})=>qa.step(seconds,auto),{seconds,auto})
async function chooseTilt(p){await click(p,'#settings');await act(p,'touch-tilt')}
async function fallbackArrow(p,label){
 const t=await status(p);assert.equal(t.mode,'arrows',label);assert.equal(t.listeners,0,label)
 await p.keyboard.down('KeyW');const point=await mouseDown(p,'left')
 await sample(p,label+' working arrows',{turn:-1,gas:1,mode:'arrows',listeners:0})
 await p.mouse.up();await p.keyboard.up('KeyW')
 await sample(p,label+' released',{turn:0,gas:0})
}
try{
 const p=await pageFor()
 assert.equal((await status(p)).requests.length,0);assert.equal((await status(p)).listeners,0)
 await chooseTilt(p);await waitPhase(p,'centered')
 let t=await status(p);assert.equal(t.requests.length,1);assert.notEqual(t.requests[0].active,false);assert.equal(t.listeners,0)
 await act(p,'back');await start(p);await waitPhase(p,'ready')
 await layout(p,'932x430 right pedals','right')
 if(process.env.RECORD==='1'){await p.evaluate(()=>qa.frame(0));await p.screenshot({path:output+'/tilt-right-pedals.jpg',quality:94})}
 await sample(p,'center 90°',{turn:0,mode:'tilt',listeners:1})
 await setMotion(p,2);await waitRaw(p,0,.001);await sample(p,'dead zone +2°',{turn:0})
 await setMotion(p,-28);await waitRaw(p,-1);const before=await sample(p,'left edge lowered 90°',{turn:-1})
 await step(p,.1);const after=await sample(p,'physical response 90°',{turn:-1})
 assert.ok(after.steer<before.steer&&after.steer<-.45)
 await setMotion(p,28);await waitRaw(p,1);await sample(p,'right edge lowered 90°',{turn:1})
 await setMotion(p,0);await waitRaw(p,0,.001)
 // Mode must clear immediately on rotation and recenter on the opposite axes.
 await rotate(p,270,0,-90)
 await sample(p,'center 270° after rotation',{turn:0,mode:'tilt'})
 await setMotion(p,28);await waitRaw(p,-1);await sample(p,'left edge lowered 270°',{turn:-1})
 await setMotion(p,-28);await waitRaw(p,1);await sample(p,'right edge lowered 270°',{turn:1})
 // Simulate conflicting modern iOS angle and documented legacy signed mapping.
 await rotate(p,90,0,-90);await setMotion(p,28);await waitRaw(p,-1);await sample(p,'legacy -90 overrides conflicting screen angle',{turn:-1})
 await setMotion(p,0);await waitRaw(p,0,.001)
 // Gas slide on stationary hit region, separate engage/release thresholds.
 let point=await mouseDown(p,'gas')
 await sample(p,'gas normal',{gas:1,nitro:false});await step(p,.2)
 assert.ok((await state(p)).v>0)
 await move(p,point,20);await sample(p,'gas below engage',{gas:1,nitro:false})
 await move(p,point,28);await sample(p,'gas slide engages Nitro',{gas:1,nitro:true});await step(p,.1)
 assert.equal((await sample(p,'physical Nitro after swipe',{gas:1,nitro:true})).boost,true)
 await move(p,point,16);await sample(p,'gas hysteresis retains Nitro',{gas:1,nitro:true})
 await move(p,point,8);await sample(p,'gas return restores original',{gas:1,nitro:false})
 await move(p,point,30);await p.mouse.up();await sample(p,'release while gas slid',{gas:0,nitro:false})
 // Forward brake slide selects drift, original brake returns on return/down.
 await p.keyboard.down('KeyW');await step(p,1.35);await p.keyboard.up('KeyW')
 assert.ok((await state(p)).v>7)
 point=await mouseDown(p,'brake');await sample(p,'normal brake',{brake:1,drift:false})
 await move(p,point,28);await sample(p,'brake slide forward drift',{brake:0,drift:true})
 await setMotion(p,15);await waitRaw(p,-12.5/25.5,.04);await step(p,.15)
 assert.equal((await sample(p,'physical drift while tilting forward',{brake:0,drift:true})).drift,true)
 await setMotion(p,0);await waitRaw(p,0,.001)
 await move(p,point,16);await sample(p,'drift hysteresis',{brake:0,drift:true})
 await move(p,point,8);await sample(p,'brake restored on return',{brake:1,drift:false})
 await move(p,point,28);await p.mouse.up();await sample(p,'release while brake slid',{brake:0,drift:false})
 // Pause clears sensor/inputs. Center listens only until steady, then stops.
 await setMotion(p,28);await waitRaw(p,-1)
 point=await mouseDown(p,'gas');await move(p,point,30);await pause(p)
 await sample(p,'pause while gas slid',{turn:0,gas:0,nitro:false,listeners:0})
 await p.mouse.up();await center(p,-12);await resume(p);await waitPhase(p,'ready')
 await sample(p,'recenter preserves new neutral',{turn:0,mode:'tilt',listeners:1})
 await setMotion(p,16);await waitRaw(p,-1);await sample(p,'recenter left',{turn:-1})
 await setMotion(p,-12);await waitRaw(p,0,.001)
 // Opposite pedal placement.
 await pause(p);await act(p,'settings');await act(p,'pedals');await act(p,'back');await resume(p);await waitPhase(p,'ready')
 await layout(p,'932x430 left pedals','left')
 // Brake/reverse isolation: restart from parked grid, reverse normally before swipe.
 await pause(p);await act(p,'start');await p.evaluate(()=>qa.setGrid());await waitPhase(p,'ready')
 if(process.env.RECORD==='1'){await p.evaluate(()=>qa.frame(0));await p.screenshot({path:output+'/tilt-left-pedals.jpg',quality:94})}
 await p.keyboard.down('KeyS');await step(p,1.2);await p.keyboard.up('KeyS')
 assert.ok((await state(p)).v<-.3,'reverse actually attained')
 point=await mouseDown(p,'brake');await move(p,point,30)
 await sample(p,'reverse brake slide cannot drift or continue reverse command',{brake:0,drift:false})
 await move(p,point,6);await sample(p,'reverse original action restored',{brake:1,drift:false})
 await p.mouse.up()
 // Real CDP multi-touch dispatch (still simulated), independent keyboard preserved.
 if(!wk){
  const cdp=await p.context().newCDPSession(p),r=await rect(p,'gas'),q={x:r.x+r.width/2,y:r.y+r.height/2,id:1}
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[q]})
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{...q,y:q.y-32}]})
  await sample(p,'CDP touch gas slide',{gas:1,nitro:true})
  await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]})
  await sample(p,'CDP cancel while sliding',{gas:0,nitro:false})
  await cdp.detach()
 }
 // Stale data must clear a held tilt command and expose the old arrows.
 await setMotion(p,16);await waitRaw(p,-1)
 point=await mouseDown(p,'gas');await move(p,point,28);await sample(p,'gas held before sensor stops',{gas:1,nitro:true})
 await p.evaluate(()=>mockMotion.enabled=false);await waitPhase(p,'fallback')
 await sample(p,'stale fallback neutral, gas preserved',{turn:0,gas:1,nitro:false,mode:'arrows',listeners:0})
 await p.mouse.up()
 await fallbackArrow(p,'stale')
 await pause(p);await p.evaluate(()=>{mockMotion.enabled=true;mockMotion.beta=-12})
 await center(p,-12);await resume(p);await waitPhase(p,'ready')
 await setMotion(p,null);await waitPhase(p,'fallback')
 await sample(p,'invalid sample fallback',{turn:0,mode:'arrows',listeners:0})
 await pause(p);await p.evaluate(()=>mockMotion.beta=-12);await center(p,-12);await resume(p);await waitPhase(p,'ready')
 await setMotion(p,16);await waitRaw(p,-1)
 await p.evaluate(()=>dispatchEvent(new Event('blur')))
 await sample(p,'blur clears sensor',{turn:0,gas:0,listeners:0})
 await resume(p);await waitPhase(p,'ready');await setMotion(p,-12);await waitRaw(p,0,.001)
 await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'))})
 await sample(p,'hidden page clears sensor',{turn:0,listeners:0})
 await p.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))})
 // Visibility alone must not restart sensor work while the race is paused.
 assert.equal((await status(p)).listeners,0)
 await resume(p);await waitPhase(p,'ready')
 // One minute accelerated simulation, iPhone-sized viewport, neutral/low
 // angle inputs and periodic throttle. Driver is synthetic, not a race record.
 await pause(p);await act(p,'start');await p.evaluate(()=>qa.setGrid());await waitPhase(p,'ready');await setMotion(p,-12);await waitRaw(p,0,.001)
 const begin=(await state(p)).time
 for(let i=0;i<60;i++){
  // Use manual tilt/pedals, not the QA autopilot. Sample real nonzero
  // steering to both sides, as well as neutral, before each simulated second.
  const delta=[0,5,-5,9,-9,0][i%6]
  const goal=-Math.sign(delta)*Math.max(0,(Math.abs(delta)-2.5)/25.5)
  await setMotion(p,-12+delta);await waitRaw(p,goal,.04)
  if(i%10<7)await p.keyboard.down('KeyW');else await p.keyboard.up('KeyW')
  await step(p,1)
  const s=await state(p)
  assert.ok(Number.isFinite(s.v)&&Math.abs(s.input.turn)<=1&&s.tilt.active)
  if(i%10===9)await sample(p,'60 s smoke tick '+(i+1),{turn:goal,tol:.06,listeners:1,mode:'tilt'})
 }
 await p.keyboard.up('KeyW')
 const end=await sample(p,'60 s simulated manual input smoke',{mode:'tilt',listeners:1})
 assert.ok(end.time-begin>=59.99)
 if(process.env.RECORD==='1'){await p.evaluate(()=>qa.frame(0));await p.screenshot({path:output+'/tilt-phone.jpg',quality:94})}
 await pause(p);await act(p,'settings');await act(p,'touch-wheel');await act(p,'back');await resume(p)
 await sample(p,'wheel mode retains keyboard and stops sensor',{turn:0,mode:'wheel',listeners:0})
 assert.equal((await status(p)).requests.length,1,'granted permission not repeatedly requested')
 assert.deepEqual(await p.evaluate(()=>Object.keys(localStorage).filter(k=>/motion|beta|gamma|neutral|sensor|angle/i.test(k))),[])
 await p.close()
 for(const config of [{absent:true},{denied:true},{insecure:true},{noRequest:true},{saved:true},{untrusted:true},{blocked:true}]){
  const q=await pageFor(config)
  assert.equal((await status(q)).requests.length,0,'no prompt at load')
  assert.equal((await status(q)).listeners,0,'no listener at load')
  if(config.untrusted){
   await q.evaluate(()=>{document.querySelector('#settings').click();document.querySelector('[data-action=touch-tilt]').click()});await waitPhase(q,'fallback')
   assert.equal((await status(q)).requests.length,0);assert.equal((await status(q)).listeners,0)
   await act(q,'centerTilt');await waitPhase(q,'centered');await act(q,'back')
  }else if(!config.saved){await chooseTilt(q);await waitPhase(q,config.noRequest||config.blocked?'centered':'fallback');await act(q,'back')}
  const working=config.noRequest||config.saved||config.untrusted||config.blocked
  await start(q);await waitPhase(q,working?'ready':'fallback')
  const s=await status(q)
  if(working){
   assert.equal(s.requests.length,config.noRequest?0:1)
   assert.equal(s.listeners,1);assert.equal(s.mode,'tilt')
   await pause(q);assert.equal((await status(q)).listeners,0)
  }else{
   assert.equal(s.requests.length,config.denied?1:0)
   assert.equal(s.listeners,0);await fallbackArrow(q,config.denied?'denied':config.absent?'absent API':'insecure origin')
  }
  negative.push({config,...s})
  await q.close()
 }
 assert.deepEqual(errors,[])
 writeFileSync(output+'/trace.json',JSON.stringify({browser:browser.version(),simulated:true,realistic,viewport:dimensions,trace,layouts,negative,errors},null,2))
 console.log('PASS',JSON.stringify({browser:browser.version(),realistic,samples:trace.length,layouts:layouts.length,negative:negative.map(x=>({config:x.config,phase:x.phase,requests:x.requests.length,listeners:x.listeners})),errors}))
}finally{writeFileSync(output+'/partial-trace.json',JSON.stringify({trace,layouts,negative,errors},null,2));await browser.close()}
