// Production builds, fresh browser contexts. The QA clock and storage faults are simulated.
import {chromium,webkit} from 'playwright'
import assert from 'node:assert/strict'

const {CHROMIUM,WEBKIT,URL='http://127.0.0.1:4173/'}=process.env
const browser=WEBKIT?await webkit.launch():await chromium.launch({executablePath:CHROMIUM,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage']})

async function driving(page){
  const clock=await page.evaluate(()=>{
    const ms=()=>qa.state.time===undefined?Number(document.querySelector('#timer').textContent.slice(3))*1000:qa.state.time*1000
    document.querySelector('#start').click()
    qa.step(4.3)
    const remaining=qa.state.wait*1000
    qa.frame(.1)
    const crossing=ms()
    qa.frame(.1)
    const next=ms()-crossing
    document.querySelector('#pause').click()
    document.querySelector('[data-action=start]').click()
    qa.step(4.3)
    qa.frame(qa.state.wait)
    return {remaining,crossing,next,exact:ms()}
  })
  const sample=()=>page.evaluate(()=>{
    qa.step(.1)
    const {input,steer,boost}=qa.state
    return {turn:input?.turn,nitro:input?.nitro,steer,boost}
  })
  const keys=page.keyboard
  for(const code of ['KeyW','KeyA','ArrowLeft','ShiftLeft','ShiftRight'])await keys.down(code)
  const both=await sample()
  await keys.up('KeyA');await keys.up('ShiftLeft')
  const held=await sample()
  await keys.up('ArrowLeft');await keys.up('ShiftRight');await keys.up('KeyW')
  const released=await sample()
  console.log('QA',JSON.stringify({clock,both,held,released}))
  assert.ok(Math.abs(clock.remaining-50)<1e-5)
  assert.ok(Math.abs(clock.crossing-50)<=1000/120+1e-5)
  assert.ok(Math.abs(clock.next-100)<=1000/120+1e-5)
  assert.equal(clock.exact,0)
  assert.ok(both.steer<0&&held.steer<both.steer&&released.steer>held.steer)
  assert.ok(both.boost&&held.boost&&!released.boost)
  assert.deepEqual([held.turn,held.nitro,released.turn,released.nitro],[-1,true,0,false])
}

async function resize(){
  const canvas=document.querySelector('#view')
  const width=canvas.width
  let writes=0
  const observer=new MutationObserver(entries=>writes+=entries.length)
  observer.observe(canvas,{attributeFilter:['width','height']})
  async function notify(target){
    target.dispatchEvent(new Event('resize'))
    if(window.qa)qa.frame()
    else await new Promise(requestAnimationFrame)
    writes+=observer.takeRecords().length
  }
  await notify(window)
  await notify(window.visualViewport||window)
  const unchanged=writes
  canvas.style.width=(width-16)+'px'
  await notify(window)
  observer.disconnect()
  return {unchanged,width,resized:canvas.width}
}

try{
  const errors=[],results=[]
  for(const qa of [false,true]){
    const page=await browser.newPage({viewport:{width:512,height:288}})
    page.on('pageerror',e=>errors.push(e.message))
    await page.addInitScript(blocked=>{
      if(blocked){
        Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Blocked','SecurityError')}})
        return
      }
      for(const [key,value] of Object.entries({auto:false,level:'1',realistic:'false',sound:false})){
        localStorage.setItem('dr.'+key,JSON.stringify(value))
      }
      localStorage.setItem('dr.stats','{')
    },qa)
    await page.goto(URL+(qa?'?qa':''))
    await page.waitForSelector('#start:enabled',{timeout:90000})
    assert.equal(await page.evaluate(()=>!!window.qa),qa)
    await page.click('#settings')
    const before=await page.evaluate(()=>{
      const stats=document.querySelector('[data-action=stats]')
      stats.focus();stats.scrollIntoView({block:'center'})
      return {scroll:document.querySelector('.box').scrollTop,stats:stats.textContent,
        model:document.querySelector('[data-action=realistic]').textContent,
        level:document.querySelector('.levels .active')?.textContent,
        sound:document.querySelector('[data-action=sound]').textContent}
    })
    await page.keyboard.press('Enter')
    const after=await page.evaluate(()=>({scroll:document.querySelector('.box').scrollTop,
      focus:document.activeElement.dataset.action,stats:document.querySelector('[data-action=stats]').textContent}))
    if(qa)await page.click('[data-action=assist]') // Measure the keys without the course correction.
    await page.click('[data-action=level0]')
    await page.click('[data-action=back]')
    const buffer=await page.evaluate(resize)
    console.log(qa?'QA blocked storage':'Normal corrupt storage',JSON.stringify({before,after,buffer}))
    results.push({qa,before,after,buffer})
    if(qa)await driving(page)
    await page.close()
  }
  for(const {qa,before,after,buffer} of results){
    assert.equal(before.model,'Arcade')
    assert.equal(before.sound,qa?'On':'Off')
    if(!qa)assert.equal(before.level,'High')
    assert.equal(before.stats,'Off')
    assert.ok(before.scroll>0)
    assert.deepEqual(after,{scroll:before.scroll,focus:'stats',stats:'On'})
    assert.equal(buffer.unchanged,0)
    assert.equal(buffer.resized,buffer.width-16)
  }
  assert.deepEqual(errors,[])
  console.log('PASS')
}finally{await browser.close()}
