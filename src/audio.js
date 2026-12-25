import {clamp,sin,PI,abs,rng} from './course.js'

// All effects are original synthetic loops and transients. The AudioContext is born in a tap handler.
export class Motor {
  active=false
  activate(enabled){
    const Context=window.AudioContext||window.webkitAudioContext
    if(!Context)return
    if(!this.ctx&&enabled){
      try{
        const ctx=this.ctx=new Context()
        this.master=ctx.createGain();this.master.gain.value=0
        const comp=ctx.createDynamicsCompressor()
        this.master.connect(comp);comp.connect(ctx.destination)
        const random=rng(8467)
        const buffer=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate)
        const data=buffer.getChannelData(0)
        for(let i=0;i<data.length;i++)data[i]=random()*2-1
        const source=(buf,kind,hz,q)=>{
          const s=ctx.createBufferSource(),g=ctx.createGain(),f=ctx.createBiquadFilter()
          s.buffer=buf;s.loop=true;f.type=kind;f.frequency.value=hz;f.Q.value=q;g.gain.value=0
          s.connect(f);f.connect(g);g.connect(this.master);s.start()
          return {rate:s.playbackRate,gain:g.gain,hz:f.frequency}
        }
        // 8 uneven exhaust impulses per 720 degree cycle, loop reference 1200 rpm.
        const pcm=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.2),ctx.sampleRate)
        const ch=pcm.getChannelData(0)
        for(let i=0;i<ch.length;i++){
          const phase=i/ch.length*16,t=phase%1
          const envelope=[1,.72,.91,.54,1,.86,.61,.77][(phase|0) & 7]||.87
          ch[i]=envelope*Math.exp(-t*3.1)*(sin(t*PI*2)+.32*sin(t*PI*5)+.19*(random()-.5))+.16*sin(phase*PI)+.13*sin(phase*PI*.5)
        }
        this.engine=source(pcm,'lowpass',690,.55)
        this.pipe=source(pcm,'lowpass',430,.84)
        this.wheels=source(buffer,'bandpass',540,1.3)
        this.wind=source(buffer,'lowpass',325,.55)
        this.turbo=source(buffer,'bandpass',2150,.8)
        this.hit=source(buffer,'lowpass',152,2)
      }catch{this.ctx=null;return}
    }
    if(!this.ctx)return
    this.active=enabled
    if(enabled&&this.ctx.state!=='running')this.ctx.resume().catch(()=>{})
    this.master.gain.setTargetAtTime(enabled?.48:0,this.ctx.currentTime,.033)
  }
  tone(final){
    if(!this.ctx||!this.active)return
    const c=this.ctx,s=c.createOscillator(),g=c.createGain(),now=c.currentTime
    s.frequency.value=final?920:510
    g.gain.setValueAtTime(.17,now);g.gain.exponentialRampToValueAtTime(.001,now+(final?.52:.19))
    s.connect(g);g.connect(this.master);s.start();s.stop(now+.6)
    s.onended=()=>{s.disconnect();g.disconnect()}
  }
  update(c,driving){
    if(!this.ctx||!this.active)return
    const t=this.ctx.currentTime,v=clamp(abs(c.v)/55),rate=c.rpm/1200
    const set=(p,x)=>p.setTargetAtTime(x,t,.055)
    set(this.engine.rate,rate);set(this.engine.gain,driving?.42:.13)
    set(this.pipe.rate,rate*.504);set(this.pipe.gain,driving?.39:.10)
    set(this.engine.hz,310+rate*174)
    set(this.wind.gain,.091+.362*v);set(this.wind.hz,210+1040*v)
    set(this.wheels.gain,c.air>0?0:c.wet?.66:c.drift?.56:v*(c.off?.36:.145))
    set(this.wheels.hz,c.wet?2250:c.drift?1110:398)
    set(this.turbo.gain,c.boost?.29:0);set(this.hit.gain,c.hit*1.6)
  }
  dispose(){this.ctx?.close().catch(()=>{})}
}
