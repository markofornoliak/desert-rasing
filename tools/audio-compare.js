// Fixed 23 s comparison of the actual Motor/AudioWorklet/master browser graph.
// Course excerpts use the unchanged 120 Hz Race; matched-load and reverse are
// explicitly controlled audio fixtures, not a second driving simulation.
import {createServer} from 'vite'
import {chromium} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const {ROOT='.',OUTPUT='qa-output/audio-compare',CHROMIUM,RATE='44100,48000'}=process.env
mkdirSync(OUTPUT,{recursive:true})
const server=await createServer({root:ROOT,configFile:false,plugins:[{
  name:'audio-comparison',configureServer(s){s.middlewares.use('/listen',(_,res)=>{
    res.setHeader('Content-Type','text/html');res.end('<link rel="icon" href="data:,"><title>Comparison</title>')
  })}
}],server:{hmr:false,host:'127.0.0.1',port:0},logLevel:'error'})
await server.listen()
const browser=await chromium.launch({executablePath:CHROMIUM})
try{
  for(const rate of RATE.split(',').map(Number)){
    const page=await browser.newPage(),errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await page.goto(server.resolvedUrls.local[0]+'listen')
    const {pcm,...stats}=await page.evaluate(async rate=>{
      const {Motor}=await import('/src/audio.js'),{Race}=await import('/src/race.js')
      const {Cacti}=await import('/src/cacti.js')
      const seconds=23,frames=30*seconds,ctx=new OfflineAudioContext(2,rate*seconds,rate)
      window.AudioContext=function(){return ctx}
      const motor=new Motor()
      motor.activate(true)
      for(let i=0;i<200&&!motor.engine;i++)await new Promise(r=>setTimeout(r,20))
      if(!motor.engine)throw Error('Missing worklet')
      const scenes=[
        [0,'grid countdown'],[60,'idle fixture, 1050 rpm'],[90,'loaded fixture, 1050 rpm'],
        [120,'launch, rival traffic, slow delivery across upshift'],[250,'lift fixture'],
        [280,'actual jump and landing'],[370,'actual arch'],
        [460,'actual diagonal ford, slow delivery across axles'],
        [580,'reverse wheel-mask fixture'],[640,'rest and exit droplets fixture']]
      let race,p,scene=0
      const trace=[],events=[],deliveries=[],steps=[]
      function seek(t=0){
        race=new Race(false,new Cacti());p=race.player
        while(race.time<t-1e-9)race.tick(undefined,true)
        motor.reset()
      }
      function setup(n){
        if(n===0||n===3)seek()
        if(n===1){p.rpm=1050;p.throttle=0;p.cut=0;p.blip=0}
        if(n===2){p.rpm=1050;p.throttle=.85}
        if(n===4){p.throttle=0;p.cut=0;p.blip=0}
        if(n===5)seek(6)
        if(n===6)seek(13.5)
        if(n===7)seek(31.25)
        if(n===8){
          seek();p.v=-18;p.sideSpeed=0;p.omega=0;p.vy=0;p.rpm=3000
          p.throttle=.4;p.wetMask=0;p.immersion.fill(.06)
          for(const c of race.cars.slice(1)){c.x+=150;c.z+=150}
        }
        if(n===9){p.v=0;p.throttle=0;p.rpm=1050}
      }
      function deliver(i){
        motor.update(p,race.cars)
        const f=motor.latest,voice=f.cars[0]
        deliveries.push([i/30,race.time,voice?.rpm,voice?.cut,voice?.shifts,voice?.load,p.wetMask])
        for(const e of f.events??[])events.push({scene:scenes[scene][1],delivery:i/30,...e})
      }
      setup(0);deliver(0);motor.tone(false)
      const waits=[]
      for(let i=1;i<frames;i++)waits.push(ctx.suspend(i/30))
      const rendered=ctx.startRendering()
      for(let i=1;i<frames;i++){
        await waits[i-1]
        if(scene+1<scenes.length&&i===scenes[scene+1][0]){scene++;setup(scene)}
        else for(let j=0;j<4;j++){
          if(scene===0)race.stage(i<30?0:.65,2-i/30,1/120)
          if(scene===3){race.tick({gas:1,brake:0,turn:0,nitro:false,drift:false});motor.tick(race)}
          if(scene===5||scene===6||scene===7){race.tick(undefined,true);motor.tick(race)}
          if(scene===8||scene===9){
            race.time+=1/120
            const t=(i-scenes[scene][0]-.75+j/4)/30
            if(scene===8){
              p.wetMask=t<.18?0:t<.24?4:t<.36?12:t<.43?14:15
              if(t>.85){p.v=0;p.throttle=0;p.rpm=1050}
            }else if(t>.6&&t<.85){p.v=-12;p.throttle=.2;p.wetMask=t<.7?3:0}
            else if(t>=.85){p.v=0;p.throttle=0;p.wetMask=0}
            motor.tick(race)
          }
          if(scene===3||scene===5||scene===6||scene===7||scene===8||scene===9)
            steps.push([i/30-.025+j/120,race.time,p.d,p.rpm,p.gear,p.cut,p.shifts,p.air,p.wetMask,p.v])
        }
        if(i===30)motor.tone(false)
        if(i===120)motor.tone(true)
        // Simulate a missed delivery over the first shift and the diagonal
        // ford. Physics contacts are still collected on every 1/120 s tick.
        const late=(scene===3&&race.time>1.25+1e-8&&race.time<1.5-1e-8)
          ||(scene===7&&race.time>32.083333+1e-8&&race.time<32.35-1e-8)
        if(!late)deliver(i)
        if(i%15===0)trace.push([i/30,scenes[scene][1],race.time,p.d,p.rpm,p.gear,p.wetMask,p.air])
        // Offline context must receive the worklet message before resuming.
        await new Promise(r=>setTimeout(r,1))
        await ctx.resume()
      }
      const buf=await rendered,L=buf.getChannelData(0),R=buf.getChannelData(1)
      const pcm=new Int16Array(L.length*2)
      let peak=0,power=0,mono=0
      for(let i=0;i<L.length;i++){
        const a=L[i],b=R[i],fade=Math.min(1,(L.length-1-i)/(.04*rate))
        peak=Math.max(peak,Math.abs(a),Math.abs(b));power+=(a*a+b*b)*.5;mono+=(a+b)**2*.25
        pcm[2*i]=Math.round(32767*a*fade);pcm[2*i+1]=Math.round(32767*b*fade)
      }
      let data='';const bytes=new Uint8Array(pcm.buffer)
      for(let i=0;i<bytes.length;i+=16384)data+=String.fromCharCode(...bytes.subarray(i,i+16384))
      return {rate,seconds,scenes:scenes.map(([frame,name])=>({time:frame/30,name})),peak,rms:Math.sqrt(power/L.length),mono:Math.sqrt(mono/L.length),events,trace,deliveries,steps,pcm:btoa(data)}
    },rate)
    const raw=Buffer.from(pcm,'base64'),wav=Buffer.alloc(44)
    wav.write('RIFF');wav.writeUInt32LE(36+raw.length,4);wav.write('WAVEfmt ',8)
    wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(2,22)
    wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*4,28);wav.writeUInt16LE(4,32);wav.writeUInt16LE(16,34)
    wav.write('data',36);wav.writeUInt32LE(raw.length,40)
    writeFileSync(OUTPUT+'/'+rate+'.wav',Buffer.concat([wav,raw]))
    writeFileSync(OUTPUT+'/'+rate+'.json',JSON.stringify({browser:browser.version(),...stats},null,2))
    console.log(rate,'Hz',stats.peak,stats.rms,stats.mono,stats.events.length)
    assert.ok(stats.peak<.96&&stats.mono>stats.rms*.65)
    assert.ok(stats.events.some(e=>e.kind==='splash')&&stats.events.some(e=>e.kind==='drops'))
    assert.deepEqual(errors,[])
    await page.close()
  }
}finally{await browser.close();await server.close()}
