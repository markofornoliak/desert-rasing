import {Race,dt,idle} from '../src/race.js'
import {performance} from 'node:perf_hooks'
import os from 'node:os'
function drive(seconds){
  const r=new Race(),cpu=process.cpuUsage()
  let samples=[],peak=0,air=0
  for(let i=0;i<seconds*60&&!r.cars.every(c=>c.finish);i++){
    const t=performance.now()
    r.tick(idle,true);r.tick(idle,true)
    samples.push(performance.now()-t)
    peak=Math.max(peak,r.player.v)
    air=Math.max(air,r.player.air)
  }
  let usage=process.cpuUsage(cpu)
  samples.sort((a,b)=>a-b)
  return {frames:samples.length,msP50:samples[samples.length>>1],msP95:samples[Math.floor(samples.length*.95)],cpuMs:(usage.user+usage.system)/1000,peakKmh:peak*3.6,maxAirSeconds:air,
    heapUsed:process.memoryUsage().heapUsed,results:r.cars.map(c=>[c.t.name,c.finish,c.laps])}
}
console.log(process.version,os.arch(),os.cpus()[0]?.model,'dt',dt)
drive(10)
for(let i=0;i<3;i++)console.log(JSON.stringify(drive(240)))
