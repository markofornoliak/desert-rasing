// Self-contained AudioWorklet module. Node also renders this exact mixer for the WAVs.
const tau=2*Math.PI
// 1-8-4-3-6-5-7-2. Each bank gets 90, 180 and 270 degree gaps.
// Unequal header paths delay the right bank at the collector.
const bank=[-1,1,1,-1,1,-1,-1,1]
const strength=[1,.77,.94,.89,.73,.97,.81,.91]

// Damped sinusoidal response to an impulse. The pipe and air box dimensions
// stay fixed as crank speed changes.
class Resonator {
  constructor(rate,hz,decay){
    const w=tau*hz/rate,r=Math.exp(-1/(rate*decay))
    this.a=2*r*Math.cos(w);this.b=r*r;this.gain=Math.sin(w)
    this.y=this.z=0
  }
  tick(x){
    const y=this.a*this.y-this.b*this.z+this.gain*x
    this.z=this.y;this.y=y
    return y
  }
}

class V8 {
  constructor(rate,id){
    this.rate=rate
    this.seed=14263+id*7419
    this.phase=this.random()
    this.index=id
    this.period=1
    this.rpm=900
    this.load=this.left=this.right=this.low=this.dc=0
    this.turbulence=this.pop=this.clunk=this.popIn=0
    this.shifts=0
    this.slew=1-Math.exp(-1/(.016*rate))
    this.hp=1-Math.exp(-tau*31/rate)
    this.burn=Math.exp(-1/(.0014*rate))
    this.decay=Math.exp(-1/(.021*rate))
    const size=[1,.96,1.08,1.14,.86,.92][id]
    this.pipe=new Resonator(rate,118*size,.009)
    this.header=new Resonator(rate,163*size,.005)
    this.collector=new Resonator(rate,257*size,.004)
    this.bark=new Resonator(rate,475*size,.0018)
    this.intake=new Resonator(rate,816*size,.0018)
    this.jet=this.crack=this.rush=this.rumble=0
    this.ignition=new Resonator(rate,93,.027)
    this.jetSlew=1-Math.exp(-1/(.035*rate))
    this.bassPole=1-Math.exp(-tau*205/rate)
    this.airPole=1-Math.exp(-tau*1740/rate)
    this.gearbox=new Resonator(rate,328*size,.016)
    this.valves=new Resonator(rate,1540*size,.0011)
  }
  random(){
    this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0
    return this.seed/4294967296
  }
  set(frame){
    if(!frame){this.target=null;return}
    const {rpm,throttle,shifts,cut}=frame
    if(frame.boost&&!this.target?.boost)this.crack=1
    if(shifts>this.shifts)this.clunk=1
    this.shifts=shifts
    if(this.pedal>.55&&throttle<.16&&!cut&&rpm>2800&&this.random()<.54){
      this.popIn=Math.round(this.rate*(.045+.15*this.random()))
    }
    this.pedal=throttle
    this.filter=1-Math.exp(-tau*frame.hz/this.rate)
    this.target=frame
  }
  mix(left,right){
    const t=this.target
    if(!t&&this.left+this.right<.0001)return
    const l=t?.left??0,r=t?.right??0
    const speed=t?.rpm??900,gas=t?.load??0
    for(let i=0;i<left.length;i++){
      this.rpm+=(speed-this.rpm)*this.slew
      this.load+=(gas-this.load)*this.slew
      this.left+=(l-this.left)*this.slew
      this.right+=(r-this.right)*this.slew
      const load=this.load
      const idle=Math.max(0,Math.min(1,(1550-this.rpm)/600))
      this.phase+=this.rpm/(15*this.rate)
      let fire=0,difference=0
      if(this.phase>=this.period){
        this.phase-=this.period
        const j=this.index,next=(j+1)&7
        const jitter=this.random()-.5
        this.period=1+(bank[next]-bank[j])*.075+jitter*(.026+.13*idle)
        fire=strength[j]*(1+(.21+.31*idle)*(this.random()-.5))
        difference=fire*bank[j]
        this.index=next
        this.turbulence=fire
      }
      if(this.popIn>0&&--this.popIn===0){fire+=2.3;this.pop=1}
      const noise=this.random()*2-1
      const air=noise*(this.turbulence+.08)
      const blast=fire+air*.047+this.pop*noise*.23
      // Separated banks leave a low, uneven pressure wave even when the
      // combined firing rate is near the collector resonance at high revs.
      const high=Math.min(1,this.rpm/6300)
      const bass=this.pipe.tick(blast)+.66*this.collector.tick(blast)
        +(.21+.74*high)*this.header.tick(difference)
      const rasp=this.bark.tick(blast)+.68*this.intake.tick(fire+.14*air)
      const edge=this.valves.tick(blast+air*.33)
      const body=bass*.49+rasp*(.53+.43*load)+edge*(.24+.28*load)
      const level=(.24+.76*load+.22*idle)*Math.sqrt(3300/Math.max(1500,this.rpm))
      const clack=this.clunk?this.gearbox.tick(this.clunk===1?1:0):0
      // A pressure pulse and a short broadband crack precede the sustained
      // turbulent exhaust. Both travel through the same pan and distance filter as the V8.
      let exhaust=0
      if(t?.boost||this.jet>1e-5||this.crack){
        this.jet+=((t?.boost?1:0)-this.jet)*this.jetSlew
        this.rumble+=(noise-this.rumble)*this.bassPole
        this.rush+=(noise-this.rush)*this.airPole
        const thump=this.ignition.tick(this.crack===1?1:0)
        exhaust=thump*2.7+this.crack*noise*2.1+this.jet*(this.rumble*4.2+this.rush*1.04+noise*.21)
        this.crack=this.crack>1e-6?this.crack*this.decay:0
      }
      const x=exhaust+body*level+.64*clack+noise*(this.pop*.78+this.clunk*.28)
      this.turbulence*=this.burn
      this.pop=this.pop>1e-6?this.pop*this.decay:0
      this.clunk=this.clunk>1e-6?this.clunk*this.decay:0
      this.low+=(x-this.low)*this.filter
      this.dc+=(this.low-this.dc)*this.hp
      const sample=this.low-this.dc
      left[i]+=sample*this.left
      right[i]+=sample*this.right
    }
  }
}

