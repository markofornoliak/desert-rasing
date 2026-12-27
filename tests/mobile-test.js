// Served only by tests/ios.js on its local preview server.
const $=s=>document.querySelector(s)
const wait=t=>new Promise(r=>setTimeout(r,t))
const check=(condition,message)=>{if(!condition)throw Error(message)}
async function report(stage,extra={}){
  await wait(850)
  const payload={stage,width:innerWidth,height:innerHeight,touch:navigator.maxTouchPoints,agent:navigator.userAgent,state:window.qa?.state,...extra}
  await fetch('/report',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)})
}
async function inspect(stage){
  const game=window.qa
  game.frame(0)
  const gl=$('#view').getContext('webgl2')
  const pixels=new Uint8Array(64*64*4)
  gl.readPixels(Math.floor(gl.drawingBufferWidth/2)-32,Math.floor(gl.drawingBufferHeight/2)-32,64,64,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
  const colors=new Set(new Uint32Array(pixels.buffer)).size
  await report(stage,{colors,draw:game.info.draw})
  check(!game.state.lost&&colors>12,'WebGL surface failed at '+stage)
}
function hit(b){
  const r=b.getBoundingClientRect()
  return [b.dataset.key,Math.round(r.width),Math.round(r.height),b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))]
}
try{
  for(let i=0;i<200&&!window.qa;i++)await wait(300)
  const game=window.qa
  check(game,$('#status').textContent)
  check(navigator.maxTouchPoints>0||matchMedia('(pointer:coarse)').matches,'Touch controls unavailable')
  await inspect('menu')
  check(hit($('#start'))[3],'Start button is obscured')
  $('#settings').click()
  $('[data-action="realistic"]').click()
  $('[data-action="back"]').click()
  $('#start').click()
  game.step(4.5)
  check(game.state.realistic,'Driving mode did not persist')
  game.frame(0)
  const controls=Array.from(document.querySelectorAll('#touch button'),hit)
  await report('grid',{controls})
  check(controls.length===6&&controls.every(([,w,h,ok])=>w>=44&&h>=40&&ok),'Check mobile control placement')
  game.step(3,true)
  await inspect('dust')
  check(game.state.v>0,'Expected acceleration')
  check(document.querySelectorAll('#map g[transform]').length===6,'Missing driver markers')
  $('#pause').click()
  check(game.state.frozen,'Pause failed')
  $('[data-action="resume"]').click()
  for(let i=0;i<60&&!game.state.wet;i++)game.step(1,true)
  check(game.state.wet,'Expected the ford')
  await inspect('oasis')
  for(let i=0;i<32&&game.state.mode!=='results';i++){
    game.step(10,true)
    await wait(35)
  }
  game.frame(0)
  await report('finish')
}catch(error){
  await report('failure',{error:String(error)})
}
