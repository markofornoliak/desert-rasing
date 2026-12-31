import test from 'node:test'
import assert from 'node:assert/strict'
import {read,store} from '../src/preferences.js'

// Isolated in this test process. Preserve the wire format, including malformed values.
function storage(t){
  const values=new Map()
  const localStorage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)}
  for(const [name,value] of Object.entries({location:{search:''},localStorage})){
    const previous=Object.getOwnPropertyDescriptor(globalThis,name)
    Object.defineProperty(globalThis,name,{configurable:true,value})
    t.after(()=>previous?Object.defineProperty(globalThis,name,previous):Reflect.deleteProperty(globalThis,name))
  }
  return values
}

test('preferences preserve valid booleans and manual presets, rejecting coerced values',t=>{
  const values=storage(t)
  for(const key of ['auto','assist','sound','shake','stats','realistic','haptics']){
    for(const raw of ['{','null','0','"false"','[]','{}']){
      values.set('dr.'+key,raw)
      assert.equal(read(key,true),true)
      assert.equal(read(key,false),false)
    }
    assert.equal(store(key,false),true)
    assert.equal(read(key,true),false)
    assert.equal(store(key,1),false)
    assert.equal(values.get('dr.'+key),'false')
  }
  for(const level of [0,1,2,3]){
    assert.equal(store('level',level),true)
    assert.equal(read('level',-1),level)
  }
  for(const level of [-1,.5,4,'2',false]){
    values.set('dr.level',JSON.stringify(level))
    assert.equal(read('level',1),1)
    assert.equal(store('level',level),false)
  }
})

test('only a faster positive finish in normal play updates each record',t=>{
  const values=storage(t)
  for(const key of ['best','bestRealistic']){
    for(const raw of ['-1','0','1e400','"123"','true','{']){
      values.set('dr.'+key,raw)
      assert.equal(read(key,null),null)
    }
    assert.equal(store(key,220.5),true)
    for(const time of [0,-1,NaN,Infinity,'150',220.5,230])assert.equal(store(key,time),false)
    for(const search of ['?qa','?benchmark=high','?qa&benchmark']){
      location.search=search
      assert.equal(store(key,150),false)
      assert.equal(values.get('dr.'+key),'220.5')
    }
    location.search=''
    assert.equal(store(key,200),true)
    assert.equal(values.get('dr.'+key),'200')
  }
  assert.equal(store('best',180),true)
  assert.equal(read('bestRealistic',Infinity),200)
})

test('a denied read or write cannot claim a saved record',t=>{
  storage(t)
  const deny=()=>{throw new Error('denied')}
  localStorage.getItem=deny
  assert.equal(read('sound',true),true)
  assert.equal(store('best',180),false)
  localStorage.getItem=()=>null
  localStorage.setItem=deny
  assert.equal(store('sound',false),false)
  assert.equal(store('bestRealistic',180),false)
})

test('touch mode and pedal side are validated exact choices, including blocked storage',t=>{
  const values=storage(t)
  for(const [key,fallback,valids] of [['touchMode','arrows',['arrows','wheel','tilt']],['pedals','right',['right','left']]]){
    assert.equal(read(key,fallback),fallback)
    for(const v of valids){
      assert.equal(store(key,v),true);assert.equal(read(key,fallback),v)
    }
    for(const v of ['','Wheel','Tilt','center',true,1,null,{},[]]){
      assert.equal(store(key,v),false)
      values.set('dr.'+key,JSON.stringify(v))
      assert.equal(read(key,fallback),fallback)
    }
  }
  localStorage.getItem=()=>{throw Error('denied')}
  localStorage.setItem=()=>{throw Error('denied')}
  assert.equal(read('touchMode','arrows'),'arrows')
  assert.equal(read('pedals','right'),'right')
  assert.equal(store('touchMode','wheel'),false)
  assert.equal(store('pedals','left'),false)
})
