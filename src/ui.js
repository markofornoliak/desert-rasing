export const $=s=>document.querySelector(s)
const icons={
  sound:'<path d="M3 9h4l5-4v14l-5-4H3z M16 8q4 4 0 8m3-11q7 7 0 14"/>',
  muted:'<path d="M3 9h4l5-4v14l-5-4H3z M16 9l6 6m-6 0 6-6"/>',
  gear:'<path d="m9 4 1-2h4l1 2 2 1 2-.3 2 3.4-1.6 2 .3 2.4 1.6 1.9-2 3.6-2.6-.3-1.7 1-1 3h-4l-1-3-1.8-1-2.6.3-2-3.6 1.7-1.9.2-2.4-1.6-2 2-3.4L7 5z"/><circle cx="12" cy="12" r="3.3"/>',
  gamepad:'<path d="M9 6h6l2-1c3 0 4 3 5 9s-2 6-6 2H8c-4 4-7 4-6-2s2-9 5-9zM6 11h4m-2-2v4m7-1h.1m2.8-2.3h.1"/>',
  flag:'<path d="M3 22 7 4c5-4 9 4 15 0l-2 10c-6 4-10-4-15 0"/><path fill="currentColor" stroke="none" d="M7 4h5l-1 5-5-1zm5 6 4 1-1 5-4-2zm5-5h5l-1 5h-5z"/>',
  pause:'<path d="M8 5v14m8-14v14" stroke-width="4"/>',
  reset:'<path d="M3 5v6h6M3 11a9 9 0 1 1 2 7"/>',
  left:'<path d="M16 5 9 12l7 7" stroke-width="3"/>',
  right:'<path d="m8 5 7 7-7 7" stroke-width="3"/>',
  gas:'<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M10 6v12m4-12v12"/>',
  brake:'<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M6 9v6m4-6v6m4-6v6m4-6v6"/>',
  bolt:'<path fill="currentColor" stroke="none" d="M14 0 2 14h8l-1 10 13-15h-9z"/>'
}
export const svg=k=>'<svg width="24" height="24" viewBox="0 0 24 24" fill="none" style="fill:none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[k]+'</svg>'
for(const el of document.querySelectorAll('[data-icon]'))el.innerHTML=svg(el.dataset.icon)+el.innerHTML
import {line,abs,sample,steering,branches,cutAt,branchDistance} from './course.js'
import {read,store} from './preferences.js'
import {MODELS,modelIndex,cycleModel,swipeDirection} from './vehicle-selection.js'
import {relativeWheel} from './wheel.js'
import {pedalSlide,slideCommands} from './tilt.js'
import {tiltDevice} from './tilt-device.js'
const coarse=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0
export const options={haptics:read('haptics',!matchMedia('(prefers-reduced-motion: reduce)').matches),sound:read('sound',true),level:read('level',coarse?1:2),auto:read('auto',true),
  touchMode:read('touchMode','arrows'),pedals:read('pedals','right'),realistic:read('realistic',false),stats:read('stats',false),assist:read('assist',true),shake:read('shake',!matchMedia('(prefers-reduced-motion: reduce)').matches)}
