// Run only on an explicit benchmark URL. Keep the real pixel cap and animation
// timestamps. No readbacks, audio, preference changes, score writes or telemetry.
export async function measureTour({preset,prepare,draw,reset,read}){
  const report={preset,viewport:[innerWidth,innerHeight],devicePixelRatio,scenes:[]}
  const tick=()=>new Promise(r=>requestAnimationFrame(r))
  const status=document.createElement('div')
  document.querySelector('#timing').appendChild(status)
  const box=document.querySelector('#dialog')
  const overlay=document.querySelector('#overlay')
  let interrupted=false
  const stop=()=>{interrupted=true}
  window.addEventListener('blur',stop)
  document.addEventListener('visibilitychange',stop)
  const frame=async()=>{
    const t=await tick()
    if(interrupted||innerWidth!==report.viewport[0]||innerHeight!==report.viewport[1]||!draw(t))throw Error('interrupted')
    return t
  }
  try{
    for(const [name,seconds] of [['Dry lake',1.1],['Jump',5.6],['Oasis',32.3]]){
      prepare(seconds)
      status.innerHTML='<span>'+name+'</span><small>'+preset+' · '+(report.scenes.length+1)+' / 3</small>'
      const warm=await frame()
      for(let i=0;i<3||performance.now()-warm<450;i++)await frame()
      reset()
      const start=await frame()
      let frames=0,now=start
      while(now-start<2500||frames<5){
        now=await frame()
        frames++
      }
      const elapsedMs=now-start
      report.scenes.push({name,elapsedMs,sampleFrames:frames,fps:+(1000*frames/elapsedMs).toFixed(1),...read()})
    }
  }catch(e){
    if(e.message!=='interrupted')throw e
    report.incomplete=true
  }finally{
    window.removeEventListener('blur',stop)
    document.removeEventListener('visibilitychange',stop)
  }
  const done=!report.incomplete
  document.querySelector('#heading').textContent=done?'Performance':'Test paused'
  box.innerHTML=(done?
    '<p class="sub">'+preset+' · '+report.scenes[0].pixels.join(' × ')+' · Average FPS and 95th percentile frame time</p>'+
    report.scenes.map(s=>'<div class="row">'+s.name+'<span>'+s.fps+' fps · '+s.p95+' ms</span></div>').join(''):
    '<p class="sub">Keep this tab visible and hold the device in the same orientation during the test.</p>')+
    '<button class="primary" id="play">Play Dust Rush</button><div class="actions"><button id="repeat">Run again</button>'+
    (done?'<button id="save">Save JSON</button>':'')+'</div>'
  overlay.hidden=false
  if(done)box.dataset.report=JSON.stringify(report)
  document.querySelector('#play').onclick=()=>location.assign('./')
  document.querySelector('#repeat').onclick=()=>location.reload()
  if(done)document.querySelector('#save').onclick=()=>{
    const a=document.createElement('a')
    a.download='dust-rush-'+preset.toLowerCase()+'.json'
    a.href=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}))
    document.body.appendChild(a);a.click();a.remove()
    setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  }
}
