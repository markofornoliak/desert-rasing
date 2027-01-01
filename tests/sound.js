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
      const connect=AudioNode.prototype.connect,disconnect=AudioNode.prototype.disconnect
      const contexts=new Set(),edges=new Map()
      window.masters=0
      window.audioGraph=()=>{
        const nodes=new Set(),types={}
        let connections=0
        for(const [from,targets] of edges)for(const to of targets){
          nodes.add(from);if(to!==from.context.destination)nodes.add(to);connections++
        }
        for(const node of nodes)types[node.constructor.name]=(types[node.constructor.name]||0)+1
        return {contexts:contexts.size,masters,nodes:nodes.size,connections,types}
      }
      AudioNode.prototype.disconnect=function(...args){
        const result=disconnect.apply(this,args)
        if(args[0] instanceof AudioNode){
          const targets=edges.get(this);targets?.delete(args[0]);if(!targets?.size)edges.delete(this)
        }else edges.delete(this)
        return result
      }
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
        const result=connect.call(this,node,...args)
        if(node instanceof AudioNode){
          contexts.add(this.context)
          if(!edges.has(this))edges.set(this,new Set())
          edges.get(this).add(node)
        }
        return result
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
    const graph=()=>p.evaluate(()=>audioGraph())
    const on=await probe(true),initial=await graph()
    const stages={initial}
    for(let cycle=0;cycle<3;cycle++){
      await p.evaluate(()=>document.querySelector('#sound').click())
      const muted=await probe(false);stages['mute'+cycle]=await graph()
      await p.evaluate(()=>document.querySelector('#sound').click())
      await probe(true);stages['unmute'+cycle]=await graph()
      await p.evaluate(()=>window.dispatchEvent(new Event('blur')))
      assert.ok(await p.evaluate(()=>qa.state.frozen))
      const background=await probe(false);stages['background'+cycle]=await graph()
      await p.tap('[data-action=resume]')
      await probe(true);stages['resume'+cycle]=await graph()
      await p.evaluate(()=>{document.querySelector('#start').click();qa.setGrid();qa.step(.12,true)})
      const again=await probe(true);stages['restart'+cycle]=await graph()
      console.log(b.version(),name,{cycle,on,muted,background,again,graph:stages['restart'+cycle]})
    }
    assert.equal(initial.contexts,1);assert.equal(initial.masters,1)
    for(const stage of Object.values(stages))assert.deepEqual(stage,initial)
    assert.deepEqual(errors,[])
    console.log('GRAPH',JSON.stringify({browser:b.version(),name,stages}))
    await p.close()
  }
}finally{await b.close()}