export function input(actions){
  document.body.classList.toggle('touch',coarse)
  const bound={ArrowUp:'gas',KeyW:'gas',ArrowDown:'brake',KeyS:'brake',KeyA:'left',ArrowLeft:'left',ArrowRight:'right',KeyD:'right',Space:'drift',ShiftRight:'boost',ShiftLeft:'boost',KeyN:'boost'}
  // Each keyboard code (string) and pointer ID (number) owns its hold independently.
  const held=new Map(),pressed=new Set(),captures=new Map(),slides=new Map()
  const buttons=[...document.querySelectorAll('#touch button')]
  const touch=$('#touch'),wheel=$('#wheel'),rim=$('#wheel-rim'),wheelState=relativeWheel()
  const zone=$('#touch .left'),left=zone.querySelector('[data-key=left]'),right=zone.querySelector('[data-key=right]')
  const notice=$('#tiltNotice'),boostButton=touch.querySelector('[data-key=boost]'),driftButton=touch.querySelector('[data-key=drift]')
  const tilt=tiltDevice(()=>{renderTouch();actions.tiltChanged?.()})
  let midpoint=0,landscape=innerWidth>innerHeight,wheelOwner=null,wheelBounds=null,effective='arrows'
  function updateWheel(){
    const degrees=wheelState.angle*180/Math.PI
    const transform='rotate('+degrees+' 60 60)'
    if(rim.getAttribute('transform')!==transform)rim.setAttribute('transform',transform)
    const value=String(Math.round(wheelState.turn*100))
    if(wheel.getAttribute('aria-valuenow')!==value)wheel.setAttribute('aria-valuenow',value)
  }
  function clearWheel(){wheelOwner=null;wheelState.clear();updateWheel()}
  function refresh(){
    pressed.clear()
    for(const key of held.values())pressed.add(key)
    for(const b of buttons){
      b.classList.toggle('down',pressed.has(b.dataset.key))
      b.classList.toggle('slid',[...slides.values()].some(s=>s.key===b.dataset.key&&s.active))
    }
  }
  function release(e){
    if(e.pointerId!==undefined){
      // A late lostpointercapture from a previous owner must not clear a
      // different hold, including a pedal or a second steering finger.
      const owner=captures.get(e.pointerId)
      if(owner!==e.currentTarget||e.type==='lostpointercapture'&&e.target!==owner)return
      captures.delete(e.pointerId)
      slides.delete(e.pointerId)
      if(owner===wheel&&wheelOwner===e.pointerId)clearWheel()
    }
    if(held.delete(e.pointerId??e.code))refresh()
  }
  function clearPointers(){
    const active=[...captures]
    captures.clear();slides.clear();clearWheel()
    for(const [id,owner] of active){
      held.delete(id)
      if(owner.hasPointerCapture(id))owner.releasePointerCapture(id)
    }
  }
  function measure(){
    const a=left.getBoundingClientRect(),b=right.getBoundingClientRect()
    midpoint=(a.left+a.right+b.left+b.right)*.25
  }
  function measureWheel(){
    const r=wheel.getBoundingClientRect()
    const bounds={x:r.left+r.width*.5,y:r.top+r.height*.5,r:Math.min(r.width,r.height)*.5}
    if(wheelBounds&&(bounds.x!==wheelBounds.x||bounds.y!==wheelBounds.y||bounds.r!==wheelBounds.r))wheelState.reanchor()
    wheelBounds=bounds
  }
  function renderTouch(){
    const next=options.touchMode==='tilt'?(tilt.ready?'tilt':'arrows'):options.touchMode
    if(next!==effective){
      // A sensor failure must not steal an independent pedal. Release only
      // steering pointers and the effect buttons that are about to disappear.
      for(const [id,owner] of [...captures]){
        if(owner!==zone&&owner!==wheel&&owner!==boostButton&&owner!==driftButton)continue
        captures.delete(id);held.delete(id)
        if(owner.hasPointerCapture(id))owner.releasePointerCapture(id)
      }
      slides.clear();clearWheel();wheelBounds=null
    }
    effective=next
    const isWheel=effective==='wheel',isTilt=effective==='tilt'
    touch.dataset.pedals=options.pedals;touch.dataset.steering=effective
    zone.hidden=isTilt
    left.hidden=right.hidden=isWheel||isTilt;wheel.hidden=!isWheel
    boostButton.hidden=driftButton.hidden=isTilt
    const text=options.touchMode==='tilt'?tilt.status.message:''
    notice.hidden=!text
    if(notice.textContent!==text)notice.textContent=text
    refresh()
  }
  function layout(){
    clearPointers()
    if(options.touchMode!=='tilt')tilt.stop()
    renderTouch()
  }
  function direction(x,prior){
    // WebKit can quantize pointer coordinates to whole CSS pixels. Compare
    // with the nearest representable midpoint for those events; fractional
    // coordinates still use the exact geometric midpoint.
    const center=Number.isInteger(x)?Math.round(midpoint):midpoint
    return x<center?'left':x>center?'right':prior
  }
  function capture(e,owner,key){
    e.preventDefault()
    if(!actions.driving()||captures.has(e.pointerId))return false
    // Capture belongs to the individual pointer, not to one global thumb.
    // Midpoint starts have ownership but no pressed key until they move.
    captures.set(e.pointerId,owner)
    try{owner.setPointerCapture(e.pointerId)}
    catch{captures.delete(e.pointerId);return false}
    if(key)held.set(e.pointerId,key)
    refresh();return true
  }
  zone.onpointerdown=e=>{
    if(effective!=='arrows'||!actions.driving())return
    measure()
    capture(e,zone,direction(e.clientX))
  }
  zone.onpointermove=e=>{
    if(captures.get(e.pointerId)!==zone||!actions.driving())return
    // Some engines deliver the next move before lostpointercapture bubbles.
    // Never steer from a pointer whose capture has already been released.
    if(!zone.hasPointerCapture(e.pointerId)){release(e);return}
    e.preventDefault()
    const prior=held.get(e.pointerId),next=direction(e.clientX,prior)
    if(next===prior)return
    if(next)held.set(e.pointerId,next)
    else held.delete(e.pointerId)
    refresh()
  }
  zone.onlostpointercapture=zone.onpointerup=zone.onpointercancel=release
  wheel.onpointerdown=e=>{
    if(effective!=='wheel'||!actions.driving()||wheelOwner!==null)return
    measureWheel()
    const {x,y,r}=wheelBounds,dx=e.clientX-x,dy=e.clientY-y
    if(Math.hypot(dx,dy)>r||!capture(e,wheel))return
    wheelOwner=e.pointerId;wheelState.begin(dx,dy,r*.24);updateWheel()
  }
  wheel.onpointermove=e=>{
    if(wheelOwner!==e.pointerId||captures.get(e.pointerId)!==wheel||!actions.driving())return
    if(!wheel.hasPointerCapture(e.pointerId)){release(e);return}
    e.preventDefault()
    const {x,y,r}=wheelBounds
    wheelState.move(e.clientX-x,e.clientY-y,r*.24);updateWheel()
  }
  wheel.onlostpointercapture=wheel.onpointerup=wheel.onpointercancel=release
  for(const b of buttons){
    if(zone.contains(b))continue
    b.onpointerdown=e=>{
      if(!capture(e,b,b.dataset.key))return
      if(effective==='tilt'&&(b.dataset.key==='gas'||b.dataset.key==='brake'))
        slides.set(e.pointerId,{key:b.dataset.key,y:e.clientY,active:false})
    }
    b.onpointermove=e=>{
      const slide=slides.get(e.pointerId)
      if(!slide||captures.get(e.pointerId)!==b||effective!=='tilt'||!actions.driving())return
      if(!b.hasPointerCapture(e.pointerId)){release(e);return}
      e.preventDefault()
      const next=pedalSlide(slide.y,e.clientY,slide.active)
      if(next!==slide.active){slide.active=next;refresh()}
    }
    b.onlostpointercapture=b.onpointerup=b.onpointercancel=release
  }
  const relayout=()=>{
    const next=innerWidth>innerHeight
    if(next!==landscape){landscape=next;clearPointers();refresh()}
    // Only on layout changes or initial contact; pointermove never reads layout.
    if([...captures.values()].includes(zone))measure()
    if(wheelOwner!==null)measureWheel()
    tilt.orientation()
  }
  addEventListener('resize',relayout)
  window.visualViewport?.addEventListener('resize',relayout)
  addEventListener('orientationchange',()=>{clearPointers();refresh();if(options.touchMode==='tilt')tilt.reorient()})
  window.screen?.orientation?.addEventListener?.('change',()=>{clearPointers();refresh();if(options.touchMode==='tilt')tilt.reorient()})
  if(typeof ResizeObserver==='function'){const observer=new ResizeObserver(relayout);observer.observe(zone);observer.observe(wheel)}
  layout()
  window.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return
    if(e.code in bound&&actions.driving()){
      e.preventDefault()
      if(!held.has(e.code)){held.set(e.code,bound[e.code]);refresh()}
    }
    if(e.repeat)return
    if(actions.menu()){
      if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
        e.preventDefault();actions.cycleVehicle?.(e.code==='ArrowLeft'?-1:1);return
      }
      if(e.code==='Enter'&&(document.activeElement===document.body||document.activeElement?.closest('#vehicleSelector'))){
        e.preventDefault();actions.start(e);return
      }
    }
    if(e.code==='Escape'||e.code==='KeyP'){e.preventDefault();actions.escape(e)}
    if(e.code==='KeyR'&&actions.driving())actions.recover()
    if(e.code==='Enter'&&actions.menu()&&document.activeElement===document.body)actions.start(e)
  })
  window.addEventListener('keyup',release)
  for(const k of ['contextmenu','gesturestart','gesturechange','gestureend'])document.addEventListener(k,e=>e.preventDefault(),{passive:false})
  return {
    clear(){clearPointers();held.clear();tilt.suspend();refresh()},layout,
    activateTilt(event){if(options.touchMode==='tilt')tilt.activate(event)},
    centerTilt(event){if(options.touchMode==='tilt')tilt.activate(event,{center:true,preview:true})},
    tiltStatus:()=>tilt.status,
    get(p){
      const digital=Number(pressed.has('right'))-Number(pressed.has('left'))
      const t=effective==='tilt'?tilt.turn:wheelState.turn
      const turn=Math.max(-1,Math.min(1,digital+t))
      // Untouched default path; gesture state is only allocated in active Tilt.
      let brake=pressed.has('brake'),drift=pressed.has('drift'),nitro=pressed.has('boost')
      if(effective==='tilt'&&slides.size){
        let gasSlide=false,brakeSlide=false
        for(const [id,s] of slides)if(s.active&&captures.has(id)){
          if(s.key==='gas')gasSlide=true
          if(s.key==='brake')brakeSlide=true
        }
        const slide=slideCommands({gasSlide,brakeSlide,forward:p.v})
        nitro||=slide.nitro;drift||=slide.drift
        if(!slide.brake){
          // A different brake pointer/key still owns its ordinary brake.
          brake=[...held].some(([id,key])=>key==='brake'&&!slides.get(id)?.active)
        }
      }
      return {turn:steering(p,turn,drift,options.assist),gas:+(pressed.has('gas')||coarse&&nitro&&!brake),brake:+brake,drift,nitro}
    }
  }
}
// Main-menu controls only. One captured gesture can select at most once;
// a second contact cancels it. New pointerdown clears click suppression, so
// tapping Start immediately after a swipe is never delayed.
export function vehicleSelector(actions){
  const menu=$('#menu'),root=$('#vehicleSelector'),label=$('#vehicleName'),index=$('#vehicleIndex')
  const previous=$('#prevVehicle'),next=$('#nextVehicle')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  let active=null,suppressed=null,animation=null,enabled=false
  function cancel(){
    const id=active?.id
    active=null;suppressed=null
    if(id!==undefined&&menu.hasPointerCapture(id))menu.releasePointerCapture(id)
    animation?.cancel();animation=null
  }
  function change(direction){
    if(!enabled||!actions.menu())return
    actions.select(cycleModel(actions.selected(),direction))
  }
  function render(id,animate=false){
    const i=modelIndex(id)
    label.textContent=MODELS[i].name;index.textContent=String(i+1).padStart(2,'0')+' / '+String(MODELS.length).padStart(2,'0')
    root.dataset.model=MODELS[i].id
    animation?.cancel();animation=null
    if(animate&&!reduced.matches&&typeof label.animate==='function'){
      animation=label.animate([{opacity:.55,transform:'translateY(3px)'},{opacity:1,transform:'none'}],{duration:180,easing:'ease-out'})
    }
  }
  function enable(){enabled=true;previous.disabled=next.disabled=false}
  previous.addEventListener('click',()=>change(-1))
  next.addEventListener('click',()=>change(1))
  menu.addEventListener('pointerdown',e=>{
    if(!enabled||!actions.menu())return
    suppressed=null
    if(active){cancel();return}
    if(e.button!==0||e.isPrimary===false||e.target.closest('button'))return
    active={id:e.pointerId,x:e.clientX,y:e.clientY}
    try{menu.setPointerCapture(e.pointerId)}catch{active=null}
  })
  menu.addEventListener('pointermove',e=>{
    if(active?.id!==e.pointerId)return
    if(Math.abs(e.clientY-active.y)>24&&Math.abs(e.clientY-active.y)>Math.abs(e.clientX-active.x)*1.1){cancel();return}
    if(Math.abs(e.clientX-active.x)>10)e.preventDefault()
  },{passive:false})
  menu.addEventListener('pointerup',e=>{
    if(active?.id!==e.pointerId)return
    const a=active;active=null
    if(menu.hasPointerCapture(e.pointerId))menu.releasePointerCapture(e.pointerId)
    if(!actions.menu())return
    const direction=swipeDirection(e.clientX-a.x,e.clientY-a.y)
    if(direction){
      suppressed={id:e.pointerId,at:e.timeStamp,x:e.clientX,y:e.clientY}
      e.preventDefault();change(direction)
    }
  })
  menu.addEventListener('pointercancel',e=>{if(active?.id===e.pointerId)cancel()})
  menu.addEventListener('lostpointercapture',e=>{if(active?.id===e.pointerId)cancel()})
  menu.addEventListener('click',e=>{
    // Chrome supplies a click pointer ID; older WebKit supplies only mouse
    // coordinates. Suppress only the release click, not a fresh pointerdown,
    // keyboard activation or synthetic click from a different event.
    if(!suppressed||!e.detail)return
    const s=suppressed
    if(e.timeStamp-s.at<200&&(e.pointerId===s.id||Math.hypot(e.clientX-s.x,e.clientY-s.y)<5)){
      e.preventDefault();e.stopImmediatePropagation();suppressed=null
    }
  },true)
  addEventListener('blur',cancel)
  addEventListener('resize',cancel)
  addEventListener('orientationchange',cancel)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel()})
  render(actions.selected())
  return {render,enable,cancel,change}
}

