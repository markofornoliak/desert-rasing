// Self-contained AudioWorklet module. Node also renders this exact mixer for the WAVs.
const tau=2*Math.PI
// 1-8-4-3-6-5-7-2. Each bank gets 90, 180 and 270 degree gaps.
// Unequal header paths delay the right bank at the collector.
const bank=[-1,1,1,-1,1,-1,-1,1]
const strength=[1,.77,.94,.89,.73,.97,.81,.91]

// Damped sinusoidal response to an impulse. The pipe and air box dimensions
// stay fixed as crank speed changes.
class Resonator {
  constructor(rate,hz,decay){this.tune(rate,hz,decay)}
  tune(rate,hz,decay){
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
    this.shiftCut=0
    this.slew=1-Math.exp(-1/(.016*rate))
    this.hp=1-Math.exp(-tau*31/rate)
    this.burn=Math.exp(-1/(.0014*rate))
    this.decay=Math.exp(-1/(.021*rate))
    // Long open pipes, short headers, high intake and muffled truck combinations.
    const size=[1,1.07,1.24,1.42,.74,.89][id]
    this.throat=[1,.7,.9,1.26,.4,.65][id]
    this.muffler=[1,.8,1.26,.93,.58,1.14][id]
    this.fundamental=new Resonator(rate,84*size,.012)
    this.induction=new Resonator(rate,362*size,.0035)
    this.gearPhase=0
    this.cam=0
    this.coast=0
    this.coastPole=1-Math.exp(-tau*255/rate)
    this.player=!id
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
    if(!frame){
      this.target=null;this.shiftCut=0;this.clunk=0;this.popIn=0
      return
    }
    const {rpm,throttle,shifts,cut}=frame
    if(frame.boost&&!this.target?.boost)this.crack=1
    // A shift count is persistent even when a slow display frame misses the
    // entire 150 ms physics cut. Reproduce the cut on this voice only. An
    // observed live cut supplies its remaining duration (including blips).
    // First/rejoining voices take the count as their baseline, not a clack.
    if(this.target&&shifts>this.shifts){
      this.clunk=1
      this.shiftCut=Math.round(this.rate*(cut>0?cut:.14))
    }
    this.shifts=shifts
    if(this.target&&this.pedal>.55&&throttle<.16&&!cut&&rpm>2800&&this.random()<.54){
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
      const recoveredCut=this.shiftCut>0&&!t?.cut
      if(this.shiftCut>0)this.shiftCut--
      this.load+=((recoveredCut?0:gas)-this.load)*this.slew
      this.left+=(l-this.left)*this.slew
      this.right+=(r-this.right)*this.slew
      const load=this.load
      const idle=Math.max(0,Math.min(1,(1550-this.rpm)/600))
      this.cam+=this.rpm/(120*this.rate)
      if(this.cam>=1)this.cam--
      this.phase+=this.rpm/(15*this.rate)*(1+idle*.028*Math.sin(this.cam*tau))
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
      const pressure=this.fundamental.tick(.62*blast+.72*difference)
      const exhaustNote=.51*bass+.25*pressure+this.bark.tick(blast)*(.43+.37*load)*this.muffler
      const intake=this.throat*(this.induction.tick(fire+.23*air)*.33+this.intake.tick(fire+.19*air)*.62)
      const mechanical=this.valves.tick(fire+air*.38)*(.084+.13*high)
      const level=(.24+.76*load+.22*idle)*Math.sqrt(3300/Math.max(1500,this.rpm))
      // Keep valve train and gear mesh audible through a torque cut. Smooth
      // changes in mesh speed and mask the narrow component with bearing noise.
      let box=0
      if(this.player){
        this.gearPhase+=this.rpm*(12+(t?.gear??1))/(60*this.rate)
        if(this.gearPhase>=1)this.gearPhase--
        box=.025*high*(.3+load)*Math.sin(tau*this.gearPhase)*(1+air)
      }
      const combustion=(exhaustNote+intake*(.22+.78*load))*level+mechanical
      // Closed butterflies soften the high-frequency edge on overrun.
      // Keep transmission, shift and nitro transients outside the filter.
      this.coast+=(combustion-this.coast)*this.coastPole
      const closure=(1-load)*(1-load)*(.62-.25*idle)
      const body=combustion+closure*(this.coast*1.35-combustion)+box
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
      const x=exhaust+body+.64*clack+noise*(this.pop*.78+this.clunk*.28)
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

// The same bounded mixer runs in AudioWorklet and the main-thread fallback.
// A short burst excites a damped body mode. Fibres tear in several staggered
// snaps, water has a broad slap and sparse, independently timed trailing drops.
const strikes={
  metal:[612,.092,.73,.68],stone:[177,.055,1.15,.84],suspension:[79,.069,1.26,.24],
  cactus:[348,.036,.65,1.24],splash:[122,.095,1.14,.86],drops:[1060,.24,.13,.31]
}
class Strike {
  life=0
  ring=new Resonator(48000,200,.01)
  start(e,delay,rate,seed){
    const [hz,decay,body,grain]=strikes[e.kind]
    this.kind=e.kind
    this.delay=Math.max(0,Math.round(delay*rate))
    this.priority=e.axle===0||e.axle===1?1:0;this.power=e.power
    this.life=Math.floor(rate*decay*5)
    this.attack=0;this.env=1;this.burst=0;this.low=0
    this.seed=seed
    this.body=body*e.power;this.grain=grain*e.power
    this.left=Math.sqrt(1-e.pan);this.right=Math.sqrt(1+e.pan)
    this.decay=Math.exp(-1/(rate*decay))
    this.pole=1-Math.exp(-tau*(e.kind==='splash'?1800:e.kind==='stone'?900:5100)/rate)
    this.fall=Math.exp(-1/(rate*.004))
    this.chance=(e.kind==='drops'?52:138)/rate
    this.ring.tune(rate,hz*(.84+.32*(seed%101)/100),decay*.37)
  }
  mix(left,right){
    for(let i=0;i<left.length&&this.life;i++){
      if(this.delay){this.delay--;continue}
      this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0
      const n=this.seed/2147483648-1
      const fire=this.env===1||n<2*this.chance-1
      if(fire)this.burst=1
      this.low+=(n-this.low)*this.pole
      const energy=this.kind==='drops'?this.burst:this.kind==='cactus'?.22+.78*this.burst:.52+.48*this.burst
      this.attack+=.17*(1-this.attack)
      const x=this.attack*this.env*(this.grain*this.low*energy+this.body*this.ring.tick(fire?this.env===1?1:.19:0))
      left[i]+=x*this.left;right[i]+=x*this.right
      this.env*=this.decay;this.burst*=this.fall;this.life--
    }
  }
}

class Road {
  constructor(rate){
    this.rate=rate
    this.slots=Array.from({length:16},()=>new Strike())
    this.cursor=0
    this.clock=0;this.lastEventTime=-Infinity;this.lastEventSample=0
    this.seed=8467
    this.slew=1-Math.exp(-1/(rate*.037))
    this.wind=this.clay=this.sand=this.gravel=this.skid=this.water=0
    this.air=this.bed=this.hiss=this.spray=this.pebble=0
    this.airPole=1-Math.exp(-tau*670/rate)
    this.bedPole=1-Math.exp(-tau*268/rate)
    this.hissPole=1-Math.exp(-tau*3500/rate)
    this.waterPole=1-Math.exp(-tau*1350/rate)
    this.scrub=new Resonator(rate,975,.0017)
  }
  set(road,events,reset){
    this.target=road
    if(reset){
      for(const slot of this.slots)slot.life=0
      this.lastEventTime=-Infinity;this.lastEventSample=this.clock
    }
    if(!events?.length)return
    // Keep real timestamp differences, including a full slow physics frame.
    // Very old events from a long manual QA advance are stale: discard, do
    // not compress them all onto one sample. The live frame cap is 250 ms.
    const end=events[events.length-1].time
    let first=0
    while(first+1<events.length&&end-events[first].time>.250001)first++
    const start=events[first].time,span=Math.round((end-start)*this.rate)
    const gap=start-this.lastEventTime
    let origin=this.clock
    // A second delivery may arrive while a later axle from the first is
    // still waiting. Maintain chronological sample positions across it.
    if(gap>=0&&gap<=.250001&&this.lastEventSample>=this.clock){
      const next=this.lastEventSample+Math.round(gap*this.rate)
      if(next+span<=this.clock+Math.round(.5*this.rate))origin=next
    }
    for(let i=first;i<events.length;i++){
      const e=events[i],at=origin+Math.round((e.time-start)*this.rate)
      const priority=e.axle===0||e.axle===1?1:0
      // The bank is fixed at 16 voices. Prefer free slots, else the quietest
      // expendable tail, never sacrifice a pending player axle for a rival.
      let slot=null,weakest=Infinity
      for(const v of this.slots){
        if(!v.life){slot=v;weakest=-1;break}
        const rank=v.priority*2+v.power*v.env
        if(rank<weakest){slot=v;weakest=rank}
      }
      this.cursor++
      if(slot&&priority*2+e.power>=weakest)
        slot.start(e,(at-this.clock)/this.rate,this.rate,1231+this.cursor*317)
    }
    this.lastEventTime=end;this.lastEventSample=origin+span
  }
  noise(){
    this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0
    return this.seed/2147483648-1
  }
  mix(left,right){
    const t=this.target,k=this.slew
    // A discrete strike or trailing drop does not require the continuous
    // road signal. Also advance this audio clock over silent blocks.
    if(t||this.wind+this.clay+this.water+this.skid+this.sand+this.gravel>=1e-6)
    for(let i=0;i<left.length;i++){
      this.wind+=((t?.wind||0)-this.wind)*k
      this.clay+=((t?.clay||0)-this.clay)*k
      this.sand+=((t?.sand||0)-this.sand)*k
      this.gravel+=((t?.gravel||0)-this.gravel)*k
      this.skid+=((t?.skid||0)-this.skid)*k
      this.water+=((t?.water||0)-this.water)*k
      const n=this.noise(),g=this.noise(),w=this.noise()
      this.air+=(n-this.air)*this.airPole
      this.bed+=(g-this.bed)*this.bedPole
      this.hiss+=(g-this.hiss)*this.hissPole
      this.spray+=(w-this.spray)*this.waterPole
      this.pebble=n<-.995?g:this.pebble*.954
      const rolling=this.clay*(.24*this.bed+.026*this.hiss)
      const loose=this.sand*(.17*this.hiss+.08*this.bed)+this.gravel*this.pebble*g*.41
      const slide=this.scrub.tick(g*.048)*this.skid
      const wash=this.water*(this.spray*.54+w*.067)
      const centre=rolling+loose+slide+wash+.19*this.wind*this.air
      const sides=this.wind*n*.012+this.water*g*.026
      left[i]+=centre+sides;right[i]+=centre-sides
    }
    for(const slot of this.slots)if(slot.life)slot.mix(left,right)
    this.clock+=left.length
  }
}

export class Engines {
  constructor(rate){
    this.road=new Road(rate)
    this.voices=Array.from({length:6},(_,id)=>new V8(rate,id))
    this.delay=new Float32Array(Math.round(rate*.174))
    this.early=Math.round(rate*.061)
    this.head=this.echo=this.send=this.reflection=0
    this.slew=1-Math.exp(-1/(rate*.04))
  }
  set({cars,echo,road,events,reset}){
    this.road.set(road,events,reset)
    if(reset)this.delay.fill(0)
    for(let i=0;i<this.voices.length;i++)this.voices[i].set(cars[i])
    this.send=echo
  }
  render(left,right){
    left.fill(0);right.fill(0)
    for(const voice of this.voices)voice.mix(left,right)
    this.road.mix(left,right)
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
