import {chromium,webkit} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const {WEBKIT,CHROMIUM,URL='http://127.0.0.1:4173/',OUTPUT='qa-output/cacti'}=process.env
mkdirSync(OUTPUT,{recursive:true})
const b=WEBKIT?await webkit.launch():await chromium.launch({executablePath:CHROMIUM,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
  const p=await b.newPage({viewport:{width:768,height:432}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await p.addInitScript(()=>{
    window.pulses=[]
    Object.defineProperty(navigator,'vibrate',{configurable:true,value:ms=>{pulses.push(ms);return true}})
  })
  await p.goto(URL+'?qa')
  await p.click('#start',{timeout:90000})
  const setup=()=>p.evaluate(()=>{qa.mockHaptics=true;qa.setGrid();qa.approachCactus()})
  await setup()
  async function shot(name,seconds){
    const {jpg,state}=await p.evaluate(seconds=>{
      qa.step(seconds);qa.frame()
      return {jpg:document.querySelector('#view').toDataURL('image/jpeg',.965),state:qa.state}
    },seconds)
    console.log(name,state.broken,state.v,state.d)
    writeFileSync(OUTPUT+'/'+name+'.jpg',Buffer.from(jpg.split(',')[1],'base64'))
    return state.broken
  }
  assert.equal(await shot('before',.2),0)
  assert.equal(await shot('break',.46),1)
  assert.equal(await shot('pass',.22),1)
  await p.evaluate(()=>{qa.step(1.2);qa.approachCactus()})
  assert.equal(await shot('repeat',.2),1)
  await p.evaluate(()=>qa.quality(3))
  assert.equal(await shot('ultra',0),1)
  await p.evaluate(()=>qa.quality(2))
  assert.equal(await shot('high',.4),1)
  assert.deepEqual(await p.evaluate(()=>pulses),[15])
  await p.evaluate(()=>{Object.defineProperty(navigator,'vibrate',{value:undefined});document.querySelector('#start').click()})
  await setup()
  assert.equal(await shot('restart',.2),0)
  assert.equal(await shot('again',.25),1)
  assert.deepEqual(errors,[])
}finally{await b.close()}