export function clock(t){
  return String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t%60)).padStart(2,'0')+'.'+String(Math.floor(t*1000)%1000).padStart(3,'0')
}
// Keep the circuit static and move just six SVG markers per HUD refresh.
const map=$('#map')
const tx=x=>185+(x-225)*.5,tz=z=>185+(z+21)*.5
const coord=p=>tx(p.x).toFixed(2)+' '+tz(p.z).toFixed(2)
const route='M'+line.map(coord).join('L')+'Z'
let drawing='<path fill="none" stroke="#281812" stroke-opacity=".64" stroke-width="20" d="'+route+'"/>'+
  '<path fill="none" stroke="#fff5e0" stroke-opacity=".86" stroke-width="9" d="'+route+'"/>'
for(const [start,end] of branches){
  const cut=[]
  for(let d=start;d<end;d+=3)cut.push(coord(sample(d,cutAt(d))))
  drawing+='<path fill="none" stroke="#50ffe3" stroke-width="4" d="M'+cut.join('L')+'"/>'
}
drawing+='<rect fill="#ff5b1d" x="'+(tx(0)-15)+'" y="'+(tz(0)-6)+'" width="30" height="12"/>'
for(let i=5;i>=0;i--){
  const mark=i?'<circle r="8" fill="#ff7029"/>':'<path d="M0 -21L15 14L0 8L-15 14Z" fill="#4cffe8"/>'
  drawing+='<g stroke="#2c170e" stroke-width="4">'+mark+'</g>'
}
map.innerHTML=drawing
const markers=Array.from(map.querySelectorAll('g')).reverse()
const speed=$('#speed'),pos=$('#pos'),gear=$('#gear'),lap=$('#lap'),clockEl=$('#timer'),count=$('#count')
let prev='',updateAt=-1
function write(el,s){if(el.textContent!==String(s))el.textContent=s}
export function hud(race,wait,t){
  const c=race.player
  const n=wait>3?'':wait>0?Math.ceil(wait):wait>-.73?'GO!':''
  if(n!==prev){
    prev=n;count.textContent=n
    count.classList.remove('pulse')
    void count.offsetWidth
    if(n!=='')count.classList.add('pulse')
    count.style.color=n==='GO!'?'#58ffde':'#fff4dd'
  }
  if(t>updateAt||t===0){
    updateAt=t+.042
    write(speed,Math.round(abs(c.v)*3.6))
    write(pos,c.position);write(lap,Math.min(3,c.laps.length+1));write(gear,c.v<-.3?'R':c.gear)
    write(clockEl,clock(race.time))
    write($('#bestlap'),c.laps.length?'BEST  '+clock(Math.min(...c.laps)):'')
    const last=c.laps.length&&race.time-c.last<2.1
    write($('#toast'),wait>-.73?'':c.wrong>.6?'Wrong way':c.ghost>0?'Recovered':last?'Lap '+c.laps.length+'   '+clock(c.laps.at(-1)):c.air>.22?'Airborne':c.drift?'Drift  +  Nitro':c.nitroLock?(c.nitro<.03?'Recharging':'Release Nitro'):c.off?'Off track':c.loc.side>11&&branchDistance(c.loc)<5.5?'Shortcut':'')
    const bar=$('#revs i')
    bar.style.transform='scaleX('+c.rpm/8000+')';bar.style.background=c.rpm>6550?'#ff5922':''
    $('#tank i').style.transform='scaleX('+c.nitro+')'
    for(const v of race.cars){
      const xy='translate('+coord(v)+')'
      markers[v.id].setAttribute('transform',v.id?xy:xy+' rotate('+(v.yaw*180/Math.PI).toFixed(2)+')')
    }
  }
}

