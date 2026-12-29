// Real-time analyser at the browser master, separate from the offline WAV.
import {chromium,webkit} from 'playwright'
import assert from 'node:assert/strict'
const {CHROMIUM,WEBKIT,URL='http://127.0.0.1:4173/'}=process.env
const b=WEBKIT?await webkit.launch():await chromium.launch({executablePath:CHROMIUM,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
  for(const fallback of [false,true]){
    const p=await b.newPage({viewport:{width:480,height:270},hasTouch:true})
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await p.addInitScript(fallback=>{
      if(fallback)Object.defineProperty(AudioContext.prototype,'audioWorklet',{get:()=>undefined})
      const connect=AudioNode.prototype.connect
      window.masters=0
      AudioNode.prototype.connect=function(node,...args){
        if(node===this.context.destination){
          masters++
          const analyser=this.context.createAnalyser()
          const buffer=new Float32Array(analyser.fftSize)
          window.level=()=>{
            analyser.getFloatTimeDomainData(buffer)
            return Math.max(...buffer.map(Math.abs))
          }
          connect.call(this,analyser)
        }
        return connect.call(this,node,...args)
      }
    },fallback)
    await p.goto(URL+'?qa')
    await p.tap('#start',{timeout:90000})
    const name=fallback?'ScriptProcessorNode':'AudioWorkletNode'
    await p.waitForFunction(name=>qa.state.engine===name,name)
    const probe=async audible=>{
      await p.evaluate(()=>qa.frame())
      await p.waitForFunction(on=>on?level()>.001:level()<.0001,audible,{timeout:10000})
      return p.evaluate(()=>level())
    }
    await p.evaluate(()=>{qa.setGrid();qa.step(1,true)})
    const on=await probe(true)
    await p.evaluate(()=>document.querySelector('#sound').click())
    const muted=await probe(false)
    await p.evaluate(()=>document.querySelector('#sound').click())
    await probe(true)
    await p.evaluate(()=>window.dispatchEvent(new Event('blur')))
    assert.ok(await p.evaluate(()=>qa.state.frozen))
    await probe(false)
    await p.tap('[data-action=resume]')
    await probe(true)
    for(let i=0;i<3;i++)await p.evaluate(()=>{document.querySelector('#start').click();qa.setGrid();qa.step(.12,true)})
    const again=await probe(true)
    assert.equal(await p.evaluate(()=>masters),1)
    assert.deepEqual(errors,[])
    console.log(b.version(),name,{on,muted,again})
    await p.close()
  }
}finally{await b.close()}
