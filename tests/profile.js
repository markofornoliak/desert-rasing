// Render identical time slices and wait for a pixel on each frame to bound the complete GPU path.
import {chromium,webkit} from 'playwright'
const wk=!!process.env.WEBKIT
const b=wk?await webkit.launch():await chromium.launch({executablePath:process.env.CHROMIUM || undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage','--enable-precise-memory-info']})
try{
  const page=await b.newPage({viewport:{width:640,height:360},hasTouch:true})
  page.on('pageerror',err=>console.log('ERROR',err.message))
  page.on('console',s=>{if(s.type()==='error')console.log(s.text())})
  await page.goto((process.env.URL||'http://127.0.0.1:4173/')+'?qa')
  await page.waitForSelector('#start:enabled',{timeout:45000})
  const result=await page.evaluate(async ({n,level})=>{
    const gl=document.querySelector('#view').getContext('webgl2')
    const ext=gl.getExtension('WEBGL_debug_renderer_info')
    const model=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)
    const px=new Uint8Array(4)
    const q=window.qa
    await q.quality(level)
    const step=async(tick=false)=>{
      await new Promise(r=>requestAnimationFrame(r))
      const t=performance.now()
      if(tick)q.step(1/60,true)
      q.frame(0)
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px)
      return performance.now()-t
    }
    const snaps=[]
    for(const mode of ['menu','grid','dust']){
      if(mode==='grid'){document.querySelector('#start').click();q.setGrid()}
      if(mode==='dust')q.step(3,true)
      await step();await step()
      const times=[]
      q.reset()
      for(let i=0;i<n;i++)times.push(await step(mode==='dust'))
      times.sort((a,b)=>a-b)
      snaps.push({mode,completeMs:+times[n>>1].toFixed(2),completeP95:+times[Math.floor(n*.95)].toFixed(2),...q.info})
    }
    return {model,level,snaps}
  },{n:+process.env.N||10,level:+(process.env.LEVEL??1)})
  console.log(JSON.stringify(result))
}finally{await b.close()}