export function panels(actions){
  const overlay=$('#overlay'),dialog=$('#dialog')
  const sound=()=>{$('#sound').innerHTML=svg(options.sound?'sound':'muted');$('#sound').setAttribute('aria-pressed',String(options.sound))}
  sound()
  function close(){overlay.hidden=true;actions.closed();dialog.replaceChildren()}
  function button(label,command,cls='link'){return '<button class="'+cls+'" data-action="'+command+'">'+label+'</button>'}
  function show(title,contents,initialize){
    $('#heading').textContent=title
    dialog.innerHTML=contents
    initialize?.()
    overlay.hidden=false
    dialog.querySelector('button')?.focus({preventScroll:true})
    $('.box').scrollTop=0
  }
  function paused(){
    show('Race paused',button('Resume','resume','primary')+'<div class="actions">'+button('Restart','start','')+button('Settings','settings','')+button('Controls','controls','')+'</div>'+tiltRow()+button('Main menu','home'),refreshTilt)
  }
  function tiltRow(){
    return '<div class="row tiltCenter" data-tilt-row hidden><span data-tilt-status></span>'+button('Center','centerTilt','option touchChoice')+'</div>'
  }
  function refreshTilt(){
    for(const row of dialog.querySelectorAll('[data-tilt-row]')){
      row.hidden=options.touchMode!=='tilt'
      write(row.querySelector('[data-tilt-status]'),actions.tiltStatus?.().message||'Tilt ready')
    }
    for(const b of dialog.querySelectorAll('[data-touch-mode]')){
      const selected=b.dataset.touchMode===options.touchMode
      b.classList.toggle('active',selected);b.setAttribute('aria-pressed',String(selected))
    }
  }
  function settings(){
    const row=(name,key,cls='option')=>'<div class="row">'+name+button('',key,cls)+'</div>'
    const levels=['Low','Medium','High','Ultra'].map((l,i)=>button(l,'level'+i,'')).join('')
    const drive=row(actions.paused()?'Next race':'Driving mode','realistic','option modeChoice')
    const steeringChoices='<div class="row touchRow">Touch steering<div class="touchChoices">'+['Arrows','Wheel','Tilt'].map(name=>'<button data-action="touch-'+name.toLowerCase()+'" data-touch-mode="'+name.toLowerCase()+'">'+name+'</button>').join('')+'</div></div>'
    show('Settings',drive+row('Auto graphics','auto')+'<div class="levels">'+levels+'</div>'+steeringChoices+tiltRow()+row('Pedals','pedals','option touchChoice')+row('Steering assist','assist')+row('Camera shake','shake')+row('Vibration','haptics')+row('Audio','sound')+row('Performance display','stats')+button('Done','back','primary'),refreshSettings)
  }
  function refreshSettings(){
    // Keep the focused control and scroll position, including on async Ultra fallback.
    for(const b of dialog.querySelectorAll('.option')){
      const key=b.dataset.action,on=options[key]
      if(key==='centerTilt')continue
      const choice=key==='pedals'
      write(b,choice?(on[0].toUpperCase()+on.slice(1)):key==='realistic'?(on?'Realistic':'Arcade'):(on?'On':'Off'))
      b.classList.toggle('active',choice||key==='realistic'||on)
    }
    dialog.querySelectorAll('.levels button').forEach((b,i)=>b.classList.toggle('active',!options.auto&&options.level===i))
    refreshTilt()
  }
  function controls(){
    show('Controls',[['Steer','← →   /   A D'],['Accelerate','↑   /   W'],['Brake & reverse','↓   /   S'],['Drift','Space + steer'],['Nitro','Shift   /   N'],['Recover','R'],['Pause','Esc   /   P']].map(([a,b])=>'<div class="row">'+a+'<span>'+b+'</span></div>').join('')+'<p class="sub">Hold the accelerator on your selected side. Wheel: drag around the rim. Tilt: lower an edge to steer, slide gas up for Nitro or brake up for Drift while moving forward. Steer between the flags, drift to refill nitro and hold Nitro to boost on touchscreens. Teal posts mark shortcuts. Tap ↻ to recover.</p>'+button('Back','back','primary'))
  }
  function results(r){
    const key=r.realistic?'bestRealistic':'best'
    const c=r.player,newBest=store(key,c.finish)
    const ranking=r.cars.slice().sort((a,b)=>a.position-b.position)
    show(c.position===1?'Victory':'Finish   '+c.position+' / 6','<div class="row">'+(r.realistic?'Realistic':'Arcade')+' time<span class="best">'+clock(c.finish)+(newBest?' · New best':'')+'</span></div>'+
      ranking.map(q=>'<div class="split '+(!q.id?'best':'')+'">'+q.position+'  /  '+q.t.name+(actions.modelLabel?.(q.id)||'')+'<span>'+(q.finish?clock(q.finish):'Racing')+'</span></div>').join('')+
      '<p class="sub">'+c.laps.map((v,i)=>'L'+(i+1)+'  '+clock(v)).join('  ·  ')+'</p>'+button('Race again','start','primary')+button('Main menu','home'))
  }
  function toggle(key){
    options[key]=key==='pedals'?(options[key]==='right'?'left':'right'):!options[key]
    store(key,options[key]);actions.changed(key);sound()
  }
  $('#start').onclick=actions.start
  $('#pause').onclick=actions.pause
  $('#recover').onclick=actions.recover
  $('#controls').onclick=controls
  $('#settings').onclick=settings
  $('#sound').onclick=()=>toggle('sound')
  const back=()=>{if(actions.paused())paused();else close()}
  dialog.onclick=e=>{
    const cmd=e.target.closest('button')?.dataset.action
    if(!cmd)return
    if(cmd==='settings')settings()
    else if(cmd==='controls')controls()
    else if(cmd==='back')back()
    else if(cmd==='start'||cmd==='home'||cmd==='resume'){close();actions[cmd](e)}
    else if(cmd==='centerTilt'){actions.centerTilt(e);refreshTilt()}
    else if(['touch-arrows','touch-wheel','touch-tilt'].includes(cmd)){
      options.touchMode=cmd.slice(6);store('touchMode',options.touchMode);actions.changed('touchMode',e);refreshSettings()
    }
    else{
      if(cmd.startsWith('level')){
        options.level=+cmd.at(-1);options.auto=false
        store('auto',false);store('level',options.level);actions.changed('level')
      }else toggle(cmd)
      refreshSettings()
    }
  }
  return {close,paused,results,back,refreshSettings,refreshTilt,visible:()=>!overlay.hidden,submenu:()=>['Settings','Controls'].includes($('#heading').textContent)}
}
