// Compare by course distance as the AI speeds, lines and gear changes differ.
// Sample whole mirror cycles, including skipped and refreshed frames.
import {chromium,webkit} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const {PRIOR='http://127.0.0.1:4174/',URL='http://127.0.0.1:4173/',WEBKIT,CHROMIUM,LEVEL='1',N='4'}=process.env
assert.ok(+N>=4&&+N%4===0)
const browser=WEBKIT?await webkit.launch():await chromium.launch({executablePath:CHROMIUM,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--enable-precise-memory-info']})
const out='qa-output/budget-'+(WEBKIT?'webkit':'chromium')+'-'+LEVEL
mkdirSync(out,{recursive:true})
const sum=a=>a.reduce((x,y)=>x+y,0)
const results=[],issues=[]
try{
  const pages=[]
  for(const url of [PRIOR,URL]){
    const page=await browser.newPage({viewport:{width:640,height:360},hasTouch:true})
    pages.push(page)
    page.on('pageerror',err=>issues.push(err.message))
    page.on('console',m=>{if(m.type()==='error')issues.push(m.text())})
    await page.goto(url+'?qa')
    await page.waitForSelector('#start:enabled',{timeout:60000})
    await page.evaluate(async level=>{
      document.querySelector('#start').click()
      await window.qa.quality(level)
      window.qa.setGrid()
    },+LEVEL)
  }
  const scenes={grid:-32,dust:13,jump:162,arch:401,canyon:580,approach:950,water:1006,ford:1042,exit:1090}
  for(const [scene,d] of Object.entries(scenes)){
    const pair={scene,d}
    for(const i of results.length%2?[1,0]:[0,1]){
      const page=pages[i],key=i?'current':'prior'
      await page.bringToFront()
      pair[key]=await page.evaluate(async({d,n})=>{
        const q=window.qa,gl=document.querySelector('#view').getContext('webgl2')
        if(q.state.frozen)document.querySelector('[data-action="resume"]').click()
        for(let i=0;i<6000&&q.state.d<d;i++)q.step(1/60,true)
        const px=new Uint8Array(4),calls=[],triangles=[],ms=[]
        for(let i=-2;i<n;i++){
          await new Promise(r=>requestAnimationFrame(r))
          if(!i)q.reset()
          const start=performance.now()
          q.frame(0)
          gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px)
          if(i<0)continue
          ms.push(+(performance.now()-start).toFixed(2))
          calls.push(q.info.draw.calls);triangles.push(q.info.draw.triangles)
        }
        const {draw,...info}=q.info
        return {distance:q.state.d,ms,calls,triangles,info}
      },{d,n:+N})
      assert.ok(Math.abs(pair[key].distance-d)<1)
      if(scene==='water'||scene==='dust')await page.screenshot({path:out+'/'+scene+'-'+key+'.jpg',quality:94})
    }
    const {prior,current}=pair
    pair.calls=sum(current.calls)/sum(prior.calls)
    pair.triangles=sum(current.triangles)/sum(prior.triangles)
    results.push(pair)
    console.log(scene,pair.calls.toFixed(3),pair.triangles.toFixed(3))
  }
  writeFileSync(out+'/results.json',JSON.stringify(results,null,2))
  assert.deepEqual(issues,[])
  for(const r of results)for(const metric of ['calls','triangles']){
    assert.ok(r[metric]<=1.1,r.scene+' '+metric+' over budget')
    r.current[metric].forEach((value,i)=>{
      assert.ok(value<=1.1*r.prior[metric][i],r.scene+' '+metric+' frame '+i+' over budget')
    })
  }
}finally{await browser.close()}
