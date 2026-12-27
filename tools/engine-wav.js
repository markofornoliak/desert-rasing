// Isolated stereo engine bus before the browser master, with no normalization.
import {mkdirSync,writeFileSync} from 'node:fs'
import {Race,dt,idle} from '../src/race.js'
import {drivetrain} from '../src/drivetrain.js'
import {tireStep} from '../src/traction.js'
import {engineFrame} from '../src/audio.js'
import {Engines} from '../src/v8-worklet.js'

const rate=48000,block=rate*dt
const out=process.argv[2]||'qa-output/audio'
mkdirSync(out,{recursive:true})

function record(name,seconds,step){
  const mixer=new Engines(rate),[p,r]=new Race(true).cars
  const frames=rate*seconds,bytes=frames*4
  const wav=Buffer.alloc(44+bytes)
  wav.write('RIFF');wav.writeUInt32LE(36+bytes,4);wav.write('WAVEfmt ',8)
  wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(2,22)
  wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*4,28)
  wav.writeUInt16LE(4,32);wav.writeUInt16LE(16,34)
  wav.write('data',36);wav.writeUInt32LE(bytes,40)
  const l=new Float32Array(block),rr=new Float32Array(block)
  let peak=0
  for(let i=0;i<frames;i+=block){
    const cars=step(i/rate,p,r)
    mixer.set(engineFrame(p,cars))
    mixer.render(l,rr)
    for(let j=0;j<block;j++){
      const fade=Math.min(1,(frames-i-j-1)/(.04*rate))
      peak=Math.max(peak,Math.abs(l[j]),Math.abs(rr[j]))
      wav.writeInt16LE(Math.round(l[j]*32767*fade),44+4*(i+j))
      wav.writeInt16LE(Math.round(rr[j]*32767*fade),46+4*(i+j))
    }
  }
  if(!(peak>0&&peak<1))throw Error(name+' peak '+peak)
  console.log(name,seconds+'s','peak',peak.toFixed(3),'shifts',p.shifts)
  writeFileSync(out+'/'+name+'.wav',wav)
}

record('idle',5,(t,p)=>[p])
record('full-pull',16,(t,p)=>{
  const gas=+(t>.4)
  // Flat road, no steering, no boost or traffic.
  tireStep(p,{...idle,gas},dt,drivetrain(p,gas,dt))
  return [p]
})
record('lift-off',5,(t,p)=>{
  p.rpm=3500;p.throttle=+(t<2)
  return [p]
})
record('rival-passing',5,(t,p,r)=>{
  Object.assign(p,{x:0,y:0,z:0,yaw:0})
  Object.assign(r,{x:3.6,y:0,z:38*(2.5-t),yaw:0,v:38,rpm:5950,throttle:1})
  return [r]
})
record('nitro',4,(t,p)=>{
  p.rpm=3500;p.throttle=1;p.boost=t>=1&&t<2.5
  return [p]
})
