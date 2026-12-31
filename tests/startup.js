// Desktop startup chain and independent negative controls. Faults and alternate
// key labels are synthetic; never claim an OS/GPU from the browser's UA.
import {chromium,webkit,firefox} from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
const {CHROMIUM,WEBKIT,FIREFOX,URL='http://127.0.0.1:4173/desert-rasing/',OUTPUT='qa-output/startup',BASELINE,LIVE,SCENARIOS}=process.env
const engine=WEBKIT?'webkit':FIREFOX?'firefox':'chromium'
const browser=WEBKIT?await webkit.launch():FIREFOX?await firefox.launch({timeout:20000}):await chromium.launch({executablePath:CHROMIUM||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
const out=[]
fs.mkdirSync(OUTPUT,{recursive:true})
async function run(kind){
  const mobile=kind==='mobile'
  const context=await browser.newContext({viewport:mobile?{width:844,height:390}:{width:960,height:540},hasTouch:mobile,isMobile:mobile&&!FIREFOX})
  const page=await context.newPage()
  const responses=[], errors=[]
  page.on('response',r=>{if(!r.url().startsWith('data:'))responses.push([r.status(),new globalThis.URL(r.url()).pathname])})
  page.on('requestfailed',r=>errors.push('request '+new globalThis.URL(r.url()).pathname+' '+r.failure()?.errorText))
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,2000))})
  await page.addInitScript(kind=>{
    window.probe={contexts:[],shaders:0,links:0,draws:0,renderer:null}
    const Native=window.AudioContext||window.webkitAudioContext
    if(Native&&kind==='normal'){
      class Tracked extends Native{constructor(...a){super(...a);window.probeAudio=this}}
      if(window.AudioContext)window.AudioContext=Tracked
      else window.webkitAudioContext=Tracked
    }
    const get=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(type,attrs){
      if(this.id!=='view'||type!=='webgl2')return get.apply(this,arguments)
      const blocked=kind==='no-context'&&!sessionStorage.getItem('startupRetry')||kind==='preferred'&&attrs?.powerPreference==='high-performance'
      const gl=blocked?null:get.apply(this,arguments)
      probe.contexts.push({attrs:attrs||null,accepted:!!gl})
      if(gl&&!probe.renderer){
        const d=gl.getExtension('WEBGL_debug_renderer_info')
        probe.renderer=d?gl.getParameter(d.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)
        for(const [name,counter] of [['compileShader','shaders'],['linkProgram','links'],['drawElements','draws'],['drawArrays','draws'],['drawElementsInstanced','draws'],['drawArraysInstanced','draws']]){
          const original=gl[name].bind(gl);gl[name]=function(){probe[counter]++;if(kind==='frame'&&counter==='draws'&&probe.draws===1)throw new Error('injected first draw failure');return original(...arguments)}
        }
        // Inject invalid GLSL before the first compile (simulated failure).
        if(kind==='shader'){
          const original=gl.shaderSource.bind(gl);let failed=false
          gl.shaderSource=(shader,source)=>{
            if(!failed){failed=true;source+='\nTHIS_IS_NOT_GLSL;'}
            return original(shader,source)
          }
        }
        if(kind==='no-float'){
          const extension=gl.getExtension.bind(gl)
          gl.getExtension=n=>n==='EXT_color_buffer_float'?null:extension(n)
        }
      }
      return gl
    }
    if(kind==='no-audio'){
      Object.defineProperty(window,'AudioContext',{value:undefined})
      Object.defineProperty(window,'webkitAudioContext',{value:undefined})
    }
    if(kind==='no-worklet'){
      const C=window.AudioContext||window.webkitAudioContext
      if(C)Object.defineProperty(C.prototype,'audioWorklet',{value:undefined,configurable:true})
    }
    if(kind==='audio-resume'){
      const C=window.AudioContext||window.webkitAudioContext
      if(C)C.prototype.resume=function(){throw new Error('injected audio resume failure')}
      // Force resume() call even if the native context would already be running.
      if(C)Object.defineProperty(C.prototype,'state',{get(){return 'suspended'},configurable:true})
    }
    if(kind==='no-float')localStorage.setItem('dr.auto','false'),localStorage.setItem('dr.level','3')
  },kind)
  const entry=/\/assets\/index-[^/]+\.js(?:\?.*)?$/
  if(kind==='module')await page.route(entry,r=>r.abort())
  if(kind==='syntax')await page.route(entry,r=>r.fulfill({contentType:'text/javascript',body:'export const = ;'}))
  if(kind==='evaluation')await page.route(entry,r=>r.fulfill({contentType:'text/javascript',body:'throw new Error("Injected pre-boot evaluation failure")'}))
  if(kind==='asset')await page.route('**/strata.jpg',r=>r.abort())
  const target=LIVE?URL:URL+'?qa'
  if(LIVE&&process.env.NODE_FETCH){
    const base=new globalThis.URL(URL)
    await page.route('**/*',async r=>{
      const u=new globalThis.URL(r.request().url())
      if(u.origin!==base.origin||!u.pathname.startsWith(base.pathname))return r.abort()
      try{const res=await fetch(u,{redirect:'error',signal:AbortSignal.timeout(30000)});await r.fulfill({body:Buffer.from(await res.arrayBuffer()),status:res.status,contentType:res.headers.get('content-type')})}catch(e){errors.push(e.message);await r.abort()}
    })
  }
  let controls=null,retry=null,first=null
  const started=Date.now()
  await page.goto(target,{waitUntil:'load',timeout:90000})
  const shouldFail=['module','syntax','evaluation','asset','no-context','shader','frame'].includes(kind)
  if(shouldFail){
    // Module abort is synchronous with the load event. Graphics retries take up to 5s.
    await page.waitForFunction(()=>document.querySelector('#start').disabled===false||document.querySelector('#retry')?.hidden===false||document.querySelector('#status').textContent.includes('Could not load'),null,{timeout:16000}).catch(()=>{})
  }else await page.waitForFunction(()=>!document.querySelector('#start').disabled||document.querySelector('#retry')?.hidden===false||document.querySelector('#status').textContent.includes('Could not load'),null,{timeout:45000}).catch(()=>{})
  first=await page.evaluate(()=>({
    ready:!document.querySelector('#start').disabled,status:document.querySelector('#status').textContent,
    stage:document.querySelector('#load').dataset.stage||null,retry:!!document.querySelector('#retry')&&!document.querySelector('#retry').hidden,
    probe:structuredClone(window.probe),quality:window.qa?.state.quality??null,
    visible:!document.querySelector('#load').hidden}))
  if(first.ready&&!(BASELINE&&shouldFail)){
    if(!LIVE)first.pixels=await page.evaluate(()=>{
      qa.frame()
      const gl=document.querySelector('#view').getContext('webgl2'),p=new Uint8Array(4)
      return [[.1,.1],[.5,.5],[.9,.9],[.25,.7]].map(([x,y])=>{gl.readPixels(Math.floor(x*gl.drawingBufferWidth),Math.floor(y*gl.drawingBufferHeight),1,1,gl.RGBA,gl.UNSIGNED_BYTE,p);return [...p]})
    }).catch(error=>{if(!BASELINE)throw error;errors.push('first-frame readback '+error.message);return null})
    await page.screenshot({path:OUTPUT+'/'+engine+'-'+kind+'.png'})
    await page.locator('#start').click()
    if(LIVE){
      await page.keyboard.down('KeyW')
      await page.waitForFunction(()=>+document.querySelector('#speed').textContent>25,null,{timeout:90000}).catch(()=>{})
      controls=await page.evaluate(()=>({speed:+document.querySelector('#speed').textContent,mode:document.body.dataset.mode,audio:window.probeAudio?.state||null}))
      await page.keyboard.up('KeyW')
    }else{
      controls=await page.evaluate(()=>{
        const q=window.qa
        if(q.state.mode!=='intro')return {mode:q.state.mode}
        q.setGrid()
        const fire=(type,code,key)=>window.dispatchEvent(new KeyboardEvent(type,{code,key,bubbles:true,cancelable:true}))
        const read=()=>({...q.state.input})
        const layout=labels=>{
          const results={}
          for(const [code,key] of Object.entries(labels)){
            fire('keydown',code,key);results[code]=read();fire('keyup',code,key)
          }
          return results
        }
        const qwerty=layout({KeyW:'w',KeyA:'a',KeyS:'s',KeyD:'d'})
        const azerty=layout({KeyW:'z',KeyA:'q',KeyS:'s',KeyD:'d'})
        const aliases=layout({ArrowUp:'ArrowUp',ArrowDown:'ArrowDown',ArrowLeft:'ArrowLeft',ArrowRight:'ArrowRight',ShiftLeft:'Shift',ShiftRight:'Shift',KeyN:'n',Space:' '})
        fire('keydown','KeyW','w');q.step(.5);fire('keyup','KeyW','w')
        const speed=q.state.v
        fire('keydown','KeyR','r');fire('keyup','KeyR','r');const recovered=q.state.ghost>0
        fire('keydown','KeyP','p');fire('keyup','KeyP','p');const paused=q.state.frozen
        fire('keydown','Escape','Escape');fire('keyup','Escape','Escape');const resumed=!q.state.frozen
        fire('keydown','KeyW','w');window.dispatchEvent(new Event('blur'));const blurred=q.state.frozen&&read().gas===0
        document.querySelector('[data-action=resume]').click()
        return {qwerty,azerty,aliases,speed,recovered,paused,resumed,blurred,mode:q.state.mode,audio:q.state.audio||null}
      })
      if(controls.mode==='race'&&kind!=='audio-resume'){
        await page.waitForFunction(()=>qa.state.engine||qa.state.audio===undefined,null,{timeout:10000}).catch(()=>{})
        controls.audio=await page.evaluate(()=>({context:qa.state.audio||null,engine:qa.state.engine||null}))
        if(kind==='normal'){
          const lost=await page.evaluate(()=>qa.lose())
          if(lost){await page.waitForFunction(()=>qa.state.frozen&&!qa.state.lost,null,{timeout:30000});await page.click('[data-action=resume]');controls.restored=await page.evaluate(()=>{qa.frame();return !qa.state.frozen&&document.querySelector('#view').getContext('webgl2').getError()===0})}
          else controls.restored='extension unavailable'
        }
      }
    }
  }else if(first.retry){
    await page.screenshot({path:OUTPUT+'/'+engine+'-'+kind+'.png'})
    if(['module','syntax','evaluation'].includes(kind))await page.unroute(entry)
    if(kind==='asset')await page.unroute('**/strata.jpg')
    if(kind==='no-context')await page.evaluate(()=>sessionStorage.setItem('startupRetry','1'))
    if(['module','syntax','evaluation','asset','no-context'].includes(kind)){
      await Promise.all([page.waitForNavigation({waitUntil:'load'}),page.locator('#retry').click()])
      await page.waitForSelector('#start:enabled',{timeout:45000});retry=true
    }
  }
  const row={kind,os:os.platform()+' '+os.release(),browser:browser.version(),elapsedMs:Date.now()-started,first,controls,retry,responses,errors}
  out.push(row);console.log(JSON.stringify(row))
  await context.close()
}
try{
  const kinds=(SCENARIOS||(LIVE?'normal':'normal,mobile,preferred,no-context,module,syntax,evaluation,asset,shader,frame,no-float,no-audio,no-worklet,audio-resume')).split(',')
  for(const kind of kinds)await run(kind)
  fs.writeFileSync(OUTPUT+'/'+engine+'.json',JSON.stringify(out,null,2))
  if(!BASELINE)for(const r of out){
    const {kind,first,controls,retry}=r
    if(['module','syntax','evaluation','asset','no-context','shader','frame'].includes(kind)){
      assert.equal(first.ready,false,kind);assert.equal(first.retry,true,kind)
      assert.equal(first.stage,({module:'module',syntax:'module',evaluation:'module',asset:'assets','no-context':'context',shader:'shader',frame:'frame'})[kind],kind)
      if(['module','syntax','evaluation','asset','no-context'].includes(kind))assert.equal(retry,true,kind)
      continue
    }
    assert.ok(first.ready&&first.probe.links>0&&first.probe.draws>0,kind)
    if(kind==='preferred')assert.ok(first.probe.contexts.some(c=>c.attrs===null&&c.accepted))
    if(kind==='no-float')assert.ok(first.quality<=1)
    if(LIVE){assert.ok(controls.speed>25&&controls.audio==='running');continue}
    assert.ok(new Set(first.pixels.map(p=>p.join(','))).size>1&&first.pixels.some(p=>p.slice(0,3).some(x=>x>20)),kind+' nonblack first frame')
    assert.equal(controls.mode,'race',kind)
    assert.deepEqual(controls.qwerty,controls.azerty,kind)
    for(const [key,field,value] of [['KeyW','gas',1],['KeyS','brake',1],['KeyA','turn',-1],['KeyD','turn',1]])assert.equal(controls.qwerty[key][field],value,key)
    for(const [key,field,value] of [['ArrowUp','gas',1],['ArrowDown','brake',1],['ArrowLeft','turn',-1],['ArrowRight','turn',1],['ShiftLeft','nitro',true],['ShiftRight','nitro',true],['KeyN','nitro',true],['Space','drift',true]])assert.equal(controls.aliases[key][field],value,key)
    assert.ok(controls.speed>0&&controls.recovered&&controls.paused&&controls.resumed&&controls.blurred,kind)
    if(kind==='normal')assert.ok(controls.audio.context==='running'&&controls.audio.engine,kind+' audio unlock')
    if(kind==='normal')assert.ok(controls.restored===true||controls.restored==='extension unavailable')
    if(kind==='no-audio')assert.equal(controls.audio.context,null)
    if(kind==='audio-resume')assert.equal(controls.audio,null)
    if(kind==='no-worklet')assert.equal(controls.audio.engine,'ScriptProcessorNode')
  }
  console.log('PASS',engine,BASELINE?'baseline observations':'startup assertions')
}finally{await browser.close()}
