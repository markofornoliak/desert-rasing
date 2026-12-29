import {gravity,waterDepth,min,max,sin,cos,clamp} from './course.js'
import {dt} from './race.js'

// One fixed grid across presets. Switching quality cannot erase an AI wake.
// c_max * step / dx = 0.144 at the 21 cm centre of the ford.
const ticks=4,step=dt*ticks,dx=1/3,width=288,height=180,count=width*height
const gamma=.61,damping=1-gamma*step
export const waveSpeed=depth=>Math.sqrt(gravity*depth)
export const halfAngle=(speed,c)=>speed>c?Math.asin(c/speed):0

export class Waves{
  width=width
  height=height
  dx=dx
  step=step
  h=new Float32Array(count)
  previous=new Float32Array(count)
  depth=new Float32Array(count)
  foam=new Float32Array(count)
  pixels=new Uint8ClampedArray(count*4)
  constructor(bed=waterDepth){
    this.bed=bed
    for(let i=0;i<count;i++){
      const x=381+(i%width+.5-width/2)*dx
      const z=-8+(Math.floor(i/width)+.5-height/2)*dx
      if(i>=width&&i<count-width&&i%width>0&&i%width<width-1)this.depth[i]=bed(x,z)
    }
    this.clear()
  }
  clear(){
    this.h.fill(0);this.previous.fill(0);this.foam.fill(0)
    this.ticks=this.remaining=0
    this.dirty=true
  }
  // Integrate an impulse of F as an initial vertical velocity. Bilinear
  // deposition avoids snapping the moving sources between grid points.
  add(i,weight,impulse,froth){
    if(this.depth[i]<=0)return
    this.previous[i]-=weight*impulse*step
    if(froth*weight>.07)this.foam[i]=4
  }
  impulse(x,z,velocity,froth){
    const u=(x-381)/dx+width/2-.5,v=(z+8)/dx+height/2-.5
    const a=u%1,b=v%1,i=Math.floor(u)+width*Math.floor(v)
    this.add(i,(1-a)*(1-b),velocity,froth)
    this.add(i+1,a*(1-b),velocity,froth)
    this.add(i+width,(1-a)*b,velocity,froth)
    this.add(i+width+1,a*b,velocity,froth)
  }
  disturb(x,z,depth,speed,s,a,leading){
    this.remaining=8
    const pressure=clamp(speed/13)*clamp(depth/.1)
    const strength=pressure*min(1.8,speed*dt/dx)*.74
    // A trough under the tire displaces water along the two normals to
    // the supercritical wedge. After release the finite differences carry
    // those wave fronts independently of the wheel and its future course.
    const theta=halfAngle(speed,waveSpeed(this.bed(x,z)))
    const width=.44*cos(theta),ahead=.44*sin(theta)
    this.impulse(x,z,-strength,pressure)
    const u=x+s*ahead,v=z-a*ahead
    this.impulse(u+width*a,v+width*s,.5*strength,pressure*.48)
    this.impulse(u-width*a,v-width*s,.5*strength,pressure*.48)
    // The leading pair also piles a crest ahead of the contact patch.
    if(leading){
      const lead=.62+.29*pressure
      this.impulse(x+lead*s,z-lead*a,.68*strength,pressure)
      this.impulse(x+.38*s,z-.38*a,-.68*strength,0)
    }
  }
  tick(){
    if(!this.remaining||++this.ticks<ticks)return
    this.ticks=0
    this.remaining-=step
    if(this.remaining<=0){this.clear();return}
    this.advance()
  }
  advance(){
    const {h,depth,foam,previous:out}=this
    const coefficient=gravity*(step/dx)**2
    for(let i=width+1;i<count-width-1;i++){
      const H=depth[i]
      if(!H)continue
      const lap=h[i-1]+h[i+1]+h[i-width]+h[i+width]-4*h[i]
      const next=h[i]+damping*(h[i]-out[i])+H*coefficient*lap
      // Limit breaking crests to local depth, including overlapping tires.
      out[i]=min(H*.72,max(-H*.72,next))
      foam[i]=max(0,foam[i]-step)
    }
    this.previous=h;this.h=out;this.dirty=true
  }
  // Normal slopes, foam coverage and signed surface displacement. No float
  // texture/filter extension is needed, including on mobile WebGL 2.
  pack(){
    const {h,foam,pixels}=this
    for(let i=0;i<count;i++){
      if(!this.depth[i]){
        pixels[4*i]=pixels[4*i+1]=pixels[4*i+3]=128
        continue
      }
      pixels[4*i]=128+(h[i-1]-h[i+1])*128/dx
      pixels[4*i+1]=128+(h[i-width]-h[i+width])*128/dx
      const life=min(1,foam[i]/3.5)
      pixels[4*i+2]=255*life*(.6+.4*life)
      pixels[4*i+3]=128+h[i]*800
    }
    this.dirty=false
  }
}
