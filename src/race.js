import {sin,cos,abs,mix,clamp,angle,wrap,atan2,hypot,min,max,sample,step,project,length,gateCount,profiles,elevation,wet,branchDistance,nearestBarrier} from './course.js'

import {tireStep} from './traction.js'
export const dt=1/120
const spacing=length/gateCount, lanes=[0,-.8,4.35,-5.15,-3.65,3.8], spots=[-32,-24,-17,-15,-5,-3]
export const contacts=[[-1,-1.47],[1,-1.47],[-1,1.47],[1,1.47]]
export const idle={turn:0,gas:0,brake:0}

function place(c,d,offset){
  const p=sample(d,offset)
  Object.assign(c,p,{d,ground:elevation(p.x,p.z),y:elevation(p.x,p.z),yaw:p.theta,v:0,sideSpeed:0,vy:0,omega:0,steer:0,
    grip:.91,loadFront:.53,loadLeft:.5,roll:0,pitch:0,air:0,wet:false,spin:0,off:false,drift:false,boost:false,hit:0,stuck:0,wrong:0,ax:0,
    loc:project(p.x,p.z),wheel:[0,0,0,0],numContact:4})
}

export class Race{
  constructor(realistic=false){
    this.realistic=realistic
    this.cars=profiles.map((t,id)=>{
      const c={id,t,lane:lanes[id],gate:1,nitro:1,nitroLock:false,dust:0,rpm:900,gear:1,laps:[],last:0,finish:0,ghost:0,
        pass:0,mud:0,braking:false,position:6-id,score:spots[id]}
      place(c,spots[id],lanes[id])
      return c
    })
    this.player=this.cars[0]
    this.time=0
  }
  recover(c=this.player){
    const d=clamp(c.d-3,(c.gate-1)*spacing-34,c.gate*spacing-22)
    place(c,d,0)
    c.ghost=1.5
  }
  driver(c){
    const speed=max(0,c.v),id=c.id
    let lane=c.t.lane+1.6*sin(c.d*.013+id*3)
    const near=sample(c.d+20),far=sample(c.d+56)
    const bend=angle(far.theta-c.loc.theta)
    lane+=clamp(bend*4,-2,2)
    let target=min(c.t.speed,47/(1+abs(bend)*.96))*c.t.pace
    if(this.realistic){
      // Preview corner radius, then budget stopping distance to each slower zone.
      let prev=c.loc.theta
      target=c.t.speed*c.t.pace
      for(let i=1;i<=7;i++){
        const ahead=sample(c.d+i*18)
        const curvature=abs(angle(ahead.theta-prev))/18
        const safe=(wet(ahead.x,ahead.z)?2.84:5.16)*c.t.pace
        const v2=safe/max(.0001,curvature)
        target=min(target,Math.sqrt(v2+max(0,i*18-37)*8.6))
        prev=ahead.theta
      }
    }
    for(const other of this.cars){
      if(c===other||other.ghost>0)continue
      const gap=other.d-c.d,sep=c.loc.side-other.loc.side
      if(gap>0&&gap<23&&abs(sep)<3.7){
        lane=other.loc.side+(other.loc.side>4||sep<0&&other.loc.side>-4?-4.5:4.5)
        if(gap<7&&abs(sep)<2.6)target=min(target,max(11,other.v-1))
      }
    }
    const ahead=sample(c.d+12,c.lane)
    if(nearestBarrier(ahead.x,ahead.z))lane=-c.lane*.6
    c.lane=mix(c.lane,clamp(lane,-7.2,7.2),dt*2.7)
    const point=sample(c.d+max(8,speed*.54),c.lane)
    const steer=angle(atan2(point.x-c.x,c.z-point.z)-c.yaw)
    target*=clamp(1.13-abs(steer)*.75,.48,1)
    if(abs(c.loc.side)>10)target=min(target,21)
    if(this.realistic){
      const look=sample(c.d+max(8,speed*.73),c.lane)
      const error=angle(atan2(look.x-c.x,c.z-look.z)-c.yaw)
      const aim=error*min(8,2.1+speed*.19)+angle(near.theta-c.loc.theta)*.33
      const dv=target-speed
      return {turn:clamp(aim,-1,1),gas:clamp(dv*.43+.21),brake:clamp(-dv*.39),nitro:abs(bend)<.105&&speed>25&&dv>4&&c.nitro>.35}
    }
    const accel=target-speed
    return {turn:clamp(steer*2.75+angle(near.theta-c.loc.theta)*.33,-1,1),gas:clamp(accel*.46+.31),brake:clamp(-accel*.25),
      nitro:abs(bend)<.19&&speed>30&&accel>2&&c.nitro>.35&&sin(c.d*.022+id)>0}
  }
  drive(c,k){
    const speed=abs(c.v),v=c.v,side=abs(c.loc.side)
    c.hit=max(0,c.hit-dt*3)
    c.ghost=max(0,c.ghost-dt)
    c.wet=wet(c.x,c.z)
    c.off=side>10.9&&branchDistance(c.loc)>5.5
    const traction=c.wet?.65:c.off?.71:1
    const contact=clamp(c.numContact*.33)
    const hand=k.drift&&speed>7&&contact>.1
    c.steer=mix(c.steer,k.turn,min(1,dt*(c.id?10:7.8)))
    c.drift=!!hand&&(abs(c.steer)>.1||abs(c.sideSpeed)>1)
    // Require a fresh press after running dry. Without the latch, one tick
    // of regeneration bought a full tick of boost at half the physics rate.
    const spend=dt*.245
    c.nitroLock=!!(k.nitro&&(c.nitroLock||c.nitro<(c.boost?spend:.03)))
    c.boost=!!(k.nitro&&!c.nitroLock&&k.gas&&v>0&&!k.brake)
    c.nitro=clamp(c.nitro+(c.boost?-spend:dt*(c.drift?.14:.019)))
    c.mud=clamp(c.mud+dt*(c.wet?min(speed*.043,.72):-.031))
    c.dust=clamp(c.dust+dt*(c.wet?-.25:speed*.00018))
    c.gear=1+[13,23,33,43,54].filter(x=>speed>x).length
    const low=[0,0,13,23,33,43,54][c.gear]
    c.rpm=mix(c.rpm,clamp((c.gear===1?950:3980)+(speed-low)*(c.gear===1?470:312)+k.gas*440,900,7900),dt*14)
    const torque=1-.27*((c.rpm-4650)/3900)**2
    c.braking=!!(k.brake||hand)
    if(this.realistic){
      c.yaw=angle(c.yaw+tireStep(c,k,dt,torque,hand))
    }else{
      let force=(k.gas*(v<-.3?16:12.9*torque*(1-.007*speed))-(k.brake*(v>.35?21:6))+(c.boost?17:0))
      if(hand)force-=Math.sign(v)*4.6
      const drag=(c.off?.007:.0023)+(c.wet?.011:0)
      c.v=clamp(v+dt*(contact*force*traction-v*speed*drag-.018*v-Math.sin(c.pitch)*8.8),-10,74)
      if(!k.gas&&!k.brake)c.v=Math.sign(c.v)*max(0,abs(c.v)-dt*2)
      c.ax=mix(c.ax,(c.v-v)/dt,.047)
      const yawRate=min(1.65,2.4/(1+.032*speed))*clamp(speed/6)*Math.sign(v)
      c.omega=mix(c.omega,c.steer*yawRate*(hand?1.38:1)*(.72+.28*traction)*contact,dt*(hand?6:9))
      const turn=c.omega*dt
      c.yaw=angle(c.yaw+turn)
      c.sideSpeed=(c.sideSpeed-turn*c.v)*Math.exp(-dt*(hand?2.45:9.5)*traction*contact)
      c.v+=c.sideSpeed*turn*.62
    }
    const s=sin(c.yaw),a=cos(c.yaw)
    c.x+=(c.v*s+c.sideSpeed*a)*dt
    c.z+=(-c.v*a+c.sideSpeed*s)*dt
    c.spin-=c.v*dt/.58
    // Three overlapping contact discs follow the long axis of the body.
    let b,dx,dz
    for(const offset of [0,1.32,-1.32]){
      const x=c.x+s*offset,z=c.z-a*offset
      b=nearestBarrier(x,z,1.19)
      if(b&&c.y<elevation(b.x,b.z)+b.h){dx=x-b.x;dz=z-b.z;break}
      b=null
    }
    if(b&&c.ghost<=0){
      const r=hypot(dx,dz)||.001
      const normal=(dx*s-dz*a)/r,across=(dx*a+dz*s)/r
      const extent=1.20+1.32*abs(normal)
      const push=max(0,b.r+extent-((c.x-b.x)*dx+(c.z-b.z)*dz)/r)
      c.x+=dx/r*push;c.z+=dz/r*push
      const impulse=min(0,c.v*normal+c.sideSpeed*across)*1.32
      c.hit=clamp(-impulse/13);c.v-=normal*impulse;c.sideSpeed-=across*impulse
    }
    // Probe each wheel. A damped spring follows the axle plane until droop runs out.
    let h=0,front=0,left=0,contactCount=0
    for(let i=0;i<4;i++){
      const [x,z]=contacts[i],g=elevation(c.x+x*a-z*s,c.z+x*s+z*a)
      h+=g*.25
      front+=g*(z<0?1:-1)*.5
      left+=g*(x<0?1:-1)*.5
      c.wheel[i]=g
      if(c.y-g-z*sin(c.pitch)+x*sin(c.roll)<.2)contactCount++
    }
    c.numContact=contactCount
    const center=elevation(c.x,c.z)
    const floor=max(center,h)
    const groundSpeed=clamp((floor-(c.ground??floor))/dt,-10,10)
    c.ground=floor
    const gap=floor-c.y
    if(gap>=-.18&&!(this.realistic&&gap<-.045&&c.vy>groundSpeed+1.1)){
      if(c.air>.115)c.hit=max(c.hit,clamp(-c.vy*.14))
      c.air=0
      c.vy+=(gap*254+(groundSpeed*.77-c.vy)*18)*dt
    }else{
      c.vy-=(this.realistic?9.81:15)*dt;c.air+=dt
    }
    c.y+=dt*c.vy
    if(c.y<floor-.097){c.y=floor-.097;c.vy=max(groundSpeed*.69,c.vy)}
    if(this.realistic){
      const dive=(.53-c.loadFront)*.214
      const attitude=c.air>0?clamp(atan2(c.vy,max(5,speed)),-.25,.25):atan2(front,2.94)+dive
      c.pitch=mix(c.pitch,attitude,dt*(c.air>0?3.5:10))
      c.roll=mix(c.roll,c.air>0?0:-atan2(left,2)+(c.loadLeft-.5)*.216,dt*8)
    }else{
      c.pitch=mix(c.pitch,c.air>0?-.11:atan2(front,2.94)+clamp(c.ax*.0027,-.06,.04),dt*(c.air>0?1.7:12))
      c.roll=mix(c.roll,-atan2(left,2)+clamp(c.omega*c.v*.0037,-.105,.105),dt*9)
    }
    for(let i=0;i<4;i++){
      const [x,z]=contacts[i]
      c.wheel[i]=clamp(c.wheel[i]-c.y+z*sin(c.pitch)-x*sin(c.roll),-.18,.11)
    }
    const old=c.loc
    c.loc=project(c.x,c.z,old.at-9,old.at+10)
    const delta=wrap(c.loc.d-old.d+length*.5,length)-length*.5
    c.d+=delta
    c.wrong=delta<-.018?c.wrong+dt:max(0,c.wrong-dt*2)
    c.stuck=speed<2.6?c.stuck+dt:0
    const onCut=branchDistance(c.loc)<7.4
    if((side>34&&!onCut)||c.d>spacing*c.gate+4||c.d<(c.gate-1)*spacing-65||c.id&&(c.stuck>2.2||c.wrong>2||side>18)){
      this.recover(c)
    }
    if(!c.finish&&c.d>=spacing*c.gate&&(side<16||onCut)){
      if(c.gate%gateCount===0){
        c.laps.push(this.time-c.last)
        c.last=this.time
        if(c.laps.length===3)c.finish=this.time
      }
      c.gate++
    }
    c.score=c.finish?4*length-c.finish*.1:c.d
  }
  tick(keys=idle,auto=false){
    this.time+=dt
    for(const c of this.cars){
      if(c.finish)continue
      this.drive(c,c.id||auto?this.driver(c):keys)
    }
    for(const a of this.cars){
      a.position=1
      for(const b of this.cars){
        if(b.score>a.score)a.position++
        if(b.id<=a.id||a.ghost||b.ghost||b.finish||a.finish||abs(a.y-b.y)>1.65)continue
        const dx=b.x-a.x,dz=b.z-a.z
        if(abs(dx)>5||abs(dz)>5)continue
        const s=sin(a.yaw),c=cos(a.yaw),x=dx*c+dz*s,z=dx*s-dz*c
        const px=2.56-abs(x),pz=4.88-abs(z)
        if(px<=0||pz<=0)continue
        if(px<pz){
          const n=x>=0?1:-1,push=px*.51*n
          a.x-=c*push;a.z-=s*push;b.x+=c*push;b.z+=s*push
          const j=max(.7,(a.sideSpeed-b.sideSpeed)*n*.57)
          a.sideSpeed-=j*n;b.sideSpeed+=j*n
        }else{
          const n=z>=0?1:-1,push=pz*.51*n
          a.x-=s*push;a.z+=c*push;b.x+=s*push;b.z-=c*push
          const j=max(.4,(a.v-b.v)*n*.58)
          a.v-=j*n;b.v+=j*n
        }
        a.hit=b.hit=.45
        for(const v of [a,b])v.y=max(v.y,elevation(v.x,v.z)-.097)
      }
    }
  }
}
