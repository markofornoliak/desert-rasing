import {clamp,sin,cos,abs,hypot,smooth} from './course.js'

import {ContactAudio,roadFrame} from './contacts.js'

// Project a car's world velocity onto the listener-to-source ray.
function radial(c,x,y,z){
  const s=sin(c.yaw),a=cos(c.yaw)
  return (c.v*s+c.sideSpeed*a)*x+c.vy*y+(c.sideSpeed*s-c.v*a)*z
}

export function engineFrame(player,cars,range=95){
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
      if(distance>=range)continue
      const x=dx/distance,y=dy/distance,z=dz/distance
      const pan=(x*cos(player.yaw)+z*sin(player.yaw))*.94
      const behind=z*cos(player.yaw)-x*sin(player.yaw)
      // The listener's clutch does not change any other car's gain.
      const gain=.205*smooth(range,range*.68,distance)/(1+distance*.115)
      left=gain*Math.sqrt(1-pan);right=gain*Math.sqrt(1+pan)
      hz=530+7000/(1+distance*.13+Math.max(0,behind))
      rpm*=clamp((343+radial(player,x,y,z))/(343+radial(c,x,y,z)),.72,1.38)
    }
    const {shifts,throttle,cut,blip}=c
    const engaged=c.numContact*.25
    const load=cut?blip*.78:throttle*(.48+.52*engaged)
    voices[c.id]={rpm,gear:c.gear,throttle,load,cut,shifts,left,right,hz,boost:c.boost}
  }
  return {cars:voices,echo}
}

const moduleURL=new URL('./v8-worklet.js',import.meta.url)
async function createEngines(ctx){
  if(ctx.audioWorklet)try{
    await ctx.audioWorklet.addModule(moduleURL.href)
    const node=new AudioWorkletNode(ctx,'dust-v8',{numberOfInputs:0,outputChannelCount:[2]})
    node.onprocessorerror=()=>console.error('V8 processor failed')
    return {node,set:frame=>node.port.postMessage(frame)}
  }catch(error){console.warn('AudioWorklet unavailable, using ScriptProcessor',error)}
  // HTTP LAN previews lack a secure context. Keep the same sound there.
  const {Engines}=await import(/* @vite-ignore */ moduleURL.href)
  const mixer=new Engines(ctx.sampleRate),node=ctx.createScriptProcessor(1024,0,2)
  node.onaudioprocess=({outputBuffer:b})=>mixer.render(b.getChannelData(0),b.getChannelData(1))
  return {node,set:frame=>mixer.set(frame)}
}

// The AudioContext is born in a tap handler.
export class Motor {
  active=false
  contacts=new ContactAudio()
  reset(){
    this.contacts=new ContactAudio()
    this.latest={cars:[],echo:0,reset:true}
    try{this.engine?.set(this.latest)}catch(error){this.disable(error)}
  }
  tick(race){
    this.contacts.tick(race)
    if(!this.active)this.contacts.events.length=0
  }
  disable(error){
    // Sound is optional. A denied or incomplete Web Audio implementation
    // must not interrupt Start, pause/resume, or the simulation.
    const ctx=this.ctx
    this.active=false;this.ctx=null;this.engine=null;this.master=null
    this.contacts.events.length=0
    if(error)console.warn('Audio unavailable; racing silently',error)
    try{ctx?.close()?.catch(()=>{})}catch{}
  }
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
          if(this.ctx!==ctx||ctx.state==='closed')return
          this.engine=engine
          engine.node.connect(this.master)
          if(this.latest)engine.set(this.latest)
        }).catch(e=>console.warn('V8 audio unavailable',e))
      }catch(error){this.disable(error);return}
    }
    if(!this.ctx)return
    try{
      this.active=enabled
      if(!enabled){
        this.contacts.events.length=0
        this.latest={cars:[],echo:0,reset:true}
        this.engine?.set(this.latest)
      }
      if(enabled&&this.ctx.state!=='running')this.ctx.resume().catch(()=>{})
      this.master.gain.setTargetAtTime(enabled?.78:0,this.ctx.currentTime,.033)
    }catch(error){this.disable(error)}
  }
  tone(final){
    if(!this.ctx||!this.active)return
    try{
      const c=this.ctx,s=c.createOscillator(),g=c.createGain(),now=c.currentTime
      s.frequency.value=final?920:510
      g.gain.setValueAtTime(.17,now);g.gain.exponentialRampToValueAtTime(.001,now+(final?.52:.19))
      s.connect(g);g.connect(this.master);s.start();s.stop(now+.6)
      s.onended=()=>{s.disconnect();g.disconnect()}
    }catch(error){this.disable(error)}
  }
  update(c,cars,light=false){
    if(!this.ctx||!this.active)return
    this.latest=engineFrame(c,cars,light?42:95)
    this.latest.road=roadFrame(c)
    if(this.engine){
      this.latest.events=this.contacts.drain()
      try{this.engine.set(this.latest)}catch(error){this.disable(error)}
    }
  }
  dispose(){this.disable()}
}
