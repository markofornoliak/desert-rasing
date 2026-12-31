import {sin,cos,abs,mix,clamp,angle,wrap,atan2,hypot,min,max,sample,smooth,project,length,gateCount,profiles,elevation,wet,waterDepth,waterY,branchDistance,nearestBarrier} from './course.js'

import {Breaks} from './cacti.js'
import {drivetrain,engineBrake} from './drivetrain.js'
import {tireStep} from './traction.js'
export const dt=1/120
const spacing=length/gateCount, lanes=[0,-.8,4.35,-5.15,-3.65,3.8], spots=[-32,-24,-17,-15,-5,-3]
// Each driver has a different braking margin. Rotate the missed apex by lap.
const late=[0,3,6,5,-2,2],corners=[496,773,882,1194,1320,1406,1810]
export const contacts=[[-1,-1.47],[1,-1.47],[-1,1.47],[1,1.47]]
export const tireOffset=1.124
export const idle={turn:0,gas:0,brake:0}

function place(c,d,offset){
  const p=sample(d,offset)
  Object.assign(c,p,{d,ground:elevation(p.x,p.z),y:elevation(p.x,p.z),yaw:p.theta,v:0,sideSpeed:0,vy:0,omega:0,steer:0,
    pass:0,passSide:0,throttle:0,blip:0,lock:0,cut:0,gear:1,rpm:900,downshift:false,
    grip:.91,loadFront:.53,loadLeft:.5,roll:0,pitch:0,air:0,wet:false,spin:0,off:false,drift:false,hit:0,stuck:0,wrong:0,ax:0,
    boost:false,boostTime:0,squat:0,flame:0,kick:0,
    loc:project(p.x,p.z),wheel:[0,0,0,0],numContact:4,wetMask:0,immersion:[0,0,0,0]})
}

// Each bit represents a visually immersed tire, including parked cars. The
// central chassis probe still selects resistance for the longitudinal model.
export function sampleTires(c){
  c.wetMask=0
  if(abs(c.x-381)>46||abs(c.z+8)>29||!c.numContact)return
  const a=cos(c.yaw),s=sin(c.yaw)
  for(let i=0;i<4;i++){
    const [side,z]=contacts[i],x=side*tireOffset
    const tread=c.y+c.wheel[i]-z*sin(c.pitch)+side*sin(c.roll)
    const depth=min(waterDepth(c.x+x*a-z*s,c.z+x*s+z*a),waterY-tread)
    c.immersion[i]=max(0,depth)
    if(depth>0)c.wetMask|=1<<i
  }
}

// The contact sound is short and independent of the persistent cosmetic crease.
// Collisions do not drive the landing/camera-shake channel (c.hit).
function damage(c,x,z,impulse,kind='metal'){
  if(impulse<.82)return
  const side=abs(x)*2.1>abs(z)
  if(side){x=Math.sign(x)*1.09;z=clamp(z,-1.98,1.98)}
  else{z=Math.sign(z)*2.39;x=clamp(x,-.94,.94)}
  const i=side?(x<0?0:4):(z<0?8:12)
  const dent=clamp(.05+impulse*.012,0,.32)
  if(dent>=c.dents[i+3])c.dents.set([x,.92,z,dent],i)
  // Sustained contact cannot restart an earlier sound on each physics tick.
  // Within a single tick only the strongest impulse owns the event.
  if(c.impact?.life>0&&(c.impact.life<.18||c.impact.impulse>=impulse))return
  const power=clamp(.17+impulse*.083),s=sin(c.yaw),a=cos(c.yaw)
  c.impact={kind,life:.18,impulse,power,x:c.x+x*a-z*s,y:c.y+.92,z:c.z+x*s+z*a}
}

// Forward and lateral velocity are stored in the car's own frame. Contact
// impulses are resolved in a common world frame, then projected back.
function normalSpeed(c,nx,nz){
  const s=sin(c.yaw),a=cos(c.yaw)
  return c.v*(nx*s-nz*a)+c.sideSpeed*(nx*a+nz*s)
}
function addNormal(c,nx,nz,j){
  const s=sin(c.yaw),a=cos(c.yaw)
  c.v+=j*(nx*s-nz*a)
  c.sideSpeed+=j*(nx*a+nz*s)
}

// Keep the game's existing contact envelope (4.88 × 2.56 m) and its
// body-axis overlap test. Only the response changes; the normal is in world
// coordinates even when the other car faces a different direction.
function pairContact(a,b){
  const dx=b.x-a.x,dz=b.z-a.z
  if(abs(dx)>5||abs(dz)>5||a.ghost||b.ghost||a.finish||b.finish||abs(a.y-b.y)>1.65)return
  const s=sin(a.yaw),c=cos(a.yaw),x=dx*c+dz*s,z=dx*s-dz*c
  const px=2.56-abs(x),pz=4.88-abs(z)
  if(px<=0||pz<=0)return
  if(px<pz){
    const n=x>=0?1:-1
    return {nx:c*n,nz:s*n,depth:px}
  }
  const n=z>=0?1:-1
  return {nx:s*n,nz:-c*n,depth:pz}
}

