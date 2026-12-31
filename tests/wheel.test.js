import test from 'node:test'
import assert from 'node:assert/strict'
import {relativeWheel,wheelLock} from '../src/wheel.js'
const p=(deg,r=42)=>[r*Math.cos(deg*Math.PI/180),r*Math.sin(deg*Math.PI/180)]
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-10,`${a} vs ${b}`)
const begin=(w,a,r)=>w.begin(...p(a,r),10)
const move=(w,a,r)=>w.move(...p(a,r),10)
test('pickup anywhere is neutral and clockwise relative rotation is positive',()=>{
  const w=relativeWheel()
  for(const a of [-179,-90,0,85,179]){
    begin(w,a);near(w.turn,0);move(w,a+25);near(w.turn,25/105)
    w.clear();near(w.turn,0)
  }
  begin(w,80);move(w,20);near(w.turn,-60/105)
  near(wheelLock,105*Math.PI/180)
})
test('wrap both ways across ±180°',()=>{
  const w=relativeWheel()
  begin(w,179);move(w,-179);near(w.turn,2/105)
  move(w,179);near(w.turn,0);move(w,175);near(w.turn,-4/105)
})
test('hub resets the anchor without jumping or erasing the command',()=>{
  const w=relativeWheel()
  begin(w,0);move(w,45);near(w.turn,45/105)
  move(w,0,0);near(w.turn,45/105)
  move(w,-135);near(w.turn,45/105)
  move(w,-115);near(w.turn,65/105)
  move(w,65);near(w.turn,65/105) // sparse diametric chord
  move(w,45);near(w.turn,45/105)
  w.clear();begin(w,0,0);move(w,90);near(w.turn,0)
  move(w,100);near(w.turn,10/105)
  w.reanchor();move(w,-30);near(w.turn,10/105)
})
test('saturation does not store travel beyond either lock',()=>{
  const w=relativeWheel()
  begin(w,0)
  for(const a of [60,120,180,-120,-60,0])move(w,a)
  near(w.turn,1);move(w,-5);near(w.turn,100/105)
  w.clear();begin(w,0)
  for(const a of [-60,-120,-180,120,60,0])move(w,a)
  near(w.turn,-1);move(w,5);near(w.turn,-100/105)
  w.clear();begin(w,-90);near(w.turn,0)
})
