import {CatmullRomCurve3,Vector3} from 'three'
import {createNoise2D} from 'simplex-noise'
export const {sin,cos,atan2,abs,hypot,min,max,sqrt,PI}=Math
export const clamp=(v,a=0,b=1)=>max(a,min(v,b))
export const mix=(a,b,t)=>a+(b-a)*t
export const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
export const wrap=(v,L)=>((v%L)+L)%L
export const angle=a=>atan2(sin(a),cos(a))
export function rng(seed){return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)}
const noise=createNoise2D(rng(4321))
const path=new CatmullRomCurve3([
  [0,0],[0,-110],[5,-210],[55,-288],[148,-330],[235,-321],[310,-260],
  [405,-257],[484,-182],[470,-85],[380,-12],[370,80],[438,182],
  [409,268],[315,288],[237,244],[159,277],[64,253],[-32,162],[-20,84]
].map(([x,z])=>new Vector3(x,0,z)),true)
path.arcLengthDivisions=2400
export const length=path.getLength(),count=720,step=length/count,gateCount=12
export const line=path.getSpacedPoints(count).slice(0,count)
for(let i=0;i<count;i++){
  const p=line[i],q=line[(i+1)%count],a=line[wrap(i-1,count)]
  p.dx=q.x-p.x;p.dz=q.z-p.z;p.inv=1/(p.dx*p.dx+p.dz*p.dz)
  p.theta=atan2(q.x-a.x,a.z-q.z)
}
export function sample(d,side=0){
  const n=wrap(d/step,count),i=n|0,p=line[i],t=n-i,q=line[(i+1)%count]
  const theta=p.theta+angle(q.theta-p.theta)*t
  return {x:p.x+p.dx*t+cos(theta)*side,z:p.z+p.dz*t+sin(theta)*side,theta}
}
export function project(x,z,start=0,end=count){
  let best=Infinity,at=0,t=0
  for(let k=start;k<end;k++){
    const i=(k+count)%count,p=line[i],dx=x-p.x,dz=z-p.z
    const a=clamp((dx*p.dx+dz*p.dz)*p.inv)
    const b=dx-p.dx*a,c=dz-p.dz*a,r=b*b+c*c
    if(r<best){best=r;at=i;t=a}
  }
  const p=line[at],q=line[(at+1)%count],theta=p.theta+angle(q.theta-p.theta)*t
  return {at,d:(at+t)*step,side:((x-p.x)*cos(theta)+(z-p.z)*sin(theta)<0?-1:1)*sqrt(best),theta}
}
export const waterY=-.38
export const basin=(x,z)=>((x-381)/48)**2+((z+8)/29)**2
export const wet=(x,z)=>basin(x,z)<.82
// Two narrower alternate lines cut inside bends. Both share the ordered checkpoint distance.
export const branches=[[180,400,29],[1180,1420,37]]
export function cutAt(d){
  d=wrap(d,length)
  for(const [a,b,height] of branches){
    if(d>a&&d<b)return height*sin(PI*(d-a)/(b-a))**2
  }
  return 0
}
export function branchDistance(point){
  const shift=cutAt(point.d)
  return shift>0?abs(point.side-shift):100
}
export const shortcut=(x,z)=>branchDistance(project(x,z))<9
export function steering(p,turn,drift,assist=true){
  if(!assist||p.v<5||drift)return turn
  const side=p.loc.side
  const d=p.d+max(8,p.v*.54)
  const cut=branchDistance(p.loc)<8&&side>9
  const t=sample(d,cut?cutAt(d):clamp(side,-4,4))
  const error=angle(atan2(t.x-p.x,p.z-t.z)-p.yaw)
  const guide=clamp(error*1.35,-.38,.38)
  return clamp(turn+guide*(turn?.18:1),-1,1)
}
export function elevation(x,z){
  const b=basin(x,z),g=smooth(62,202,hypot(x,z))
  const wave=noise(x*.006,z*.006)*5.2+noise(x*.022,z*.022)*.44+noise(x*.066,z*.066)*.095
  const base=(g*.93+.07)*wave
  let y=mix(-.59+.26*b,base,smooth(.83,2.4,b))
  if(abs(x)<17&&z<-122&&z>-146) y+=smooth(17,8,abs(x))*clamp((-z-122)/16)**1.55*smooth(146,139,-z)*2.65
  if(x>210&&x<236&&abs(z-249)<24)y+=smooth(24,7,abs(z-249))*clamp((236-x)/18)**1.4*smooth(210,217,x)*2.4
  return y
}
export const gates=Array.from({length:gateCount},(_,i)=>sample(i*length/gateCount))
export const obstacles=[]
export function obstacle(x,z,r,h=3){obstacles.push({x,z,r,h})}
export function nearestBarrier(x,z){
  for(const p of obstacles)if(abs(p.x-x)<p.r+1&&abs(p.z-z)<p.r+1&&hypot(p.x-x,p.z-z)<p.r+1)return p
}
export const profiles=[
  {name:'You',paint:0x11cec2,speed:57,pace:1,lane:0},
  {name:'Vega',paint:0xabb7bb,speed:45,pace:1.04,lane:1.1},
  {name:'Rook',paint:0xff4825,speed:43,pace:1.01,lane:4.7},
  {name:'Jett',paint:0xffb02c,speed:46,pace:1.06,lane:-4.6},
  {name:'Bishop',paint:0xeee1bc,speed:39,pace:.93,lane:-3.2},
  {name:'Flint',paint:0x465269,speed:41,pace:.98,lane:3.4}
]
