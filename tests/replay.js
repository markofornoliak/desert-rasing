// Fixed 60 Hz driver and camera. Measure with a one-pixel fence, capture outside timing.
import {chromium,webkit} from 'playwright'
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const {WEBKIT,CHROMIUM,URL='http://127.0.0.1:4173/',OUTPUT='qa-output/replay',REFERENCE,
  LEVEL='2',N='12',RUNS='2',W='640',H='360',QUICK}=process.env
mkdirSync(OUTPUT,{recursive:true})
const browser=WEBKIT?await webkit.launch():await chromium.launch({executablePath:CHROMIUM,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--enable-precise-memory-info']})
try{
  for(let run=0;run<+RUNS;run++){
    const p=await browser.newPage({viewport:{width:+W,height:+H},hasTouch:true})
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await p.addInitScript(()=>{
      let seed=315
      Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
      localStorage.setItem('dr.sound','false')
    })
    await p.goto(URL+'?qa'+(process.env.RGBA?'&rgba':''))
    await p.waitForSelector('#start:enabled',{timeout:90000})
    const log=await p.evaluate(async level=>{
      const gl=document.querySelector('#view').getContext('webgl2')
      const ext=gl.getExtension('WEBGL_debug_renderer_info')
      const model=gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL??gl.RENDERER)
      const ready=performance.now()
      await qa.quality(level)
      document.querySelector('#start').click();qa.setGrid()
      return {model,ready,selectMs:performance.now()-ready,level,frames:{}}
    },+LEVEL)
    log.version=browser.version()
    async function shot(name,seconds=0,distance=0){
      const {jpg,...data}=await p.evaluate(({seconds,distance})=>{
        qa.step(seconds,true)
        for(let i=0;i<2400&&distance&&qa.state.d<distance;i++)qa.step(1/60,true)
        const c=document.querySelector('#view'),start=performance.now()
        qa.frame()
        const jpg=c.toDataURL('image/jpeg',.965)
        return {jpg,ms:performance.now()-start,state:qa.state,camera:qa.camera,info:qa.info,error:c.getContext('webgl2').getError()}
      },{seconds,distance})
      assert.equal(data.error,0);assert.equal(data.state.quality,+LEVEL)
      assert.ok(jpg.length>5000&&(!distance||data.state.d>=distance))
      log.frames[name]=data
      if(!run)writeFileSync(OUTPUT+'/'+name+'.jpg',Buffer.from(jpg.split(',')[1],'base64'))
      console.log(run,name,data.state.d)
    }
    await shot('grid')
    await shot('dust',3)
    log.timing=await p.evaluate(async n=>{
      const gl=document.querySelector('#view').getContext('webgl2'),pixel=new Uint8Array(4)
      const times=[],starts=[]
      for(let i=-2;i<n;i++){
        await new Promise(requestAnimationFrame)
        if(!i)qa.reset()
        const t=performance.now()
        if(i>=0)starts.push(t)
        qa.step(1/60,true);qa.frame()
        gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
        if(i>=0)times.push(+(performance.now()-t).toFixed(2))
      }
      const intervals=starts.slice(1).map((t,i)=>+(t-starts[i]).toFixed(2))
      const sorted=intervals.slice().sort((a,b)=>a-b)
      const elapsed=intervals.reduce((sum,t)=>sum+t,0)
      return {times,intervals,...qa.info,ms:sorted[sorted.length>>1],
        p95:sorted[Math.floor(sorted.length*.95)],p99:sorted[Math.floor(sorted.length*.99)],
        fps:1000*intervals.length/elapsed,missed60:intervals.reduce((s,t)=>s+Math.max(0,Math.round(t*.06)-1),0)}
    },+N)
    if(!QUICK){
      await shot('jump',7.22-3-(+N+2)/60)
      await shot('arch',6.95)
      await shot('under',0,438)
      await shot('entry',16,994)
      await shot('middle',0,1020)
      await shot('exit',0,1053)
      await p.evaluate(()=>{document.querySelector('#start').click();qa.setGrid()})
      await p.keyboard.down('w')
      await p.evaluate(()=>qa.step(1.65))
      await p.keyboard.down('Shift')
      await p.evaluate(()=>qa.step(.25))
      await shot('nitro')
      assert.ok(log.frames.nitro.state.boost)
    }
    writeFileSync(OUTPUT+'/'+run+'.json',JSON.stringify(log,null,2))
    for(const dir of [run?OUTPUT:null,REFERENCE].filter(Boolean)){
      const ref=JSON.parse(readFileSync(dir+'/0.json'))
      for(const [name,data] of Object.entries(log.frames)){
        const frame=ref.frames[name]
        assert.deepEqual(data.info.pixels,frame.info.pixels)
        assert.deepEqual(data.camera,frame.camera,name)
        assert.equal(data.state.d,frame.state.d)
      }
    }
    assert.deepEqual(errors,[])
    await p.close()
  }
}finally{await browser.close()}
