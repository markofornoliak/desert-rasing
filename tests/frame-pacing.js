// Fixed-input readback replay, not an FPS or display-latency measurement.
// Run one fresh browser at a time; each repeat uses the same seed and driver.
import {chromium,webkit} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const {CHROMIUM,WEBKIT,URL='http://127.0.0.1:4173/desert-rasing/',OUTPUT='qa-output/frame-pacing',N='32',RUNS='3',LEVEL='1'}=process.env
mkdirSync(OUTPUT,{recursive:true})
const b=WEBKIT?await webkit.launch():await chromium.launch({executablePath:CHROMIUM,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-precise-memory-info','--disable-dev-shm-usage']})
const issues=[]
try{
  for(let run=0;run<+RUNS;run++){
    const p=await b.newPage({viewport:{width:640,height:360},hasTouch:true,deviceScaleFactor:1})
    p.on('pageerror',e=>issues.push(e.message))
    p.on('console',m=>{if(m.type()==='error')issues.push(m.text())})
    await p.addInitScript(()=>{
      let seed=315
      Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
      localStorage.setItem('dr.sound','false')
      localStorage.setItem('dr.auto','false')
      localStorage.setItem('dr.level','1')
    })
    await p.goto(URL+'?qa')
    await p.waitForSelector('#start:enabled',{timeout:90000})
    const meta=await p.evaluate(async level=>{
      const c=document.querySelector('#view'),gl=c.getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info')
      await qa.quality(level)
      const times=[]
      for(let i=0;i<18;i++)times.push(await new Promise(requestAnimationFrame))
      const intervals=times.slice(1).map((t,i)=>t-times[i]).filter(t=>t>=4&&t<38).sort((a,b)=>a-b)
      const measured=intervals.length>=6?intervals[Math.floor(intervals.length*.2)]:null
      const hz=measured&&[240,165,144,120,100,90,75,60,50,48,40,30].find(hz=>measured<1080/hz)
      return {renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),level,visible:!document.hidden,idleIntervals:intervals,budget:hz?1000/hz:1000/60,estimated:!hz,version:gl.getParameter(gl.VERSION)}
    },+LEVEL)
    assert.ok(meta.visible)
    const result={browser:b.version(),meta,scenes:{}}
    for(const scene of ['grid','dust','ford']){
      const data=await p.evaluate(async ({scene,n,budget})=>{
        const q=qa,canvas=document.querySelector('#view'),gl=canvas.getContext('webgl2'),pixel=new Uint8Array(4)
        const state=()=>({d:q.state.d,t:q.state.time,v:q.state.v,steer:q.state.steer,quality:q.state.quality,mode:q.state.mode,camera:q.camera,markers:[...document.querySelectorAll('#map g[transform]')].map(m=>m.getAttribute('transform'))})
        if(scene==='grid'){document.querySelector('#start').click();q.setGrid()}
        else if(scene==='dust')q.step(3,true)
        else for(let i=0;i<6000&&q.state.d<1018;i++)q.step(1/60,true)
        const frozen=scene==='grid',samples=[]
        const draw=async move=>{
          const raf=await new Promise(requestAnimationFrame)
          const start=performance.now()
          if(move)q.step(1/60,true)
          const pre=performance.now()
          q.frame(0)
          gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
          const end=performance.now()
          if(gl.getError()!==0)throw Error('GL error in '+scene)
          return {raf,readbackMs:end-start,simulationAndPoseMs:pre-start,renderAndFenceMs:end-pre,...q.info,match:state()}
        }
        // Cold first draw separate from a six-draw warm-up. Warm-up advances
        // exactly the same number of 120 Hz ticks on either build.
        const cold=await draw(false)
        for(let i=0;i<6;i++)await draw(!frozen)
        const startState=state()
        q.reset()
        for(let i=0;i<n;i++)samples.push(await draw(!frozen))
        const info=q.info,intervals=samples.slice(1).map((s,i)=>s.raf-samples[i].raf)
        const pct=(a,p)=>[...a].sort((a,b)=>a-b)[Math.min(a.length-1,Math.floor(a.length*p))]
        const summary=a=>({p50:pct(a,.5),p95:pct(a,.95),p99:pct(a,.99)})
        return {cold,startState,endState:state(),samples,readback:summary(samples.map(x=>x.readbackMs)),rafIntervals:summary(intervals),missed:intervals.reduce((s,t)=>s+Math.max(0,Math.round(t/budget)-1),0),simulationAndPose:summary(samples.map(x=>x.simulationAndPoseMs)),info}
      },{scene,n:+N,budget:meta.budget})
      assert.equal(data.info.pixels.join('x'),'640x360')
      assert.equal(data.endState.quality,+LEVEL)
      assert.equal(data.endState.markers.length,6)
      result.scenes[scene]=data
      // Screenshot outside timed window, after exactly the final sample.
      if(run===0)await p.screenshot({path:OUTPUT+'/'+scene+'.png',animations:'disabled'})
      console.log(run,scene,JSON.stringify({d:data.endState.d,readback:data.readback,raf:data.rafIntervals,missed:data.missed,info:data.info,cold:data.cold.readbackMs}))
    }
    writeFileSync(OUTPUT+'/'+run+'.json',JSON.stringify(result))
    assert.deepEqual(issues,[])
    await p.close()
  }
}finally{await b.close()}
