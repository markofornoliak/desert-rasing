import test from 'node:test'
import assert from 'node:assert/strict'
import {MODELS,DEFAULT_MODEL,validModel,normalizeModel,modelIndex,cycleModel,assignment,bindModels,swipeDirection} from '../src/vehicle-selection.js'
import {read,store} from '../src/preferences.js'
import {Race,dt,idle} from '../src/race.js'

test('all 36 ordered selections always swap from the canonical immutable order',()=>{
  const models=Object.freeze(MODELS.map(m=>Object.freeze({id:m.id}))),slots=models.slice()
  for(const a of MODELS)for(const b of MODELS){
    bindModels(slots,models,assignment(a.id))
    assert.equal(bindModels(slots,models,assignment(b.id)),slots)
    const i=modelIndex(b.id),expected=models.slice();[expected[0],expected[i]]=[expected[i],expected[0]]
    assert.deepEqual(slots,expected)
    assert.equal(new Set(slots).size,6)
    assert.equal(slots[0],models[i])
    assert.equal(Object.isFrozen(assignment(b.id)),true)
  }
  assert.equal(assignment(DEFAULT_MODEL),assignment('invalid'))
  assert.equal(Object.isFrozen(MODELS),true)
})

test('circular navigation and horizontal swipe threshold in CSS pixels',()=>{
  for(let i=0;i<6;i++){
    assert.equal(cycleModel(MODELS[i].id,1),MODELS[(i+1)%6].id)
    assert.equal(cycleModel(MODELS[i].id,-1),MODELS[(i+5)%6].id)
  }
  for(const [x,y,dir] of [[31,0,0],[32,0,-1],[-32,0,1],[80,100,0],[80,60,-1],[-80,60,1],[0,200,0]])assert.equal(swipeDirection(x,y),dir)
})

test('selection persistence is validated and isolated from graphics and records, including storage exceptions',t=>{
  const desc=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  const values=new Map([['dr.best','200'],['dr.level','3']])
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)}})
  t.after(()=>desc?Object.defineProperty(globalThis,'localStorage',desc):Reflect.deleteProperty(globalThis,'localStorage'))
  assert.equal(read('vehicle',DEFAULT_MODEL),DEFAULT_MODEL)
  for(const id of MODELS.map(m=>m.id)){
    assert.equal(validModel(id),true);assert.equal(store('vehicle',id),true);assert.equal(read('vehicle',DEFAULT_MODEL),id)
  }
  for(const bad of ['',null,0,1,true,[],{},'ROOK','__proto__','unknown']){
    assert.equal(validModel(bad),false);assert.equal(normalizeModel(bad),DEFAULT_MODEL)
    assert.equal(store('vehicle',bad),false)
    values.set('dr.vehicle',JSON.stringify(bad));assert.equal(read('vehicle',DEFAULT_MODEL),DEFAULT_MODEL)
  }
  values.set('dr.vehicle','{');assert.equal(read('vehicle',DEFAULT_MODEL),DEFAULT_MODEL)
  localStorage.getItem=()=>{throw Error('disabled')};localStorage.setItem=()=>{throw Error('quota')}
  assert.equal(read('vehicle',DEFAULT_MODEL),DEFAULT_MODEL);assert.equal(store('vehicle','jett'),false)
  assert.equal(values.get('dr.best'),'200');assert.equal(values.get('dr.level'),'3')
})

test('driver slots, physics and finish times are independent of every visual permutation in both modes',()=>{
  for(const realistic of [false,true]){
    const canonical=MODELS.map(m=>m.id)
    const sims=MODELS.map(m=>({sim:new Race(realistic),visual:bindModels([],canonical,assignment(m.id))}))
    assert.equal(dt,1/120)
    for(let i=0;i<1800;i++){
      const cmd={gas:i<820?1:0,brake:i>=820&&i<1200?1:0,turn:i<360?0:i%300<150?.65:-.65,nitro:i>=240&&i<660,drift:i>=540&&i<820}
      for(const {sim} of sims){if(i===1200)sim.recover();sim.tick(cmd,false)}
      if(i%30===0)for(const {sim} of sims.slice(1))assert.deepEqual(sim.cars,sims[0].sim.cars,'step '+i)
    }
    for(const {sim} of sims)assert.deepEqual(sim.cars,sims[0].sim.cars)
    const finishes=MODELS.map(m=>{
      const r=new Race(realistic);const visuals=bindModels([],canonical,assignment(m.id))
      while(r.time<370&&r.cars.some(c=>!c.finish))r.tick(idle,true)
      assert.equal(new Set(visuals).size,6)
      assert.ok(r.cars.every(c=>c.finish&&c.laps.length===3))
      return r.cars.map(c=>[c.id,c.finish,c.laps,c.gate])
    })
    for(const finish of finishes)assert.deepEqual(finish,finishes[0])
  }
})

test('forced non-bouncing rear contact is identical for every model assignment',()=>{
  for(const realistic of [false,true]){
    const canonical=MODELS.map(m=>m.id),results=[]
    for(const model of MODELS){
      const r=new Race(realistic),slots=bindModels([],canonical,assignment(model.id))
      // Same isolated closing-velocity trial as contact.test.js; visual mapping
      // is independent of the two stable physical driver slots.
      Object.assign(r.cars[0],{x:0,z:-30,y:0,yaw:0,v:28,sideSpeed:2})
      Object.assign(r.cars[1],{x:0,z:-34.65,y:0,yaw:0,v:16,sideSpeed:-3})
      for(const c of r.cars.slice(2))c.ghost=10
      r.drive=()=>{};r.driver=()=>idle
      r.tick(idle)
      assert.equal(slots[0],model.id)
      assert.ok(Math.abs(r.cars[0].v-22)<.001&&Math.abs(r.cars[1].v-22)<.001)
      assert.equal(r.cars[0].impact.kind,'metal')
      results.push(r.cars)
    }
    for(const state of results)assert.deepEqual(state,results[0])
  }
})
