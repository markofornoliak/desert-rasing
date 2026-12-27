import {clamp,sin,cos,abs,rng,hypot,smooth} from './course.js'

// Project a car's world velocity onto the listener-to-source ray.
function radial(c,x,y,z){
  const s=sin(c.yaw),a=cos(c.yaw)
  return (c.v*s+c.sideSpeed*a)*x+c.vy*y+(c.sideSpeed*s-c.v*a)*z
}

export function engineFrame(player,cars){
  const d=player.loc.d
  const canyon=smooth(370,470,d)*smooth(800,660,d)
  const arch=smooth(43,5,abs(d-440))
  const echo=Math.max(arch,.56*canyon)
  const voices=[]
  for(const c of cars){
    if(c.finish)continue
    let left=.29,right=.29,hz=9500,rpm=c.rpm
    if(c!==player){
      const dx=c.x-player.x,dy=c.y-player.y,dz=c.z-player.z
      const distance=Math.max(1,hypot(dx,dy,dz))
      if(distance>=95)continue
      const x=dx/distance,y=dy/distance,z=dz/distance
      const pan=(x*cos(player.yaw)+z*sin(player.yaw))*.94
      const behind=z*cos(player.yaw)-x*sin(player.yaw)
      const gain=.22*smooth(95,65,distance)/(1+distance*.115)
      left=gain*Math.sqrt(1-pan);right=gain*Math.sqrt(1+pan)
      hz=530+7000/(1+distance*.13+Math.max(0,behind))
      rpm*=clamp((343+radial(player,x,y,z))/(343+radial(c,x,y,z)),.72,1.38)
    }
    const {shifts,throttle,cut,blip}=c
    const load=cut?blip:throttle
    voices[c.id]={rpm,throttle,load,cut,shifts,left,right,hz}
  }
  return {cars:voices,echo}
}

const moduleURL=new URL('./v8-worklet.js',import.meta.url)
async function createEngines(ctx){
  if(ctx.audioWorklet){
    await ctx.audioWorklet.addModule(moduleURL.href)
    const node=new AudioWorkletNode(ctx,'dust-v8',{numberOfInputs:0,outputChannelCount:[2]})
    node.onprocessorerror=()=>console.error('V8 processor failed')
    return {node,set:frame=>node.port.postMessage(frame)}
  }
  // HTTP LAN previews lack a secure context. Keep the same sound there.
  const {Engines}=await import(/* @vite-ignore */ moduleURL.href)
  const mixer=new Engines(ctx.sampleRate),node=ctx.createScriptProcessor(1024,0,2)
  node.onaudioprocess=({outputBuffer:b})=>mixer.render(b.getChannelData(0),b.getChannelData(1))
  return {node,set:frame=>mixer.set(frame)}
}

// The AudioContext is born in a tap handler.
export class Motor {
  active=false
  activate(enabled){
    const Context=window.AudioContext||window.webkitAudioContext
    if(!Context)return
    if(!this.ctx&&enabled){
      try{
        const ctx=this.ctx=new Context()
        this.master=ctx.createGain();this.master.gain.value=0
        const hp=ctx.createBiquadFilter(),limit=ctx.createWaveShaper()
        hp.type='highpass';hp.frequency.value=26
        // Smooth knee above -4 dBFS, including simultaneous impacts and boost.
        limit.curve=Float32Array.from({length:4097},(_,i)=>{
          const x=(i/2048-1)*3
          return abs(x)<.62?x:Math.sign(x)*(.62+.33*Math.tanh((abs(x)-.62)/.33))
        })
        const trim=ctx.createGain();trim.gain.value=1/3
        this.master.connect(hp).connect(trim).connect(limit).connect(ctx.destination)
        createEngines(ctx).then(engine=>{
          if(ctx.state==='closed')return
          this.engine=engine
          engine.node.connect(this.master)
          if(this.latest)engine.set(this.latest)
        }).catch(e=>console.error('V8 audio unavailable',e))
        const random=rng(8467)
        const buffer=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate)
        const data=buffer.getChannelData(0)
        for(let i=0;i<data.length;i++)data[i]=random()*2-1
        const source=(buf,kind,hz,q)=>{
          const s=ctx.createBufferSource(),g=ctx.createGain(),f=ctx.createBiquadFilter()
          s.buffer=buf;s.loop=true;f.type=kind;f.frequency.value=hz;f.Q.value=q;g.gain.value=0
          s.connect(f);f.connect(g);g.connect(this.master);s.start()
          return {gain:g.gain,hz:f.frequency}
        }
        this.wheels=source(buffer,'bandpass',540,1.3)
        this.wind=source(buffer,'lowpass',325,.55)
        this.turbo=source(buffer,'bandpass',2150,.8)
        this.hit=source(buffer,'lowpass',152,2)
      }catch{this.ctx=null;return}
    }
    if(!this.ctx)return
    this.active=enabled
    if(!enabled){
      this.latest={cars:[],echo:0}
      this.engine?.set(this.latest)
    }
    if(enabled&&this.ctx.state!=='running')this.ctx.resume().catch(()=>{})
    this.master.gain.setTargetAtTime(enabled?.78:0,this.ctx.currentTime,.033)
  }
  tone(final){
    if(!this.ctx||!this.active)return
    const c=this.ctx,s=c.createOscillator(),g=c.createGain(),now=c.currentTime
    s.frequency.value=final?920:510
    g.gain.setValueAtTime(.17,now);g.gain.exponentialRampToValueAtTime(.001,now+(final?.52:.19))
    s.connect(g);g.connect(this.master);s.start();s.stop(now+.6)
    s.onended=()=>{s.disconnect();g.disconnect()}
  }
  update(c,cars){
    if(!this.ctx||!this.active)return
    const t=this.ctx.currentTime,v=clamp(abs(c.v)/55)
    const set=(p,x)=>p.setTargetAtTime(x,t,.055)
    this.latest=engineFrame(c,cars)
    this.engine?.set(this.latest)
    set(this.wind.gain,.018+.235*v);set(this.wind.hz,210+1040*v)
    set(this.wheels.gain,c.air>0?0:c.wet?.43:c.drift?.39:v*(c.off?.36:.145))
    set(this.wheels.hz,c.wet?2250:c.drift?1110:398)
    set(this.turbo.gain,c.boost?.29:0);set(this.hit.gain,c.hit*1.14)
  }
  dispose(){this.ctx?.close().catch(()=>{})}
}
