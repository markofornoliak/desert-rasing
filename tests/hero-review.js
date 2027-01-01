// Matched 07 production captures; use immutable builds under /desert-rasing/.
// Do not run paired/dynamic measurements alongside other rendering tasks.
import {chromium,webkit} from 'playwright'
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs'
import {dirname,join} from 'node:path'
import assert from 'node:assert/strict'
const base=process.env.PRIOR||'http://127.0.0.1:4173/desert-rasing/',final=process.env.URL||base,out=process.env.OUTPUT||'qa-output/hero/results',part=process.env.PART||'shots'
const ids=['turquoise-07','vega','rook','jett','bishop','flint']
const levels=(process.env.LEVELS||'0,1,2,3').split(',').map(Number)
assert.ok(levels.every(l=>Number.isInteger(l)&&l>=0&&l<=3))
mkdirSync(out,{recursive:true})
const b=process.env.WEBKIT?await webkit.launch():await chromium.launch({executablePath:process.env.CHROMIUM,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--enable-precise-memory-info']})
const issues=[],data={browser:b.version(),frames:{},runs:[],restore:[],races:[]}
const save=()=>writeFileSync(out+'/results.json',JSON.stringify(data,null,2))
const ref=process.env.REFERENCE?JSON.parse(readFileSync(process.env.REFERENCE)):null
async function open(id,level,target=final,w=960,h=540){
 const p=await b.newPage({viewport:{width:w,height:h},deviceScaleFactor:1,reducedMotion:'reduce'})
 p.on('pageerror',e=>issues.push(e.message));p.on('console',m=>{if(m.type()==='error')issues.push(m.text())})
 await p.addInitScript(({id,level})=>{let seed=315;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);localStorage.setItem('dr.vehicle',JSON.stringify(id));localStorage.setItem('dr.level',String(level));localStorage.setItem('dr.auto','false');localStorage.setItem('dr.sound','false')},{id,level})
 await p.goto(target+'?qa');await p.waitForSelector('#start:enabled',{timeout:90000});await p.evaluate(async level=>{await qa.quality(level);qa.frame(0)},level)
 return p
}
async function shot(p,n,pose=null){
 const {img,...r}=await p.evaluate(pose=>{qa.inspect(pose);qa.frame(0);const c=document.querySelector('#view');return {img:c.toDataURL('image/png'),state:qa.state,telemetry:qa.telemetry,camera:qa.camera,resources:qa.resources(),selector:qa.selector,gl:c.getContext('webgl2').getError()}},pose)
 assert.equal(r.gl,0);assert.ok(img.length>10000);writeFileSync(out+'/'+n+'.png',Buffer.from(img.split(',')[1],'base64'));data.frames[n]=r
 if(ref){const old=ref.frames[n];assert.ok(old,n);assert.deepEqual(r.telemetry,old.telemetry,n+' telemetry');assert.deepEqual(r.camera,old.camera,n+' camera');assert.deepEqual(r.resources.pixels,old.resources.pixels,n+' buffer');if(part==='rivals')assert.deepEqual(readFileSync(out+'/'+n+'.png'),readFileSync(join(dirname(process.env.REFERENCE),n+'.png')),n+' rival pixels')}
 save()
}
const start=p=>p.evaluate(()=>{document.querySelector('#start').click();qa.setGrid();qa.frame(0)})
const step=(p,s)=>p.evaluate(s=>qa.step(s,true),s)
try{
 if(part==='shots'){
 for(const level of levels){
  const p=await open(ids[0],level);await shot(p,level+'-menu');await start(p)
  await shot(p,level+'-rear',[4.4,1.3,4.7,1.02,52]);await shot(p,level+'-front',[-4.2,1.7,-4.5,1.12,53]);await shot(p,level+'-side',[6,.98,0,1.03,52]);await shot(p,level+'-cockpit',[2.5,1.63,-1.7,1.43,43,-.35])
  await step(p,7.22);await shot(p,level+'-jump');await shot(p,level+'-underbody',[-2.3,-.48,-3.8,.33,54,-1.2]);await step(p,6.95);await shot(p,level+'-arch')
  const move=d=>p.evaluate(d=>{for(let i=0;i<60*90&&qa.state.d<d;i++)qa.step(1/60,true);if(qa.state.d<d)throw Error('distance '+d)},d)
  await move(1020);await shot(p,level+'-ford');await move(1087);await shot(p,level+'-clay')
  await p.close();console.log('shots level',level)
 }
 }else if(part==='detail'||part==='pack'){
 for(const level of levels){
   const p=await open(ids[0],level,final,part==='pack'?640:960,part==='pack'?360:540);await start(p)
   if(part==='detail'){
     await shot(p,level+'-rear-close',[2.2,1.1,3.8,.85,42,1.8])
     await shot(p,level+'-wheel-close',[3.5,.67,-2.8,.57,45,-1.47])
     await shot(p,level+'-cabin-back',[1.9,1.56,1.13,1.30,46,-.57])
   }else{await shot(p,level+'-pack',[5.4,5.9,10.5,1,51,-6]);await step(p,7.22);await shot(p,level+'-moving')}
   await p.close();console.log(part,level)
 }
 }else if(part==='rivals'){
 for(const level of levels)for(const id of ids.slice(1)){const p=await open(id,level);await shot(p,level+'-'+id+'-menu');await p.close();console.log('rival',level,id)}
 }else if(part==='paired'||part==='dynamic'){
 const count=Number(process.env.REPEATS||3),n=Number(process.env.N||16),warm=Number(process.env.WARMUP||5),dynamic=part==='dynamic'
 assert.ok(count>=1&&n>=2&&warm>=1)
 for(const level of levels)for(let repeat=0;repeat<count;repeat++)for(const variant of repeat%2?['final','base']:['base','final']){
 const p=await open(ids[0],level,variant==='base'?base:final,640,360);await start(p)
 for(const [scene,advance,pose] of dynamic?[['dynamic',7.22,null]]:[['pack',0,[5.4,5.9,10.5,1,51,-6]],['moving',7.22,null]]){
 await step(p,advance)
 const r=await p.evaluate(({pose,n,warm,dynamic})=>{qa.inspect(pose);const gl=document.querySelector('#view').getContext('webgl2'),buf=new Uint8Array(4);for(let i=0;i<warm;i++){if(dynamic)qa.step(1/60,true);qa.frame(0);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,buf)}qa.reset();const a=[];for(let i=0;i<n;i++){const t=performance.now();if(dynamic)qa.step(1/60,true);qa.frame(0);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,buf);a.push(performance.now()-t)}const s=[...a].sort((a,b)=>a-b);return {samples:a,p50:s[Math.floor(n/2)],p95:s[Math.ceil(n*.95)-1],p99:s[Math.ceil(n*.99)-1],resources:qa.resources(),camera:qa.camera,telemetry:qa.telemetry}}, {pose,n,warm,dynamic})
 const old=data.runs.find(a=>a.level===level&&a.repeat===repeat&&a.scene===scene)
 if(old){assert.deepEqual(r.telemetry,old.telemetry);assert.deepEqual(r.camera,old.camera);assert.deepEqual(r.resources.pixels,old.resources.pixels)}
 data.runs.push({level,repeat,variant,scene,...r});save();console.log(level,repeat,variant,scene,r.p50,r.p95,r.resources.draw)
 }
 await p.close()
 }
 }else if(part==='restore'){
 const p=await open(ids[0],2,final,640,360);await start(p);await shot(p,'high-initial')
 for(let i=0;i<3;i++)for(const level of [0,1,3,2]){
 await p.evaluate(async l=>{await qa.quality(l);qa.frame(0)},level)
 data.restore.push({level,r:await p.evaluate(()=>qa.resources())})
 }
 await shot(p,'high-restored');assert.deepEqual(readFileSync(out+'/high-initial.png'),readFileSync(out+'/high-restored.png'))
 for(const level of [0,1,2,3]){
   const samples=data.restore.filter(x=>x.level===level).map(x=>x.r);
   for(const r of samples.slice(1))for(const k of ['objects','geometries','materials','geometryBytes','renderers','canvas'])assert.equal(r[k],samples[0][k],level+' resource '+k)
   assert.deepEqual(samples[2].mem,samples[1].mem,level+' GL resources after warm-up')
 }
 for(const mode of [false,true])data.races.push(await p.evaluate(m=>qa.verifyRace(m),mode));save();await p.close()
 }else throw Error('unknown part')
 assert.deepEqual(issues,[]);save();console.log('PASS',part)
}finally{await b.close()}
