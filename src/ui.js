import {rng} from './course.js'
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
const r=rng(14),grain=document.createElement('canvas')
grain.width=540;grain.height=410
const g=grain.getContext('2d')
g.fillRect(0,0,540,410);g.globalCompositeOperation='destination-out'
for(let i=0;i<9800;i++){
  const n=r()**5*3
  g.globalAlpha=r()*.89
  const x=r()*540,y=r()*410
  g.fillRect(x,y,1+r()*n*1.52,1+n)
  if(i%121===0)g.fillRect(x,y,11+r()*20,1)
}
document.documentElement.style.setProperty('--grain','url('+grain.toDataURL()+')')

import {line,abs,sample,steering,branches,cutAt,branchDistance} from './course.js'
export function store(name,v){
  try{localStorage.setItem('dr.'+name,JSON.stringify(v))}catch{}
}
export function read(name,fallback){
  try{return JSON.parse(localStorage.getItem('dr.'+name))??fallback}catch{return fallback}
}
const coarse=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0
export const options={sound:read('sound',true),level:read('level',coarse?1:2),auto:read('auto',true),
  stats:read('stats',false),assist:read('assist',true),shake:read('shake',!matchMedia('(prefers-reduced-motion: reduce)').matches)}
export function input(actions){
  document.body.classList.toggle('touch',coarse)
  const pressed=new Set(),pointers=new Map(),bound={ArrowUp:'gas',KeyW:'gas',ArrowDown:'brake',KeyS:'brake',KeyA:'left',ArrowLeft:'left',ArrowRight:'right',KeyD:'right',Space:'drift',ShiftRight:'boost',ShiftLeft:'boost',KeyN:'boost'}
  const buttons=[...document.querySelectorAll('#touch button')]
  function refresh(){
    for(const b of buttons)b.classList.toggle('down',pressed.has(b.dataset.key))
  }
  function release(e){
    const key=pointers.get(e.pointerId)
    pointers.delete(e.pointerId)
    if(!Array.from(pointers.values()).includes(key))pressed.delete(key)
    refresh()
  }
  for(const b of buttons){
    b.onpointerdown=e=>{
      e.preventDefault()
      const key=b.dataset.key
      pointers.set(e.pointerId,key);pressed.add(key);refresh()
      b.setPointerCapture(e.pointerId)
    }
    b.onlostpointercapture=b.onpointerup=b.onpointercancel=release
  }
  window.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return
    if(e.code in bound&&actions.driving()){
      e.preventDefault();pressed.add(bound[e.code])
    }
    if(e.repeat)return
    if(e.code==='Escape'||e.code==='KeyP'){e.preventDefault();actions.escape()}
    if(e.code==='KeyR'&&actions.driving())actions.recover()
    if(e.code==='Enter'&&actions.menu()&&document.activeElement===document.body)actions.start()
  })
  window.addEventListener('keyup',e=>pressed.delete(bound[e.code]))
  for(const k of ['contextmenu','gesturestart','gesturechange','gestureend'])document.addEventListener(k,e=>e.preventDefault(),{passive:false})
  return {
    clear(){pressed.clear();pointers.clear();refresh()},
    get(p){
      const turn=Number(pressed.has('right'))-Number(pressed.has('left'))
      return {turn:steering(p,turn,pressed.has('drift'),options.assist),gas:+(pressed.has('gas')||coarse&&pressed.has('boost')&&!pressed.has('brake')),brake:+pressed.has('brake'),drift:pressed.has('drift'),nitro:pressed.has('boost')}
    }
  }
}
export function clock(t){
  return String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t%60)).padStart(2,'0')+'.'+String(Math.floor(t*1000)%1000).padStart(3,'0')
}
const background=document.createElement('canvas')
background.width=background.height=370
const diagram=background.getContext('2d')
const tx=x=>185+(x-225)*.5,tz=z=>185+(z+21)*.5
diagram.beginPath()
for(const p of line)diagram.lineTo(tx(p.x),tz(p.z))
diagram.closePath()
diagram.strokeStyle='#281812a3';diagram.lineWidth=20;diagram.stroke()
diagram.strokeStyle='#fff5e0dc';diagram.lineWidth=9;diagram.stroke()
for(const [start,end] of branches){
  diagram.beginPath()
  for(let d=start;d<end;d+=3){
    const p=sample(d,cutAt(d))
    diagram.lineTo(tx(p.x),tz(p.z))
  }
  diagram.strokeStyle='#50ffe3';diagram.lineWidth=4;diagram.stroke()
}
diagram.fillStyle='#ff5b1d';diagram.fillRect(tx(0)-15,tz(0)-6,30,12)
const map=$('#map').getContext('2d'),speed=$('#speed'),pos=$('#pos'),gear=$('#gear'),lap=$('#lap'),clockEl=$('#timer'),count=$('#count')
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
    write($('#toast'),wait>-.73?'':c.wrong>.6?'Wrong way':c.ghost>0?'Recovered':last?'Lap '+c.laps.length+'   '+clock(c.laps.at(-1)):c.air>.22?'Airborne':c.drift?'Drift  +  Nitro':c.off?'Off track':c.loc.side>11&&branchDistance(c.loc)<5.5?'Shortcut':'')
    const bar=$('#revs i')
    bar.style.transform='scaleX('+c.rpm/8000+')';bar.style.background=c.rpm>6550?'#ff5922':''
    $('#tank i').style.transform='scaleX('+c.nitro+')'
    map.clearRect(0,0,370,370);map.drawImage(background,0,0)
    for(let i=5;i>=0;i--){
      const v=race.cars[i]
      map.save();map.translate(tx(v.x),tz(v.z));map.rotate(v.yaw)
      map.beginPath()
      if(i)map.arc(0,0,8,0,Math.PI*2)
      else{map.moveTo(0,-21);map.lineTo(15,14);map.lineTo(0,8);map.lineTo(-15,14);map.closePath()}
      map.lineWidth=4;map.strokeStyle='#2c170e';map.stroke();map.fillStyle=i?'#ff7029':'#4cffe8';map.fill()
      map.restore()
    }
  }
}

