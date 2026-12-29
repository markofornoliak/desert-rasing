import {clamp,cos,sin,hypot,elevation} from './course.js'

// Immutable after the scenery build. Include the car's half diagonal and one
// 120 Hz step at top speed, so a moving chassis only needs its centre cell.
const cell=(x,z)=>Math.floor(x/12)*4096+Math.floor(z/12)
export class Cacti {
  bins=new Map()
  plants=[]
  add(x,z,size){
    const p={id:this.plants.length,x,z,y:elevation(x,z),r:size*.22,h:size*3}
    this.plants.push(p)
    for(let i=Math.floor((x-4)/12);i<=Math.floor((x+4)/12);i++)
      for(let j=Math.floor((z-4)/12);j<=Math.floor((z+4)/12);j++){
        const key=i*4096+j
        if(!this.bins.has(key))this.bins.set(key,[])
        this.bins.get(key).push(p)
      }
    return p.id
  }
}

// A race owns the removed IDs. Only the most recent breaks need animation.
export class Breaks {
  broken=new Set()
  active=new Map()
  count=0
  pool=Array.from({length:16},()=>({}))
  constructor(field){this.field=field}
  test(c,x,z,time){
    const bucket=this.field.bins.get(cell(c.x,c.z))
    if(!bucket)return
    const a=cos(c.yaw),s=sin(c.yaw),dx=c.x-x,dz=c.z-z
    const motion=dx*dx+dz*dz
    for(const p of bucket){
      if(this.broken.has(p.id)||c.y>p.y+p.h||c.y+1.65<p.y)continue
      // Sweep three overlapping discs from the last position. Unlike a
      // solid collision this query never writes back into the car.
      let nearest=Infinity
      for(let i=-1;i<=1;i++){
        const u=p.x-x-s*i*1.32,w=p.z-z+a*i*1.32
        const t=motion?clamp((u*dx+w*dz)/motion):0
        nearest=Math.min(nearest,(u-t*dx)**2+(w-t*dz)**2)
      }
      const radius=1.19+p.r
      if(nearest>radius*radius)continue
      this.broken.add(p.id)
      const speed=hypot(c.v,c.sideSpeed),side=clamp(((p.x-c.x)*a+(p.z-c.z)*s)/radius,-1,1)
      const vx=c.v*s+c.sideSpeed*a+a*side*speed*.55
      const vz=-c.v*a+c.sideSpeed*s+s*side*speed*.55
      const v=hypot(vx,vz)
      const hit=this.pool[this.count++%this.pool.length]
      if(hit.plant)this.active.delete(hit.plant.id)
      const power=clamp(speed/36)*(.48+.52*Math.sqrt(1-nearest/(radius*radius)))
      Object.assign(hit,{plant:p,time,car:c.id,power,dx:v?vx/v:s,dz:v?vz/v:-a})
      this.active.set(p.id,hit)
    }
  }
}

export function haptics(){
  let last=-Infinity
  return (duration,enabled,now,device)=>{
    if(!enabled||(duration===15&&now-last<120)||device?.userActivation?.hasBeenActive===false)return false
    try{
      if(typeof device?.vibrate!=='function')return false
      last=now
      return device.vibrate(duration)
    }catch{return false}
  }
}
