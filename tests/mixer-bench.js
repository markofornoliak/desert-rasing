// Wall cost of 128-frame stereo quanta, without browser scheduling or speaker DSP.
import {performance} from 'node:perf_hooks'
import {Race} from '../src/race.js'
import {Engines} from '../src/v8-worklet.js'
import {engineFrame} from '../src/audio.js'
import {roadFrame} from '../src/contacts.js'
const rate=48000
for(const count of [1,6]){
  const {player,cars}=new Race(),mixer=new Engines(rate)
  for(const c of cars)Object.assign(c,{v:32,rpm:5200,throttle:.85,boost:!c.id})
  const frame={...engineFrame(player,cars.slice(0,count)),road:roadFrame(player)}
  const left=new Float32Array(128),right=left.slice(),samples=[]
  mixer.set(frame)
  for(let i=-500;i<4000;i++){
    const t=performance.now()
    mixer.render(left,right)
    if(i>=0)samples.push(performance.now()-t)
  }
  samples.sort((a,b)=>a-b)
  console.log(JSON.stringify({count,rate,quantum:128,median:samples[2000],p95:samples[3800],p99:samples[3960],budget:128000/rate}))
}