export function panels(actions){
  const overlay=$('#overlay'),dialog=$('#dialog')
  const sound=()=>{$('#sound').innerHTML=svg(options.sound?'sound':'muted');$('#sound').setAttribute('aria-pressed',String(options.sound))}
  sound()
  function close(){overlay.hidden=true;actions.closed();dialog.replaceChildren()}
  function button(label,command,cls='link'){return '<button class="'+cls+'" data-action="'+command+'">'+label+'</button>'}
  function show(title,contents){
    $('#heading').textContent=title
    dialog.innerHTML=contents
    overlay.hidden=false
    dialog.querySelector('button')?.focus({preventScroll:true})
    $('.box').scrollTop=0
  }
  function paused(){
    show('Race paused',button('Resume','resume','primary')+'<div class="actions">'+button('Restart','start','')+button('Settings','settings','')+button('Controls','controls','')+'</div>'+button('Main menu','home'))
  }
  function settings(){
    const row=(name,key)=>'<div class="row">'+name+button(options[key]?'On':'Off',key,'option '+(options[key]?'active':''))+'</div>'
    const levels=['Low','Medium','High','Ultra'].map((l,i)=>button(l,'level'+i,!options.auto&&options.level===i?'active':'')).join('')
    show('Settings',row('Auto graphics','auto')+'<div class="levels">'+levels+'</div>'+row('Steering assist','assist')+row('Camera shake','shake')+row('Audio','sound')+row('Performance display','stats')+button('Done','back','primary'))
  }
  function controls(){
    show('Controls',[['Steer','← →   /   A D'],['Accelerate','↑   /   W'],['Brake & reverse','↓   /   S'],['Drift','Space + steer'],['Nitro','Shift   /   N'],['Recover','R'],['Pause','Esc   /   P']].map(([a,b])=>'<div class="row">'+a+'<span>'+b+'</span></div>').join('')+'<p class="sub">Hold the right pedal to accelerate. Steer between the flags, drift to refill nitro and hold Nitro to boost on touchscreens. Teal posts mark shortcuts. Tap ↻ to recover.</p>'+button('Back','back','primary'))
  }
  function results(r){
    const c=r.player,record=read('best',Infinity)
    if(c.finish<record)store('best',c.finish)
    const ranking=r.cars.slice().sort((a,b)=>a.position-b.position)
    show(c.position===1?'Victory':'Finish   '+c.position+' / 6','<div class="row">Race time<span class="best">'+clock(c.finish)+(c.finish<record?' · New best':'')+'</span></div>'+
      ranking.map(q=>'<div class="split '+(!q.id?'best':'')+'">'+q.position+'  /  '+q.t.name+'<span>'+(q.finish?clock(q.finish):'Racing')+'</span></div>').join('')+
      '<p class="sub">'+c.laps.map((v,i)=>'L'+(i+1)+'  '+clock(v)).join('  ·  ')+'</p>'+button('Race again','start','primary')+button('Main menu','home'))
  }
  function toggle(key){
    options[key]=!options[key];store(key,options[key]);actions.changed(key);sound()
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
    else if(cmd==='start'||cmd==='home'||cmd==='resume'){close();actions[cmd]()}
    else{
      if(cmd.startsWith('level')){
        options.level=+cmd.at(-1);options.auto=false
        store('auto',false);store('level',options.level);actions.changed('level')
      }else toggle(cmd)
      settings()
    }
  }
  return {close,paused,results,back,visible:()=>!overlay.hidden,submenu:()=>['Settings','Controls'].includes($('#heading').textContent)}
}
