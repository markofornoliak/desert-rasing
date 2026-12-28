import {chromium,webkit} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const {URL='http://127.0.0.1:4173/',OUTPUT='qa-output/water',W='640',H='360',LEVELS='1,0,3',TOUCH='1',N='7',WEBKIT,CHROMIUM}=process.env
mkdirSync(OUTPUT,{recursive:true})
const viewport={width:+W,height:+H},hasTouch=TOUCH==='1'
const b=WEBKIT?await webkit.launch():await chromium.launch({executablePath:CHROMIUM,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage','--enable-precise-memory-info']})
try{
  for(const level of LEVELS.split(',').map(Number)){
    const p=await b.newPage({viewport,hasTouch}),errors=[]
    p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text())}})
    p.on('pageerror',err=>{errors.push(err.message);console.error(err.message)})
    await p.addInitScript(()=>{localStorage.setItem('dr.sound','false');localStorage.setItem('dr.realistic','false')})
    await p.goto(URL+'?qa')
    await p.waitForSelector('#start:enabled',{timeout:90000})
    const meta=await p.evaluate(async level=>{
      await qa.quality(level)
      document.querySelector('#start').click();qa.setGrid()
      const c=document.querySelector('#view'),gl=c.getContext('webgl2')
      const ext=gl.getExtension('WEBGL_debug_renderer_info')
      const renderer=gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL??gl.RENDERER)
      return {renderer,state:qa.state}
    },level)
    assert.equal(meta.state.quality,level)
    assert.equal(meta.state.realistic,false)
    const log={version:b.version(),viewport,hasTouch,level,...meta,shots:{}}
    const move=d=>p.evaluate(d=>{
      for(let i=0;i<60*48&&qa.state.d<d;i++)qa.step(1/60,true)
      if(qa.state.d<d)throw Error('Target '+d+'m missed')
      return qa.state
    },d)
    const shot=async(name,view=null)=>{
      const {data,...record}=await p.evaluate(view=>{
        qa.inspect(view)
        qa.frame(0)
        const c=document.querySelector('#view'),gl=c.getContext('webgl2')
        const data=c.toDataURL('image/jpeg',.97)
        qa.inspect(null)
        return {data,state:qa.state,camera:qa.camera,info:qa.info,error:gl.getError()}
      },view)
      assert.equal(record.error,0)
      assert(!record.state.lost)
      assert.equal(record.state.quality,level)
      assert.ok(data.length>10000)
      writeFileSync(OUTPUT+'/'+level+'-'+name+'.jpg',Buffer.from(data.split(',')[1],'base64'))
      log.shots[name]=record
      console.log(level,name,record.state.d,record.state.v,record.state.wet)
    }
    if(level===0)await shot('grid')
    await p.evaluate(()=>qa.step(32,true))
    await move(994);await shot('entry')
    log.start=await move(1016)
    if(+N>0){
      log.profile=await p.evaluate(async n=>{
        const gl=document.querySelector('#view').getContext('webgl2')
        const px=new Uint8Array(4),times=[],tick=[]
        for(let i=-2;i<n;i++){
          if(i===0)qa.reset()
          await new Promise(requestAnimationFrame)
          const t=performance.now()
          qa.step(1/60,true)
          const s=performance.now()
          qa.frame(0)
          gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px)
          if(i>=0){times.push(+(performance.now()-t).toFixed(2));tick.push(+(s-t).toFixed(2))}
          if(gl.getError()||!qa.state.wet||qa.state.lost)throw Error('Invalid water frame')
        }
        return {times,tick,median:[...times].sort((a,b)=>a-b)[n>>1],...qa.info,state:qa.state}
      },+N)
      console.log(JSON.stringify(log.profile))
    }
    await move(1020);await shot('middle')
    if(level===3||!+N)await shot('side',[7.4,1.38,4.7,.64,28])
    await move(1053);await shot('exit')
    if(level===3||!+N){await move(1087);await shot('clay',[4.86,1.14,3.98,1.01,30])}
    writeFileSync(OUTPUT+'/'+level+'.json',JSON.stringify(log,null,2))
    await p.close()
    assert.deepEqual(errors,[])
  }
}finally{await b.close()}
