import {webkit,chromium} from 'playwright'
import assert from'node:assert/strict'
const b=process.env.WEBKIT?await webkit.launch():await chromium.launch({executablePath:process.env.CHROMIUM,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
const issues=[];try{
 const p=await b.newPage({viewport:{width:844,height:390},hasTouch:true})
 p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('CONTEXT_LOST')){issues.push(m.text());console.log('console',m.text())}});p.on('pageerror',e=>issues.push(e.message))
 await p.addInitScript(()=>{localStorage.setItem('dr.auto','false');localStorage.setItem('dr.level','2');localStorage.setItem('dr.sound','false')})
 await p.goto((process.env.URL||'http://127.0.0.1:4176/desert-rasing/')+'?qa')
 await p.waitForSelector('#start:enabled',{timeout:90000})
 await p.evaluate(async()=>{await qa.quality(2);document.querySelector('#start').click();qa.setGrid();qa.inspect([2.5,1.63,-1.7,1.43,43,-.35]);qa.frame(0)})
 const high=await p.evaluate(()=>qa.selector.models[0].bodyTriangles);console.log('high',high)
 await p.evaluate(async()=>{await qa.quality(1);qa.inspect(null);qa.frame(0)})
 const medium=await p.evaluate(()=>qa.selector.models[0].bodyTriangles);console.log('medium',medium)
 assert.ok(high>medium&&medium>0)
 const lost=await p.evaluate(()=>qa.lose());assert.ok(lost)
 await p.waitForFunction(()=>qa.state.frozen&&!qa.state.lost,undefined,{timeout:30000})
 await p.locator('[data-action=resume]').click();await p.evaluate(()=>qa.frame(0))
 await p.evaluate(async()=>{await qa.quality(0);qa.frame(0);await qa.quality(1);qa.frame(0)})
 const gl=await p.evaluate(()=>document.querySelector('#view').getContext('webgl2').getError())
 console.log({browser:b.version(),issues,gl})
 assert.equal(gl,0);assert.deepEqual(issues,[]);console.log('PASS 07 retained High → context restore → Low')
}finally{await b.close()}
