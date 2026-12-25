// Bake two repeating packed material maps at build time. No texture downloads.
import jpeg from 'jpeg-js'
import fs from 'node:fs'
fs.mkdirSync('public',{recursive:true})
const {sin,cos,sqrt,floor,min,max,exp,PI}=Math
let seed=4206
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
  fs.writeFileSync('public/'+name+'.jpg',jpeg.encode({data,width:N,height:N},94).data)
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
