import test from 'node:test'
import assert from 'node:assert/strict'
import {refreshBudget,adaptiveQuality,resolutionController,pixelRatio} from '../src/resolution.js'
for(const hz of [60,90,120,144])test('visible '+hz+' Hz, warm-up, pressure and delayed recovery',()=>{
  const target=1000/hz
  const budget=refreshBudget([4,100,120,...Array(14).fill(target)])
  assert.equal(budget,target)
  const auto=adaptiveQuality()
  const m={frames:40,ms:target*2,p95:target*3,cpu:2,gpu:target*1.3,gpuSamples:4}
  let choice={level:2,scale:1}
  const tick=(stats=m)=>choice=auto.sample(choice.level,choice.scale,stats,budget)
  for(let i=0;i<30;i++)tick({...m,hidden:true})
  tick();tick()
  assert.equal(choice.scale,1)
  tick()
  assert.ok(choice.scale<1&&choice.level===2)
  for(let i=0;i<20;i++)tick()
  assert.deepEqual(choice,{level:0,scale:.6})
  const quick={...m,ms:budget,p95:budget,cpu:1,gpu:3}
  for(let i=0;i<8;i++)tick(quick)
  assert.equal(choice.scale,.6)
  for(let i=0;i<150;i++)tick(quick)
  assert.deepEqual(choice,{level:2,scale:1})
  const ultra=resolutionController()
  assert.equal(ultra(1,m,budget),1)
  assert.equal(ultra(1,m,budget),.9)
})
test('constrained WebGL, CPU pressure and alternating frames',()=>{
  const controller=adaptiveQuality(1)
  const fast={frames:45,ms:16.67,p95:17,cpu:5,gpu:4,gpuSamples:3}
  for(let i=0;i<20;i++)assert.equal(controller.sample(1,1,fast,16.67).level,1)
  const slow={...fast,ms:34,p95:46,cpu:28}
  for(let i=0;i<24;i++)assert.equal(controller.sample(1,1,i%2?fast:slow,16.67).level,1)
  controller.sample(1,1,slow,16.67)
  assert.equal(controller.sample(1,1,slow,16.67).level,0)
  assert.equal(pixelRatio(0,640,360,3),1)
  assert.ok(pixelRatio(2,1920,1080,2)<1)
})
