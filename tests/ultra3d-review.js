import {chromium,webkit} from 'playwright'
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {MODELS} from '../src/vehicle-selection.js'
const url=process.env.URL||'http://127.0.0.1:4173/desert-rasing/', out=process.env.OUTPUT||'qa-output/ultra3d', part=process.env.PART||'all'
if(part==='paired'&&!process.env.PRIOR)throw Error('PART=paired requires PRIOR pointing to the approved production build')
if(!['all','shots','bench','paired','restore','details','motion'].includes(part))throw Error('Unknown PART '+part)
mkdirSync(out,{recursive:true})
const b=process.env.WEBKIT?await webkit.launch():await chromium.launch({executablePath:process.env.CHROMIUM,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--enable-precise-memory-info']})
const issues=[],results={browser:b.version(),frames:{},runs:[],race:[],restore:[]}
const save=()=>writeFileSync(out+'/results-'+part+'.json',JSON.stringify(results,null,2))
const reference=process.env.REFERENCE?JSON.parse(readFileSync(process.env.REFERENCE,'utf8')):null
async function open(id,level=3,width=960,height=540,target=url){
 const p=await b.newPage({viewport:{width,height},deviceScaleFactor:1,reducedMotion:'reduce'})
 p.on('pageerror',e=>issues.push(e.message));p.on('console',m=>{if(m.type()==='error')issues.push(m.text())})
 await p.addInitScript(({id,level})=>{let seed=315;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);localStorage.setItem('dr.vehicle',JSON.stringify(id));localStorage.setItem('dr.level',String(level));localStorage.setItem('dr.auto','false');localStorage.setItem('dr.sound','false')},{id,level})
 await p.goto(target+'?qa');await p.waitForSelector('#start:enabled',{timeout:90000});await p.evaluate(async level=>{await qa.quality(level);qa.frame(0)},level)
 return p
}
async function shot(p,n,pose=null){
 const {img,...r}=await p.evaluate(pose=>{qa.inspect(pose);qa.frame(0);const c=document.querySelector('#view');return {img:c.toDataURL('image/png'),state:qa.state,telemetry:qa.telemetry,camera:qa.camera,resources:qa.resources(),gl:c.getContext('webgl2').getError()}},pose)
 assert.equal(r.gl,0);assert.ok(img.length>10000);writeFileSync(out+'/'+n+'.png',Buffer.from(img.split(',')[1],'base64'));results.frames[n]=r;if(reference){const old=reference.frames[n];assert.ok(old,n+' missing baseline');assert.deepEqual(r.telemetry,old.telemetry,n+' telemetry');assert.deepEqual(r.camera,old.camera,n+' camera');assert.deepEqual(r.resources.pixels,old.resources.pixels,n+' buffer')}save()
}
const start=p=>p.evaluate(()=>{document.querySelector('#start').click();qa.setGrid();qa.frame(0)})
const step=(p,s)=>p.evaluate(s=>qa.step(s,true),s)
try{
 if(part==='all'||part==='shots'){
 for(const {id} of MODELS){
  const p=await open(id)
  await shot(p,id+'-menu');await start(p);await shot(p,id+'-grid');await step(p,7.22);await shot(p,id+'-chase');await p.close();console.log('shots',id)
 }
 const p=await open(MODELS[0].id);await start(p);let at=0
 for(const [name,t,pose] of [['rocks',11.5],['arch',14.17],['overtake',22],['palms',31.4],['ford',35.21],['after-ford',36.9],['tower',51.2]]){
  await step(p,t-at);at=t;await shot(p,name,pose)
 }
 await p.close()
 }
 if(part==='all'||part==='bench'||part==='paired'){
 for(let repeat=0;repeat<3;repeat++)for(const variant of part==='paired'?(repeat%2?['final','base']:['base','final']):['current']){
  const p=await open(MODELS[0].id,3,640,360,variant==='base'?process.env.PRIOR:url);await start(p)
  for(const [name,advance,pose] of [['pack',0,[5.4,5.9,10.5,1,51,-6]],['rocks',11.5,null]]){
   await step(p,advance)
   const r=await p.evaluate(pose=>{qa.inspect(pose);const gl=document.querySelector('#view').getContext('webgl2'),buf=new Uint8Array(4);for(let i=0;i<5;i++){qa.frame(0);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,buf)}qa.reset();const a=[];for(let i=0;i<16;i++){const t=performance.now();qa.frame(0);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,buf);a.push(performance.now()-t)}const sorted=[...a].sort((a,b)=>a-b);return {samples:a,p50:sorted[8],p95:sorted[15],resources:qa.resources(),camera:qa.camera,telemetry:qa.telemetry}},pose)
   const old=results.runs.find(a=>a.repeat===repeat&&a.name===name)
   if(old){assert.deepEqual(r.telemetry,old.telemetry);assert.deepEqual(r.camera,old.camera);assert.deepEqual(r.resources.pixels,old.resources.pixels)}
   results.runs.push({repeat,variant,name,...r});console.log('bench',repeat,variant,name,r.p50,r.p95,r.resources.draw);save()
  }
  await p.close()
 }
 }
 if(part==='all'||part==='restore'){
  const p=await open(MODELS[0].id,2,640,360);await start(p);await shot(p,'high-initial')
  for(let i=0;i<3;i++){await p.evaluate(async()=>{await qa.quality(3);qa.frame(0)});results.restore.push({level:3,r:await p.evaluate(()=>qa.resources())});await p.evaluate(async()=>{await qa.quality(2);qa.frame(0)});results.restore.push({level:2,r:await p.evaluate(()=>qa.resources())})}
  await shot(p,'high-restored')
  assert.deepEqual(readFileSync(out+'/high-initial.png'),readFileSync(out+'/high-restored.png'),'High restore changed pixels')
  for(const level of [2,3]){
    const samples=results.restore.filter(x=>x.level===level).map(x=>x.r)
    for(const r of samples.slice(1))for(const k of ['objects','geometries','materials','geometryBytes','renderers','canvas','mem'])assert.deepEqual(r[k],samples[0][k],level+' resource growth '+k)
  }
  for(const mode of [false,true])results.race.push(await p.evaluate(mode=>qa.verifyRace(mode),mode));save();await p.close()
 }
 if(part==='details'){
 const p=await open(MODELS[0].id);await start(p)
 const move=d=>p.evaluate(d=>{for(let i=0;i<60*90&&qa.state.d<d;i++)qa.step(1/60,true);if(qa.state.d<d)throw Error('distance '+d)},d)
 await shot(p,'start-gantry',[6,5.2,12,3,44,-18])
 await move(169);await shot(p,'tower-near',[17,6.6,8,2.4,66,0])
 await move(440);await shot(p,'arch-near',null)
 await move(994);await shot(p,'palms-near',[18,5,8,1.8,62,-8])
 await move(1020);await shot(p,'water-middle',null);await shot(p,'water-side',[7.4,1.38,4.7,.64,28])
 await move(1053);await shot(p,'water-exit',null)
 await p.close()
 }
 if(part==='motion'){
 const scan=await open(MODELS[0].id,3,640,360);await start(scan)
 const passes=await scan.evaluate(()=>{
   const events=[];let prior=qa.telemetry
   for(let i=0;i<60*36;i++){
     qa.step(1/60,true);const cars=qa.telemetry
     for(let k=1;k<6;k++)if(prior[0].d<=prior[k].d&&cars[0].d>cars[k].d&&cars[0].v>10)
       events.push({time:qa.state.time,rival:k,d:cars[0].d,speed:cars[0].v})
     prior=cars
   }
   return events
 });await scan.close()
 const pass=passes.find(x=>x.rival===4&&x.time>10&&x.time<19)||passes.find(x=>x.time>10&&x.time<19)
 assert.ok(pass,'no actual pass near arch')
 const targets=[6.5,Math.round((pass.time-1)*60)/60,20,32,34]
 results.motion={passes,pass,targets,frames:[]}
 const p=await open(MODELS[0].id,3,640,360);await start(p)
 let at=0,n=0;for(const t of targets){
   await step(p,t-at);at=t
   for(let i=0;i<24;i++){
     await step(p,1/12);at+=1/12
     const {img,...r}=await p.evaluate(()=>{qa.frame(0);const c=document.querySelector('#view');return {img:c.toDataURL('image/jpeg',.91),telemetry:qa.telemetry,state:qa.state,camera:qa.camera,gl:c.getContext('webgl2').getError()}})
     assert.equal(r.gl,0);results.motion.frames.push(r)
     writeFileSync(out+'/motion-'+String(n++).padStart(3,'0')+'.jpg',Buffer.from(img.split(',')[1],'base64'))
   }
   save()
 }
 assert.ok(results.motion.frames.some(f=>f.state.wet),'no wet frame')
 await p.close()
 }
 assert.deepEqual(issues,[]);save();console.log('PASS',part)
}finally{await b.close()}
