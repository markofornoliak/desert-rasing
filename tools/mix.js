// Exercise the complete game graph, including the actual V8 worklet and master.
// Offline clock, 120 Hz physics and 30 Hz control delivery. No audio device needed.
import {createServer} from 'vite'
import {chromium} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const {ROOT='.',OUTPUT='qa-output/mix',CHROMIUM,RATE='48000,44100'}=process.env
mkdirSync(OUTPUT,{recursive:true})
const server=await createServer({root:ROOT,configFile:false,plugins:[{
  name:'mix-entry',configureServer(s){
    s.middlewares.use('/listen',(_,res)=>{res.setHeader('Content-Type','text/html');res.end('<link rel="icon" href="data:,"><title>Mix</title>')})
  }
}],server:{hmr:false,host:'127.0.0.1',port:5185},logLevel:'error'})
await server.listen()
const browser=await chromium.launch({executablePath:CHROMIUM})
try{
  for(const rate of RATE.split(',').map(Number)){
    const page=await browser.newPage()
    page.on('console',m=>{if(m.type()==='error')console.error(m.text())})
    await page.goto(server.resolvedUrls.local[0]+'listen')
    const {pcm,...stats}=await page.evaluate(async rate=>{
      const {Motor}=await import('/src/audio.js'),{Race}=await import('/src/race.js')
      const seconds=15,ctx=new OfflineAudioContext(2,rate*seconds,rate)
      window.AudioContext=function(){return ctx}
      const motor=new Motor()
      motor.activate(true)
      for(let i=0;i<200&&!motor.engine;i++)await new Promise(r=>setTimeout(r,20))
      if(!motor.engine)throw Error('Missing worklet')
      const field=motor.tick?new (await import('/src/cacti.js')).Cacti():null
      const race=new Race(false,field),p=race.player
      const trace=[]
      // Continuous launch, then two excerpts around the arch and wheel entry.
      const waits=[]
      for(let i=1;i<30*seconds;i++)waits.push(ctx.suspend(i/30))
      motor.update(p,race.cars)
      const rendered=ctx.startRendering()
      for(let i=1;i<30*seconds;i++){
        await waits[i-1]
        if(i===240||i===330){
          const d=i===240?385:958
          while(p.d<d&&race.time<60)race.tick(undefined,true)
        }
        // Place one breakable on the scripted line without altering the input.
        if(i===145&&field)field.add(p.x+2*Math.sin(p.yaw),p.z-2*Math.cos(p.yaw),1)
        for(let j=0;j<4;j++){
          race.tick(undefined,true)
          motor.tick?.(race)
        }
        motor.update(p,race.cars)
        if(i%15===0)trace.push([i/30,p.d,p.rpm,p.gear,p.wetMask,p.boost])
        // Let the worklet receive the control message before resuming the offline clock.
        await new Promise(r=>setTimeout(r,1))
        await ctx.resume()
      }
      const buf=await rendered,L=buf.getChannelData(0),R=buf.getChannelData(1)
      const data=new Int16Array(L.length*2)
      let peak=0,power=0,mono=0,quiet=0,min=1
      for(let i=0;i<L.length;i++){
        const a=L[i],b=R[i],fade=Math.min(1,(L.length-1-i)/(.04*rate))
        peak=Math.max(peak,Math.abs(a),Math.abs(b))
        power+=(a*a+b*b)*.5
        mono+=(a+b)**2*.25
        quiet+=(a*a+b*b)*.5
        if((i+1)%(rate/20)===0){min=Math.min(min,Math.sqrt(quiet*20/rate));quiet=0}
        data[2*i]=Math.round(32767*a*fade);data[2*i+1]=Math.round(32767*b*fade)
      }
      const bytes=new Uint8Array(data.buffer)
      let pcm=''
      for(let i=0;i<bytes.length;i+=16384)pcm+=String.fromCharCode(...bytes.subarray(i,i+16384))
      return {rate,broken:race.breaks?.count,peak,min,rms:Math.sqrt(power/L.length),mono:Math.sqrt(mono/L.length),pcm:btoa(pcm),trace}
    },rate)
    const raw=Buffer.from(pcm,'base64'),wav=Buffer.alloc(44)
    wav.write('RIFF');wav.writeUInt32LE(36+raw.length,4);wav.write('WAVEfmt ',8)
    wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(2,22)
    wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*4,28)
    wav.writeUInt16LE(4,32);wav.writeUInt16LE(16,34)
    wav.write('data',36);wav.writeUInt32LE(raw.length,40)
    writeFileSync(OUTPUT+'/'+rate+'.wav',Buffer.concat([wav,raw]))
    writeFileSync(OUTPUT+'/'+rate+'.json',JSON.stringify(stats,null,2))
    console.log(rate,stats.peak,stats.rms,stats.mono,stats.min)
    assert.ok(stats.peak<.96&&stats.mono>stats.rms*.65&&stats.min>.001)
    assert.ok(stats.trace.some(t=>t[4]))
    await page.close()
  }
}finally{await browser.close();await server.close()}

