import {abs,clamp,max,min,mix,sin,PI} from './course.js'

const up=[0,14,24,34,44,54,Infinity],down=[0,0,10,19,28,37,46]
const rpmPerMps=[0,480,284,202,157,129,104]
const cutTime=.15

// The clutch opens during staging, on a shift, and when the wheels unload.
// Keep the shift count for the sound thread, even across a slow display frame.
export function drivetrain(c,gas,dt,staging=false){
  const speed=abs(c.v)
  c.throttle=gas
  if(staging||!c.numContact){
    const limit=staging?6250:7860
    const free=900+gas*(limit-900)
    c.rpm=mix(c.rpm,free,1-Math.exp(-dt*(free>c.rpm?5:1.65)))
  }else{
    if(c.lock<=0){
      const dir=c.v>up[c.gear]?1:speed<down[c.gear]?-1:0
      if(dir){
        c.gear+=dir;c.shifts++
        c.downshift=dir<0
        c.lock=.52;c.cut=cutTime
      }
    }
    const clutch=max(0,1-speed/6)
    const target=max(910+gas*1250*clutch,speed*rpmPerMps[c.gear]+gas*190)
    c.blip=c.downshift&&c.cut>0?sin(PI*c.cut/cutTime):0
    c.rpm=mix(c.rpm,min(7900,target+900*c.blip),1-Math.exp(-dt*(c.cut?22:14)))
  }
  c.cut=max(0,c.cut-dt);c.lock=max(0,c.lock-dt)
  const torque=1-.27*((c.rpm-4650)/3900)**2
  return c.cut?0:torque
}

// Compression drag dies away as the clutch disengages at walking pace.
export function engineBrake(c){
  return c.cut?0:clamp(c.v/3,-1,1)*(.46+c.rpm*.00026)*(1-c.throttle)**3
}
