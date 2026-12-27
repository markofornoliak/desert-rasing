// Measure the rendered camera path with and without shake. Straight start,
// no assistance, Realistic. Sample the matrices at 60 Hz in QA mode.
import {chromium,webkit} from 'playwright'
import {Race} from '../src/race.js'
import {clamp,mix} from '../src/course.js'
import assert from 'node:assert/strict'

const {CHROMIUM,WEBKIT,URL='http://127.0.0.1:4173/'}=process.env
const browser=WEBKIT?await webkit.launch():await chromium.launch({executablePath:CHROMIUM,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage']})
try{
  const results=[],errors=[]
  for(const shake of [false,true]){
    const page=await browser.newPage({viewport:{width:480,height:270}})
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    page.on('pageerror',e=>errors.push(e.message))
    await page.addInitScript(shake=>{
      const settings={shake,assist:false,realistic:true,level:2,auto:false,sound:false}
      for(const [k,v] of Object.entries(settings))localStorage.setItem('dr.'+k,JSON.stringify(v))
    },shake)
    await page.goto(URL+'?qa')
    await page.waitForSelector('#start:enabled',{timeout:60000})
    await page.evaluate(()=>{document.querySelector('#start').click();qa.setGrid()})
    await page.keyboard.down('KeyW')
    await page.evaluate(()=>qa.step(1))
    await page.keyboard.down('KeyN')
    const series=await page.evaluate(()=>{
      const result=[]
      for(let i=1;i<=24;i++){
        qa.step(1/60)
        if(i===9)qa.frame()
        const m=qa.camera
        result.push({v:qa.state.v,xyz:m.slice(12,15),angle:Math.atan(1/m[21])*360/Math.PI})
      }
      return result
    })
    results.push(series)
    await page.close()
  }
  assert.deepEqual(errors,[])
  // Reconstruct the ordinary speed and acceleration response from the same
  // car trajectory, then subtract it to isolate the extra boom and lens travel.
  const sim=new Race(true),p=sim.player,records=[]
  let boom=6.55,fov=55
  for(let i=-59;i<=24;i++){
    const k={gas:1,brake:0,turn:0,nitro:i>0}
    sim.tick(k);sim.tick(k)
    const v=clamp(Math.abs(p.v)/58)
    fov=mix(fov,53+v*8,1-Math.exp(-5/60))
    boom=mix(boom,6.62+v*.84+clamp(p.ax*.023,-.28,.49),1-Math.exp(-7/60))
    if(i<=0)continue
    const a=results[0][i-1],s=results[1][i-1]
    assert.ok(Math.abs(a.v-p.v)<1e-6)
    const offset=Math.hypot(a.xyz[0]-p.x,a.xyz[2]-p.z)-boom
    const angle=a.angle-fov
    const shake=Math.hypot(...s.xyz.map((x,j)=>x-a.xyz[j]))
    assert.ok(Math.abs(offset-.5*(1-Math.exp(-22*i/60)))<1e-5)
    assert.ok(Math.abs(angle-10*(1-Math.exp(-22*i/60)))<1e-5)
    if(i>12)assert.ok(shake<.02) // Only normal road vibration should remain.
    records.push({i,offset,angle,shake})
  }
  assert.ok(records.some(r=>r.shake>.04))
  console.log(JSON.stringify(records))
}finally{await browser.close()}
