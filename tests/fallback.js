import {chromium,webkit} from 'playwright'
import assert from 'node:assert/strict'
const {CHROMIUM,WEBKIT,URL='http://127.0.0.1:4173/'}=process.env
const b=WEBKIT?await webkit.launch():await chromium.launch({executablePath:CHROMIUM,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const bad='**/ultra/mud-color.jpg'

async function manual(errors){
  const p=await b.newPage({viewport:{width:512,height:288}})
  p.on('pageerror',e=>errors.push(e.message))
  let downloads=0
  p.on('request',r=>{if(r.url().includes('/ultra/'))downloads++})
  await p.route(bad,r=>r.abort())
  const open=async()=>{
    await p.waitForSelector('#start:enabled',{timeout:90000})
    await p.click('#settings')
  }
  const selection=()=>p.evaluate(()=>[document.querySelector('.levels .active')?.textContent,
    localStorage.getItem('dr.level'),localStorage.getItem('dr.auto')])
  await p.goto(URL)
  await open()
  await p.click('[data-action=level3]')
  await p.waitForFunction(()=>document.querySelector('#graphicsNotice').textContent.includes('unavailable'))
  const failed=await selection()
  assert.ok(downloads>0)
  downloads=0
  await p.reload()
  await open()
  const reloaded=await selection()
  console.log('Manual Ultra',JSON.stringify({failed,reloaded,downloads}))
  assert.deepEqual(failed,['High','2','false'])
  assert.deepEqual(reloaded,failed)
  assert.equal(downloads,0)
  await p.unroute(bad)
  await p.click('[data-action=stats]')
  await p.click('[data-action=level3]')
  // The display reports the live renderer preset independently of the selected button.
  await p.waitForFunction(()=>document.querySelector('#stats').textContent.startsWith('Ultra '),null,{timeout:90000})
  assert.ok(downloads>0)
  assert.deepEqual(await selection(),['Ultra','3','false'])
  await p.close()
}

try{
  const errors=[]
  await manual(errors)
  const p=await b.newPage({viewport:{width:512,height:288}})
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto(URL+'?qa')
  await p.waitForSelector('#start:enabled',{timeout:90000})
  await p.route(bad,r=>r.abort())
  const select=()=>p.evaluate(async()=>{
    await qa.quality(3);qa.frame()
    return qa.state.quality
  })
  assert.equal(await select(),2)
  await p.unroute(bad)
  assert.equal(await select(),3)
  await p.click('#start')
  await p.evaluate(()=>{qa.setGrid();qa.step(.1,true);qa.frame()})
  const lost=await p.evaluate(()=>qa.lose())
  if(lost){
    await p.waitForFunction(()=>qa.state.frozen&&!qa.state.lost,undefined,{timeout:30000})
    await p.click('[data-action=resume]')
    assert.equal(await p.evaluate(()=>{qa.frame();return qa.state.quality}),3)
    assert.equal(await p.evaluate(()=>document.querySelector('#view').getContext('webgl2').getError()),0)
  }
  await p.evaluate(async()=>{await qa.quality(2);qa.frame()})
  assert.deepEqual(errors,[])
  console.log('PASS fallback, retry, Ultra restoration',lost)
}finally{await b.close()}
