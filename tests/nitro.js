// Run against either production build. With CAPTURE set, save unedited canvas frames.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const {CHROMIUM,URL='http://127.0.0.1:4173/',CAPTURE,LEVEL}=process.env
const browser=await chromium.launch({executablePath:CHROMIUM,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage','--enable-precise-memory-info']})
try{
  const viewport=CAPTURE?{width:1280,height:720}:{width:640,height:360}
  const errors=[]
  for(const level of LEVEL===undefined?[0,1,2,3]:[+LEVEL]){
    const page=await browser.newPage({viewport})
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text())}})
    await page.addInitScript(capture=>{
      localStorage.setItem('dr.sound','false')
      if(capture)localStorage.setItem('dr.realistic','true')
    },!!CAPTURE)
    await page.goto(URL+'?qa')
    await page.waitForSelector('#start:enabled',{timeout:60000})
    await page.evaluate(async level=>{
      await qa.quality(level)
      document.querySelector('#start').click()
      qa.setGrid()
    },level)
    const step=t=>page.evaluate(t=>qa.step(t),t)
    await page.keyboard.down('KeyW')
    await step(1.65)
    const snap=async(name,view=null)=>{
      const {frame,state}=await page.evaluate(view=>{
        qa.inspect(view)
        qa.frame();qa.inspect(null)
        return {state:qa.state,frame:document.querySelector('#view').toDataURL()}
      },view)
      assert.equal(state.quality,level)
      fs.mkdirSync(CAPTURE,{recursive:true})
      fs.writeFileSync(CAPTURE+'/'+level+'-'+name+'.png',Buffer.from(frame.split(',')[1],'base64'))
      console.log(name,state.v,state.boost)
    }
    const view=[2.6,1.31,4.92,.56,29,2.52]
    if(CAPTURE)await snap('before',view)
    await page.keyboard.down('KeyN')
    if(CAPTURE){
      await step(1/60);await snap('press-017',view)
      await step(8/60);await snap('press-150',view)
      await step(6/60);await snap('chase')
      await snap('press-250',view)
      await page.keyboard.up('KeyN')
      await step(2/60);await snap('release-033',view)
      await step(3/60);await snap('release-083',view)
      await step(5/60);await snap('release-167',view)
      await page.keyboard.up('KeyW')
      await page.evaluate(()=>{qa.inspect(null);qa.step(1.85,true)})
      await snap('pack',[1.9,2.1,7.3,1.08,32])
    }else{
      await step(.25)
      const result=await page.evaluate(async()=>{
        const gl=document.querySelector('#view').getContext('webgl2')
        const ext=gl.getExtension('WEBGL_debug_renderer_info')
        const model=gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL??gl.RENDERER)
        const px=new Uint8Array(4),times=[]
        for(let i=-3;i<7;i++){
          if(i===0)qa.reset()
          await new Promise(requestAnimationFrame)
          const t=performance.now()
          qa.step(1/60)
          qa.frame()
          gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px)
          if(i>=0)times.push(+(performance.now()-t).toFixed(2))
          if(!qa.state.boost||gl.getError())throw Error('Invalid nitro frame')
        }
        return {model,times,median:[...times].sort((a,b)=>a-b)[3],...qa.info,state:qa.state}
      })
      assert.equal(result.state.quality,level)
      console.log(JSON.stringify({version:browser.version(),level,...result}))
    }
    await page.close()
    assert.deepEqual(errors,[])
  }
}finally{await browser.close()}
