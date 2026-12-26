// Scripted keyboard-like inputs. No AI driver is enabled for the player.
// This headless check uses the solver directly without generated scene obstacles.
// hitIncrements counts ticks with a rising impact envelope, including landings.
import {Race,dt} from '../src/race.js'
import {sample,steering,angle} from '../src/course.js'
function race(assist,period,boost,steer=true){
 const r=new Race(),p=r.player
 let u,turns=0,nitros=0,recoveries=0,peak=0,off=0,hitIncrements=0,wrong=0
 for(let n=0;n<360/dt&&!p.finish;n++){
  if(n%period===0){
   const ahead=sample(p.d+Math.max(11,p.v*.58),2.6)
   const far=sample(p.d+54)
   const near=sample(p.d+18)
   const err=angle(Math.atan2(ahead.x-p.x,p.z-ahead.z)-p.yaw)-p.omega*.13
   const turn=Math.abs(err)>.052?Math.sign(err):0
   if(steer&&turn!==u?.turn)turns++
   const bend=Math.abs(angle(far.theta-near.theta))
   const target= Math.min(51,46/(1+bend*.95))
   const nitro=boost&&bend<.15&&Math.abs(err)<.094&&p.v<target&&p.v>7&&p.nitro>.16
   const gas=+(p.v<target+.7)
   u=steer?{turn,gas,nitro,brake:+(p.v>target+4)}:{turn:0,gas:1,nitro:false,brake:0}
  }
  const lat=steering(p,u.turn,false,assist)
  const {ghost,hit}=p
  r.tick({...u,turn:lat})
  if(p.ghost>ghost)recoveries++
  if(p.hit>hit)hitIncrements++
  if(p.boost)nitros++
  if(p.off)off++
  if(p.wrong>.6)wrong++
  peak=Math.max(peak,p.v*3.6)
 }
 return {assist,steer,periodMs:period*dt*1000,boost,turns,recoveries,peak,hitIncrements,nitro:nitros*dt,off:off*dt,wrong:wrong*dt,position:p.position,finish:p.finish,laps:p.laps}
}
const trials=[]
for(const assist of [true,false])for(const ticks of [6,12,18,24])trials.push(race(assist,ticks,true))
trials.push(race(true,12,false,false))
console.log(JSON.stringify(trials,null,2))
if(trials.slice(0,8).some(t=>t.recoveries||t.laps.length!==3||!t.finish))process.exitCode=1
