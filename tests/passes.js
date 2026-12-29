// Cost of omitting one pass on the same frozen scene. Use odd N, read
// the last submitted target, include resolve, discard warm-up frames.
import {chromium,webkit} from 'playwright'
import assert from 'node:assert/strict'
const {CHROMIUM,WEBKIT,URL='http://127.0.0.1:4173/',LEVEL='3',N='5'}=process.env
const b=WEBKIT?await webkit.launch():await chromium.launch({executablePath:CHROMIUM,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
  const p=await b.newPage({viewport:{width:640,height:360}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await p.addInitScript(()=>localStorage.setItem('dr.sound','false'))
  await p.goto(URL+'?qa')
  await p.waitForSelector('#start:enabled',{timeout:90000})
  const log=await p.evaluate(async ({level,n})=>{
    const gl=document.querySelector('#view').getContext('webgl2'),pixel=new Uint8Array(4)
    await qa.quality(level)
    document.querySelector('#start').click();qa.setGrid()
    qa.step(3,true)
    const result=[]
    async function test(scene,pass){
      qa.omit(pass)
      const times=[]
      for(let i=-2;i<n;i++){
        await new Promise(requestAnimationFrame)
        if(i===0)qa.reset()
        const t=performance.now()
        qa.frame()
        gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
        if(gl.getError())throw Error('GL '+pass)
        if(i>=0)times.push(+(performance.now()-t).toFixed(2))
      }
      result.push({scene,pass,times,median:[...times].sort((a,b)=>a-b)[n>>1],...qa.info})
    }
    for(const pass of ['full','shadow','particles','rocks','post','pixels',...(level===3?['msaa']:[]),'full'])await test('dust',pass)
    qa.step(29,true)
    while(qa.state.d<1018)qa.step(1/60,true)
    for(const pass of ['full','mirror','full'])await test('ford',pass)
    return result
  },{level:+LEVEL,n:+N})
  console.log(JSON.stringify(log))
  assert.deepEqual(errors,[])
}finally{await b.close()}
