import {abs,clamp,cos,hypot,sin,smooth} from './course.js'
import {contacts,tireOffset} from './race.js'

// Keep short events on the 120 Hz clock. Only continuous controls may be
// overwritten between draws. Cap the queue during long manual QA advances.
export class ContactAudio {
  constructor(){
    this.events=[]
    this.history=Array.from({length:6},()=>({mask:0,air:0,entry:[-1,-1,-1,-1]}))
    this.seen=0
  }
  emit(kind,power,pan,time,axle){
    if(power<.005)return
    if(axle!==undefined){
      const last=this.events.find(e=>e.kind===kind&&e.axle===axle&&time>=e.time&&time-e.time<.026)
      if(last){
        last.power=Math.min(1,Math.hypot(last.power,power))
        last.pan=(last.pan+pan)*.5
        return
      }
    }
    if(this.events.length===24){
      // A dense slow frame can contain more than 24 nearby transients.
      // Keep the human's two axle entries ahead of incidental rival sounds.
      const expendable=this.events.findIndex(e=>e.axle!==0&&e.axle!==1)
      if(expendable>=0)this.events.splice(expendable,1)
      else if(axle===0||axle===1)this.events.shift()
      else return
    }
    this.events.push({kind,power,pan,time,axle})
  }
  tick({player,cars,time,breaks}){
    for(const c of cars){
      const h=this.history[c.id],mask=c.wetMask
      const dx=c.x-player.x,dz=c.z-player.z
      const distance=abs(dx)+abs(dz)
      const gain=c.id?.55*smooth(38,4,distance):1
      const pan=c.id?clamp((dx*cos(player.yaw)+dz*sin(player.yaw))/Math.max(3,distance),-.85,.85):0
      if(c.impact&&h.impact!==c.impact){
        this.emit(c.impact.kind,c.impact.power*gain,pan,time)
        h.impact=c.impact
      }
      if(!c.air&&h.air>.11)this.emit('suspension',clamp(-h.vy/9)*gain,pan,time)
      if(mask!==h.mask&&gain){
        let exitPower=0
        for(let i=0;i<4;i++){
          const bit=1<<i
          if(!((mask^h.mask)&bit))continue
          const [side,z]=contacts[i]
          const speed=hypot(c.v-side*tireOffset*c.omega,c.sideSpeed-z*c.omega,c.vy)
          const strength=gain*clamp(speed/32)
          const position=c.id?pan:side*.45
          if(mask&bit){
            if(time-h.entry[i]>.14){
              this.emit('splash',strength*(.6+.4*clamp(c.immersion[i]/.035)),position,time,c.id*2+(i>>1))
              h.entry[i]=time
            }
          }else if(!mask)exitPower=Math.max(exitPower,strength)
        }
        if(exitPower)this.emit('drops',exitPower,pan,time)
      }
      h.mask=mask;h.air=c.air;h.vy=c.vy
    }
    if(breaks){
      for(let i=Math.max(this.seen,breaks.count-breaks.pool.length);i<breaks.count;i++){
        const {car,power,plant}=breaks.pool[i%breaks.pool.length]
        const x=plant.x-player.x,z=plant.z-player.z
        const gain=car?.6*smooth(35,3,hypot(x,z)):1
        this.emit('cactus',(.4+.6*power)*gain,clamp((x*cos(player.yaw)+z*sin(player.yaw))*.28,-.85,.85),time)
      }
      this.seen=breaks.count
    }
  }
  drain(){
    if(!this.events.length)return
    const list=this.events
    this.events=[]
    return list
  }
}

export function roadFrame(c){
  let wet=0,depth=0
  for(let i=0;i<4;i++)if(c.wetMask&(1<<i)){wet++;depth+=c.immersion[i]}
  const v=clamp(hypot(c.v,c.sideSpeed)/48)
  const dry=v*Math.max(0,c.numContact-wet)*.25
  const shoulder=smooth(8,11,abs(c.loc.side))
  const slip=clamp(abs(c.sideSpeed)*.16+abs(c.omega)*.14+(c.drift?.46:0))
  return {wind:v*v,clay:dry*(c.off?.1:1),sand:dry*(c.off?1:.13*shoulder),
    gravel:dry*shoulder,skid:dry*slip,water:v*(wet*.1+clamp(depth/.56)*.8)}
}
