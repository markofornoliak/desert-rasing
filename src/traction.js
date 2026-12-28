// SI units. Per-tire grip budget and a lumped, load-sensitive bicycle model.
// Wheelbase 2.94 m, track 2.25 m, C.G. height 0.62 m. Positive x is right.
import {abs,min,max,clamp,sin,mix} from './course.js'
import {engineBrake} from './drivetrain.js'
const gravity=9.81
export function tireStep(c,k,dt,torque,hand){
  const v=c.v,speed=abs(v),contact=c.numContact*.25
  const mu=c.wet?1.09:c.off?.79:1.16
  const front=clamp(.53-c.ax*.62/(gravity*2.94),.25,.78)
  const lateral=clamp(c.omega*v*.62/(gravity*2.25),-.38,.38)
  c.loadFront=front
  c.loadLeft=.5+lateral
  c.grip=mu
  const available=gravity*mu*contact*(1-.18*abs(lateral))
  const airDrag=.00133*v*speed
  const rolling=(c.wet?.29+.00148*speed*speed:c.off?.92:.18)*clamp(v*3,-1,1)*contact
  const resistance=airDrag+rolling
  const slope=gravity*sin(c.pitch-clamp(c.ax*.0046,-.056,.054))*contact
  let thrust=c.cut?0:k.gas*(v<-.3?7.2:11.4*torque*(1-.0074*speed))-engineBrake(c)
  if(c.wet&&k.gas)thrust*=.985
  // Target ~0.70 g at the pedal, including drag, when dry and straight.
  if(k.brake)thrust=v>.26?-k.brake*max(.4,.70*gravity-resistance):-4*k.brake
  if(hand)thrust-=Math.sign(v)*3.2
  const traction=available*(k.brake?1:.97-.39*(front-.5))
  const force=clamp(thrust,-traction,traction)
  // The exhaust pushes the chassis even with the clutch open or tires unloaded.
  const jet=4*clamp(c.boostTime/.15)
  c.v=clamp(v+(force+jet-resistance-slope)*dt,-9,70)
  if(!k.gas&&!k.brake&&speed<.1&&abs(slope)<.9)c.v=0
  c.ax=mix(c.ax,(c.v-v)/dt,.061)
  // Tire load spent on longitudinal force reduces lateral authority.
  const budget=Math.sqrt(max(0,available*available-.75*force*force))
  const corner=budget*(1+.8*(front-.5))
  const rate=min(speed*.197,corner/max(3,speed))
  const target=c.steer*rate*Math.sign(v)*(hand?1.74:1)
  c.omega=mix(c.omega,target,dt*(contact?(hand?5:10):.75))
  const turn=c.omega*dt,side=c.sideSpeed-turn*c.v
  const restore=clamp(side*(hand?1.76:11.2)*mu,-budget,budget)
  c.sideSpeed=side-restore*dt*(hand?.67:1)
  c.v+=turn*c.sideSpeed
  return turn
}
