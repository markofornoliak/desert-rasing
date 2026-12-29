// Normal game, no QA flag, no forced simulation or readback. Wrap RAF and count
// submitted triangles across all passes. Callback time includes driver stalls.
import {chromium,webkit} from 'playwright'
import {writeFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const {OUTPUT='qa-output/auto',URL='http://127.0.0.1:4173/',CHROMIUM,WEBKIT,SECONDS_RUN='22',RUNS='2'}=process.env
mkdirSync(OUTPUT,{recursive:true})
const b=WEBKIT?await webkit.launch():await chromium.launch({executablePath:CHROMIUM,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-precise-memory-info']})
try{
  for(let i=0;i<+RUNS;i++){
    const p=await b.newPage({viewport:{width:640,height:360},hasTouch:true})
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    await p.addInitScript(()=>{
      localStorage.setItem('dr.stats','true')
      const gl=WebGL2RenderingContext.prototype
      let calls=0,triangles=0
      for(const name of ['drawArrays','drawArraysInstanced','drawElements','drawElementsInstanced']){
        const draw=gl[name]
        gl[name]=function(...args){
          calls++
          if(args[0]===4)triangles+=(name.includes('Elements')?args[1]:args[2])*(name.includes('Instanced')?args.at(-1):1)/3
          return draw.apply(this,args)
        }
      }
      window.samples=[]
      const raf=window.requestAnimationFrame.bind(window)
      window.requestAnimationFrame=fn=>raf(t=>{
        const start=performance.now()
        calls=triangles=0;fn(t)
        if(calls&&!document.hidden){
          const c=document.querySelector('#view')
          samples.push({t,cpu:performance.now()-start,calls,triangles,width:c.width,height:c.height,mode:document.body.dataset.mode,
            stats:document.querySelector('#stats').textContent,heap:performance.memory?.usedJSHeapSize??null})
        }
      })
    })
    await p.goto(URL)
    await p.click('#start',{timeout:90000})
    await p.keyboard.down('w')
    await p.waitForTimeout(+SECONDS_RUN*1000)
    const result=await p.evaluate(()=>({samples,ready:performance.getEntriesByType('resource').filter(r=>r.name.includes('/ultra/')).length}))
    assert.equal(result.ready,0)
    assert.ok(result.samples.length>10)
    assert.deepEqual(errors,[])
    writeFileSync(OUTPUT+'/'+i+'.json',JSON.stringify({browser:b.version(),...result}))
    console.log(i,result.samples.length,result.samples.at(-1))
    await p.close()
  }
}finally{await b.close()}