export class Race{
  constructor(realistic=false,field){
    if(field)this.breaks=new Breaks(field)
    this.realistic=realistic
    this.cars=profiles.map((t,id)=>{
      const c={id,t,lane:lanes[id],gate:1,nitro:1,nitroLock:false,dust:0,shifts:0,laps:[],last:0,finish:0,ghost:0,
        dents:new Float32Array(16),impact:null,mud:0,wetness:0,braking:false,position:6-id,score:spots[id]}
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
  stage(gas,wait,delta){
    for(const c of this.cars){
      const pedal=c.id?clamp(.24+.54*sin(wait*(5+c.id)+c.id)+clamp(1-wait)):gas
      drivetrain(c,pedal,delta,true)
    }
  }
  driver(c){
    const speed=max(0,c.v),id=c.id
    let lane=c.t.lane+1.6*sin(c.d*.013+id*3)
    const miss=id?smooth(47,6,abs(c.loc.d-corners[(id*3+c.laps.length*2)%corners.length])):0
    const delay=late[id]+miss*7
    const near=sample(c.d+20),far=sample(c.d+56-delay)
    const bend=angle(far.theta-c.loc.theta)
    lane+=clamp(bend*4,-2,2)-Math.sign(bend)*miss*4.2
    let target=min(c.t.speed,47/(1+abs(bend)*.96))*c.t.pace
    if(this.realistic){
      // Preview corner radius, then budget stopping distance to each slower zone.
      let prev=c.loc.theta
      target=c.t.speed*c.t.pace
      for(let i=1;i<=7;i++){
        const ahead=sample(c.d+i*18)
        const curvature=abs(angle(ahead.theta-prev))/18
        const safe=(wet(ahead.x,ahead.z)?8.15:8.85)*c.t.pace
        const v2=safe/max(.0001,curvature)
        target=min(target,Math.sqrt(v2+max(0,i*18-32+delay)*10.4))
        prev=ahead.theta
      }
    }
    // Commit to one passing side until clear. The leader can cover the
    // inside before overlap, then both cars leave room through the corner.
    let lead,gap=24,pressed=false
    for(const other of this.cars){
      if(c===other||other.ghost>0||other.finish)continue
      const ahead=other.d-c.d,sep=abs(c.loc.side-other.loc.side)
      if(ahead>0&&ahead<gap&&sep<4.2){lead=other;gap=ahead}
      if(ahead< -5&&ahead> -15&&sep<4&&other.v>speed)pressed=true
    }
    c.pass=max(0,c.pass-dt)
    if(lead){
      const offset=lead.loc.side,sep=c.loc.side-offset
      if(!c.pass||gap<6&&sep*c.passSide< -1.5){
        c.passSide=abs(offset)>3?-Math.sign(offset):abs(sep)>.7?Math.sign(sep):Math.sign(bend)||1
        c.pass=1.1
      }
      lane=offset+4.2*c.passSide
      if(gap<8&&abs(sep)<2.7)target=min(target,max(9,lead.v-1))
      else if(abs(bend)<.55)target+=1.3
    }else if(c.pass)lane=c.lane
    else if(pressed)lane+=clamp(bend*5,-2.4,2.4)
    target*=1-.15*miss
    if(this.realistic){
      // Line up before the lip. Steering cannot change the path in flight.
      lane=clamp(lane,-5.1,5.1)
      const d=c.loc.d
      if(d<199){
        target=min(target,32+max(0,110-d)*.14)
        lane=mix(lane,clamp(c.loc.side+1.6,-2,5),smooth(55,103,d))
      }
      if(d>1450&&d<1580){
        target=min(target,21+max(0,1500-d)*.17)
        lane=clamp(lane,-4,3)
      }
    }
    const ahead=sample(c.d+12,c.lane)
    if(nearestBarrier(ahead.x,ahead.z))lane=-c.lane*.6
    c.lane=mix(c.lane,clamp(lane,-6.5,6.5),dt*2.7)
    const point=sample(c.d+max(8,speed*.54),c.lane)
    const steer=angle(atan2(point.x-c.x,c.z-point.z)-c.yaw)
    target*=clamp(1.13-abs(steer)*.75,.48,1)
    if(abs(c.loc.side)>10)target=min(target,21)
    if(this.realistic){
      const look=sample(c.d+max(8,speed*.73),c.lane)
      const error=angle(atan2(look.x-c.x,c.z-look.z)-c.yaw)
      const aim=error*min(8,2.1+speed*.19)+angle(near.theta-c.loc.theta)*.33
      // Preserve lateral grip when correcting a slide instead of spending
      // the entire friction budget accelerating out of the turn.
      const reserve=clamp(1.34-abs(aim)*.64-abs(c.sideSpeed)*.12,.24,1)
      if(abs(c.loc.side)>7)target=min(target,max(16,28-(abs(c.loc.side)-7.5)*3))
      const dv=target-speed
      return {turn:clamp(aim,-1,1),gas:min(reserve,clamp(dv*.43+.21)),brake:clamp(-dv*.39),nitro:reserve===1&&abs(bend)<.105&&speed>25&&dv>(c.pass?1.5:4)&&c.nitro>.35}
    }
    const accel=target-speed
    return {turn:clamp(steer*2.75+angle(near.theta-c.loc.theta)*.33,-1,1),gas:clamp(accel*.46+.31),brake:clamp(-accel*.25),
      nitro:abs(bend)<.19&&speed>30&&accel>2&&c.nitro>.35&&(c.pass||sin(c.d*.022+id)>0)}
  }
  drive(c,k){
    const speed=abs(c.v),v=c.v,side=abs(c.loc.side)
    c.hit=max(0,c.hit-dt*3)
    if(c.impact&&c.impact.life>0)c.impact.life-=dt
    c.ghost=max(0,c.ghost-dt)
    c.wet=c.numContact>0&&wet(c.x,c.z)
    c.off=side>10.9&&branchDistance(c.loc)>5.5
    const traction=c.wet?.985:c.off?.71:1
    const contact=clamp(c.numContact*.33)
    const hand=k.drift&&speed>7&&contact>.1
    c.steer=mix(c.steer,k.turn,min(1,dt*(c.id?10:7.8)))
    c.drift=!!hand&&(abs(c.steer)>.1||abs(c.sideSpeed)>1)
    // Require a fresh press after running dry. Without the latch, one tick
    // of regeneration bought a full tick of boost at half the physics rate.
    const spend=dt*.245
    c.nitroLock=!!(k.nitro&&(c.nitroLock||c.nitro<(c.boost?spend:.03)))
    c.boost=!!(k.nitro&&!c.nitroLock&&k.gas&&v>0&&!k.brake)
    // Ignition is immediate. The jet builds pressure separately from the visible burn.
    c.kick=c.boost&&!c.boostTime ? .2 : max(0,c.kick-dt)
    c.boostTime=c.boost?c.boostTime+dt:0
    c.squat=clamp(c.squat+(c.boost&&contact?dt/.15:-dt/.24))
    c.flame=c.boost?1:max(0,c.flame-dt/.08)
    c.nitro=clamp(c.nitro+(c.boost?-spend:dt*(c.drift?.14:.019)))
    const torque=drivetrain(c,k.gas,dt)
    c.braking=!!(k.brake||hand)
    if(this.realistic){
      c.yaw=angle(c.yaw+tireStep(c,k,dt,torque,hand))
    }else{
      let force=c.cut?0:k.gas*(v<-.3?16:12.9*torque*(1-.007*speed))+(c.boost?17:0)
      force-=k.brake?k.brake*(v>.35?21:6):engineBrake(c)
      if(hand)force-=Math.sign(v)*4.6
      const drag=c.wet?.0023+.00157:c.off?.007:.0023
      c.v=clamp(v+dt*(contact*force*traction-v*speed*drag-.018*v-Math.sin(c.pitch)*8.8),-10,74)
      if(!k.gas&&!k.brake&&speed<.1&&abs(c.pitch)<.08&&contact)c.v=0
      c.ax=mix(c.ax,(c.v-v)/dt,.047)
      const yawRate=min(1.65,2.4/(1+.032*speed))*clamp(speed/6)*Math.sign(v)
      c.omega=mix(c.omega,c.steer*yawRate*(hand?1.38:1)*(.72+.28*traction)*contact,dt*(hand?6:9))
      const turn=c.omega*dt
      c.yaw=angle(c.yaw+turn)
      c.sideSpeed=(c.sideSpeed-turn*c.v)*Math.exp(-dt*(hand?2.45:9.5)*traction*contact)
      c.v+=c.sideSpeed*turn*.62
    }
    const s=sin(c.yaw),a=cos(c.yaw)
    const oldX=c.x,oldZ=c.z
    c.x+=(c.v*s+c.sideSpeed*a)*dt
    c.z+=(-c.v*a+c.sideSpeed*s)*dt
    c.spin-=c.v*dt/.58
    this.breaks?.test(c,oldX,oldZ,this.time)
    this.resolveBarrier(c,oldX,oldZ)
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
        if(c.laps.length===3){c.finish=this.time;c.boost=false;c.flame=c.boostTime=c.kick=c.squat=0}
      }
      c.gate++
    }
    sampleTires(c)
    // The last tire leaving the water starts a 15-second drying interval.
    c.wetness=c.wetMask?1:max(0,c.wetness-dt/15)
    c.mud=c.wetMask?clamp(c.mud+dt*min(.15+speed*.115,2.1)):min(c.mud,c.wetness)
    c.dust=clamp(c.dust+dt*(c.wetMask?-.25:speed*.00018))
    c.score=c.finish?4*length-c.finish*.1:c.d
  }
  resolveBarrier(c,oldX=c.x,oldZ=c.z){
    if(c.ghost>0)return
    const s=sin(c.yaw),a=cos(c.yaw)
    // Original three-disc envelope, no road widening. Correct actual overlap
    // geometrically and cancel only inward normal motion. Repeat only when a
    // correction leaves a different disc in contact with scenery.
    for(let pass=0;pass<4;pass++){
      let best,dx=0,dz=0,r=0,depth=0,disc=0
      for(const offset of [0,1.32,-1.32]){
        const x=c.x+s*offset,z=c.z-a*offset,b=nearestBarrier(x,z,1.19)
        if(!b||c.y>=elevation(b.x,b.z)+b.h)continue
        const X=x-b.x,Z=z-b.z,R=hypot(X,Z),D=b.r+1.19-R
        if(D>depth){best=b;dx=X;dz=Z;r=R;depth=D;disc=offset}
      }
      if(!best)break
      if(r<1e-8){
        // Coincident centers have no geometric normal. Prefer the previous
        // approach position, then oppose motion; never divide a zero vector.
        dx=oldX+s*disc-best.x;dz=oldZ-a*disc-best.z;r=hypot(dx,dz)
        if(r<1e-8){dx=-(c.v*s+c.sideSpeed*a);dz=c.v*a-c.sideSpeed*s;r=hypot(dx,dz)}
        if(r<1e-8){dx=-s;dz=a;r=1}
      }
      const nx=dx/r,nz=dz/r
      c.x+=nx*(depth+.00001);c.z+=nz*(depth+.00001)
      const closing=-normalSpeed(c,nx,nz)
      if(closing>0){
        addNormal(c,nx,nz,closing)
        damage(c,-(nx*a+nz*s)*1.18,(nx*s-nz*a)*1.18-disc,closing,'stone')
      }
    }
  }
  resolveCars(){
    const cars=this.cars
    // Split position correction from velocity constraints. Keep active pairs
    // across iterations; otherwise separation would discard the constraint
    // while a third car is still compressing the pack.
    let pairs
    for(let pass=0;pass<10;pass++){
      let moved=false
      for(let i=0;i<cars.length;i++)for(let j=i+1;j<cars.length;j++){
        const a=cars[i],b=cars[j],contact=pairContact(a,b)
        if(!contact)continue
        const {nx,nz,depth}=contact
        if(!pairs)pairs=[]
        const x=b.x-a.x,z=b.z-a.z
        if(!pairs.some(p=>p.a===a&&p.b===b))pairs.push({a,b,nx,nz,x,z,impulse:0})
        const push=(depth+.00001)*.5
        a.x-=nx*push;a.z-=nz*push;b.x+=nx*push;b.z+=nz*push
        moved=true
      }
      if(!moved)break
    }
    if(!pairs)return
    // Zero restitution, equal masses: close at j=(va-vb)/2, conserve
    // momentum and leave perpendicular components unchanged. A separating
    // overlap gets only positional correction, never a minimum shove.
    for(let pass=0;pass<12;pass++){
      let changed=false
      for(const p of pairs){
        const {a,b,nx,nz}=p,closing=normalSpeed(a,nx,nz)-normalSpeed(b,nx,nz)
        if(closing<=1e-7)continue
        const j=closing*.5
        addNormal(a,nx,nz,-j);addNormal(b,nx,nz,j)
        p.impulse+=j;changed=true
      }
      if(!changed)break
    }
    for(const {a,b,x,z,impulse} of pairs){
      damage(a,(x*cos(a.yaw)+z*sin(a.yaw))*.5,-(x*sin(a.yaw)-z*cos(a.yaw))*.5,impulse)
      damage(b,-(x*cos(b.yaw)+z*sin(b.yaw))*.5,(x*sin(b.yaw)-z*cos(b.yaw))*.5,impulse)
      a.y=max(a.y,elevation(a.x,a.z)-.097);b.y=max(b.y,elevation(b.x,b.z)-.097)
    }
  }
  tick(keys=idle,auto=false){
    this.time+=dt
    for(const c of this.cars){
      if(c.finish)continue
      this.drive(c,c.id||auto?this.driver(c):keys)
    }
    for(const a of this.cars){
      a.position=1
      for(const b of this.cars)if(b.score>a.score)a.position++
    }
    this.resolveCars()
  }
}
