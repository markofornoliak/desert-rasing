// Bake two repeating packed material maps at build time. No texture downloads.
import jpeg from 'jpeg-js'
import fs from 'node:fs'
import path from 'node:path'
import {createHash,randomUUID} from 'node:crypto'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'

const root=fileURLToPath(new URL('../',import.meta.url))
const cacheDir=path.join(root,'.dust-rush-cache')
const manifest=path.join(cacheDir,'surfaces.json')
const publicDir=path.join(root,'public')
const outputs=['strata.jpg','playa.jpg']
const require=createRequire(import.meta.url)
const hash=data=>createHash('sha256').update(data).digest('hex')
const fileHash=file=>hash(fs.readFileSync(file))
const readJSON=file=>JSON.parse(fs.readFileSync(file,'utf8'))

function fingerprint(){
  const inputPath=path.join(root,'tools/surface-inputs.json')
  const inputBytes=fs.readFileSync(inputPath)
  const {seed}=JSON.parse(inputBytes)
  if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw Error('Surface input seed must be a uint32')
  const pkg=readJSON(path.join(root,'package.json'))
  const locked=readJSON(path.join(root,'package-lock.json')).packages?.['node_modules/jpeg-js']
  const installedPath=require.resolve('jpeg-js/package.json')
  const installed=readJSON(installedPath)
  const inputs={
    schema:1,
    generator:fileHash(fileURLToPath(import.meta.url)),
    data:hash(inputBytes),
    node:process.version,platform:process.platform,arch:process.arch,
    jpeg:{
      declared:pkg.devDependencies?.['jpeg-js']??pkg.dependencies?.['jpeg-js']??null,
      lockedVersion:locked?.version??null,integrity:locked?.integrity??null,
      installed:installed.version,
      entry:fileHash(require.resolve('jpeg-js')),
      encoder:fileHash(path.join(path.dirname(installedPath),'lib','encoder.js'))
    }
  }
  return {seed,inputs,key:hash(JSON.stringify(inputs))}
}

function cached(key){
  try{
    const previous=readJSON(manifest)
    return previous.state==='ready'&&previous.key===key&&
      outputs.every(name=>previous.outputs?.[name]===fileHash(path.join(publicDir,name)))
  }catch{return false}
}

// Temporary files live outside public; an interrupted bake cannot ship them.
function atomicWrite(target,bytes){
  const temp=path.join(cacheDir,randomUUID()+'.tmp')
  fs.writeFileSync(temp,bytes,{flag:'wx'})
  fs.renameSync(temp,target)
}
function writeManifest(value){atomicWrite(manifest,JSON.stringify(value,null,2)+'\n')}

function generate(seed){
  const {sin,cos,sqrt,floor,min,max,exp,PI}=Math
  const maps=Object.create(null)
  function random(){ seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296 }
  const table=Float32Array.from({length:65536},random)
  const hash=(x,y,n,s=0)=>table[(((x+n)%n)*313+((y+n)%n)*1777+s*8191)&65535]
  const ease=x=>x*x*x*(x*(x*6-15)+10)
  const mix=(a,b,t)=>a+(b-a)*t
  function perlin(u,v,n,s=0){
    let x=u*n,y=v*n,i=floor(x),j=floor(y),a=x-i,b=y-j
    function grad(dx,dy){
      const t=hash(i+dx,j+dy,n,s)*PI*2
      return (a-dx)*cos(t)+(b-dy)*sin(t)
    }
    return mix(mix(grad(0,0),grad(1,0),ease(a)),mix(grad(0,1),grad(1,1),ease(a)),ease(b))
  }
  function fbm(u,v,n,s=0,steps=6){
    let f=0,h=1
    for(let i=0;i<steps;i++,n*=2,h*=.54)f+=h*perlin(u,v,n,s+i)
    return f
  }
  // Distance to the bisector of the nearest pair of clay cells.
  function clay(u,v,n){
    let x=u*n,y=v*n,i=floor(x),j=floor(y),a=99,b=99,id=0
    for(let t=j-1;t<=j+1;t++)for(let k=i-1;k<=i+1;k++){
      const dx=x-k-.1-hash(k,t,n)*.8,dy=y-t-.1-hash(k,t,n,1)*.8
      const d=dx*dx+dy*dy
      if(d<a){b=a;a=d;id=hash(k,t,n,2)}else if(d<b)b=d
    }
    const f=sqrt(b)-sqrt(a),width=.028+.03*id
    return -.88*exp(-f*f/(width*width))+.20*exp(-f*10)+.18*(id-.5)
  }
  const clamp=v=>min(255,max(0,Math.round(v)))
  function bake(name,N,func){
    let data=Buffer.alloc(N*N*4)
    for(let y=0,k=0;y<N;y++)for(let x=0;x<N;x++){
      let [a,b,c]=func(x/N,y/N,x,y)
      data[k++]=clamp(a);data[k++]=clamp(b);data[k++]=clamp(c);data[k++]=255
    }
    maps[name+'.jpg']=Buffer.from(jpeg.encode({data,width:N,height:N},94).data)
  }
  bake('strata',512,(u,v)=>[128+fbm(u,v,4)*136,128+fbm(u,v,10,7)*126,128+fbm(u,v,33,3,4)*134+(random()-.5)*23])
  const N=1024,h=new Float32Array(N*N)
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
    const u=i/N,v=j/N,a=u+.019*fbm(u,v,5,3)+.00065*perlin(u,v,150),b=v+.019*fbm(u,v,6,6)+.00065*perlin(u,v,160)
    h[j*N+i]=clay(a,b,13)+.085*fbm(u,v,24)+.045*(random()-.5)
  }
  bake('playa',N,(_,__,x,y)=>{
    const at=(a,b)=>h[((y+b)&1023)*N+((x+a)&1023)]
    return [128+(at(-1,0)-at(1,0))*152,128+(at(0,-1)-at(0,1))*152,142+at(0,0)*175+(random()-.5)*28]
  })
  return maps
}

const args=process.argv.slice(2)
if(args.some(arg=>arg!=='--force'))throw Error('Usage: node tools/surfaces.js [--force]')
const force=args.includes('--force')
const initial=fingerprint()
if(!force&&cached(initial.key)){
  console.log('[surfaces] cache hit: both map hashes verified')
}else{
  fs.mkdirSync(publicDir,{recursive:true})
  fs.mkdirSync(cacheDir,{recursive:true})
  // Invalidate before any bake or output write. Only a fully verified pair
  // receives the ready state, including on a forced run.
  writeManifest({state:'pending',key:initial.key})
  const maps=generate(initial.seed)
  const expected=Object.fromEntries(outputs.map(name=>[name,hash(maps[name])]))
  for(const name of outputs)atomicWrite(path.join(publicDir,name),maps[name])
  if(fingerprint().key!==initial.key||!outputs.every(name=>expected[name]===fileHash(path.join(publicDir,name))))
    throw Error('Surface inputs or outputs changed during generation; cache remains invalid')
  writeManifest({state:'ready',key:initial.key,inputs:initial.inputs,outputs:expected})
  console.log('[surfaces] generated strata.jpg and playa.jpg'+(force?' (forced)':''))
}
