import {chromium,webkit} from 'playwright'
import assert from 'node:assert/strict'
const {CHROMIUM,WEBKIT,URL='http://127.0.0.1:4173/'}=process.env
const b=WEBKIT?await webkit.launch():await chromium.launch({executablePath:CHROMIUM,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
  const p=await b.newPage({viewport:{width:512,height:288}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto(URL+'?qa')
  await p.waitForSelector('#start:enabled',{timeout:90000})
  const bad='**/ultra/mud-color.jpg'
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
