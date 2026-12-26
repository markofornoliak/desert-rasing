// Run the same part of the pre-launch camera move against two local builds.
// Pairs alternate order. Use Vite preview on ports 4173 (new) and 4174 (old).
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const b=await chromium.launch({executablePath:process.env.CHROMIUM || undefined,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage']})
const tests={prior:process.env.PRIOR||'http://127.0.0.1:4174/',current:process.env.URL||'http://127.0.0.1:4173/'}
const pages={},runs=[]
fs.mkdirSync('qa-output',{recursive:true})
try{
  for(const [name,url] of Object.entries(tests)){
    const page=pages[name]=await b.newPage({viewport:{width:640,height:360},hasTouch:true})
    page.on('pageerror',err=>console.error(err.message))
    await page.goto(url+'?qa')
    await page.waitForSelector('#start:enabled',{timeout:60000})
    await page.evaluate(()=>{
      document.querySelector('#start').click()
      window.qa.step(1.7)
      window.qa.frame(0)
    })
  }
  for(const order of [['prior','current'],['current','prior'],['prior','current']]){
    for(const name of order){
      const page=pages[name]
      await page.bringToFront()
      const trial=await page.evaluate(async ()=>{
        const q=window.qa,gl=document.querySelector('#view').getContext('webgl2')
        const px=new Uint8Array(4)
        const times=[],calls=[],triangles=[]
        if(q.state.frozen)document.querySelector('[data-action="resume"]').click()
        q.reset()
        for(let i=0;i<13;i++){
          await new Promise(r=>requestAnimationFrame(r))
          const t=performance.now()
          q.frame(1/60)
          gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px)
          if(!i)continue
          times.push(performance.now()-t)
          calls.push(q.info.draw.calls);triangles.push(q.info.draw.triangles)
        }
        return {times,calls,triangles,info:q.info,state:q.state}
      })
      assert.ok(trial.state.mode==='intro'&&!trial.state.frozen)
      runs.push({name,...trial})
      console.log(name,trial.times.slice().sort((a,b)=>a-b)[6],trial.calls)
      fs.writeFileSync('qa-output/parked.json',JSON.stringify(runs,null,2))
    }
  }
  for(const [name,page] of Object.entries(pages)){
    await page.bringToFront()
    await page.evaluate(()=>{if(window.qa.state.frozen)document.querySelector('[data-action="resume"]').click();window.qa.frame(0)})
    await page.screenshot({path:'qa-output/parked-'+name+'.jpg',quality:94,animations:'disabled'})
    const moving=await page.evaluate(()=>{
      const q=window.qa
      q.step(4,true);q.frame(1/60)
      return {state:q.state,info:q.info}
    })
    assert.ok(moving.state.v>0&&moving.state.mode==='race')
    console.log(name,'moving',moving.info.draw.calls,moving.info.draw.triangles)
  }
}finally{await b.close()}
