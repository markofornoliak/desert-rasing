// Optional local reference. No recording is copied to the build.
// Pass the directory with the two unmodified 48 kHz PCM WAVs from
// https://opengameart.org/content/generic-v8-engine-sound
import {readFileSync} from 'node:fs'
import {Engines} from '../src/v8-worklet.js'
import {engineFrame} from '../src/audio.js'
import {Race} from '../src/race.js'
const rate=48000
function measure(label,x){
  let sum=0,peak=0,low=0,weight=0
  for(const s of x){sum+=s*s;peak=Math.max(peak,Math.abs(s))}
  // Hann-windowed energy below 300 Hz, as in tests/audio.test.js.
  const n=rate/2,samples=new Float64Array(n)
  for(let i=0;i<n;i++){
    const s=x[x.length-n+i]*(.5-.5*Math.cos(2*Math.PI*i/n))
    samples[i]=s;weight+=s*s
  }
  for(let k=0;k<=150;k++){
    let re=0,im=0
    for(let i=0;i<n;i++){
      const a=2*Math.PI*i*k/n
      re+=samples[i]*Math.cos(a);im-=samples[i]*Math.sin(a)
    }
    low+=(re*re+im*im)*(k?2:1)
  }
  console.log(JSON.stringify({label,seconds:x.length/rate,lowPercent:100*low/(n*weight),crestDb:20*Math.log10(peak/Math.sqrt(sum/x.length))}))
}
for(const [name,rpm,throttle,channels] of [['Acc_05570',5570,1,2],['Dec_05581',5581,0,1]]){
  const wav=readFileSync(process.argv[2]+'/'+name+'.wav')
  if(wav.readUInt32LE(24)!==rate||wav.readUInt16LE(22)!==channels||wav.readUInt16LE(34)!==16)throw Error('Unexpected reference')
  const offset=wav.indexOf('data')+8
  const x=new Float32Array(wav.readUInt32LE(offset-4)/(2*channels))
  for(let i=0;i<x.length;i++)for(let j=0;j<channels;j++)x[i]+=wav.readInt16LE(offset+(i*channels+j)*2)/(32768*channels)
  measure(name,x)
  const p=new Race().player,mixer=new Engines(rate)
  Object.assign(p,{rpm,throttle,gear:4})
  mixer.set(engineFrame(p,[p]))
  mixer.render(new Float32Array(rate),new Float32Array(rate))
  mixer.render(x,new Float32Array(x.length))
  measure('synthetic '+rpm,x)
}