export class Engines {
  constructor(rate){
    this.voices=Array.from({length:6},(_,id)=>new V8(rate,id))
    this.delay=new Float32Array(Math.round(rate*.174))
    this.early=Math.round(rate*.061)
    this.head=this.echo=this.send=this.reflection=0
    this.slew=1-Math.exp(-1/(rate*.04))
  }
  set({cars,echo}){
    for(let i=0;i<this.voices.length;i++)this.voices[i].set(cars[i])
    this.send=echo
  }
  render(left,right){
    left.fill(0);right.fill(0)
    for(const voice of this.voices)voice.mix(left,right)
    const delay=this.delay
    for(let i=0;i<left.length;i++){
      const j=this.head,late=delay[j],early=delay[(j+delay.length-this.early)%delay.length]
      this.echo+=(this.send-this.echo)*this.slew
      this.reflection+=.21*((left[i]+right[i])*.5*this.echo+late*.28-this.reflection)
      if(Math.abs(this.reflection)<1e-9)this.reflection=0
      delay[j]=this.reflection
      this.head=(j+1)%delay.length
      left[i]=.94*Math.tanh(left[i]+.37*early+.16*late)
      right[i]=.94*Math.tanh(right[i]+.17*early+.35*late)
    }
  }
}

if(typeof registerProcessor==='function'){
  registerProcessor('dust-v8',class extends AudioWorkletProcessor {
    constructor(){
      super()
      this.engines=new Engines(sampleRate)
      this.port.onmessage=e=>this.engines.set(e.data)
    }
    process(inputs,outputs){
      this.engines.render(outputs[0][0],outputs[0][1])
      return true
    }
  })
}
