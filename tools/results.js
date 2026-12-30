// Markdown for the local A/B paths. Use a single RAF clock and percentiles
// over the same list (manual replay starts can differ from qa.info by 1 ms).
import {existsSync,readFileSync} from 'node:fs'
const root=process.argv[2]||'evidence/basin'
function load(name){return JSON.parse(readFileSync(root+'/'+name+'.json','utf8'))}
function pct(values,f=.5){
  const copy=values.slice().sort((a,b)=>a-b)
  return +copy[Math.floor(copy.length*f)].toFixed(2)
}
function row(name,times,cpu,draw,size,cold){
  const fps=1000*times.length/times.reduce((a,b)=>a+b)
  const missed=times.reduce((n,t)=>n+Math.max(0,Math.round(t*.06)-1),0)
  console.log('| '+[name,size,times.length,fps.toFixed(2),pct(times),pct(times,.95),pct(times,.99),missed,cpu,draw.calls,draw.triangles.toLocaleString('en-US'),cold].join(' | ')+' |')
}
console.log('| Build / profile / run | Pixels | n | FPS | p50 | p95 | p99 | Missed 60 | CPU | Calls | Triangles | Ready / select / grid ms |')
console.log('|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|')
for(const mode of [2,3,'auto'])for(const side of ['before','after'])for(let i=0;;i++){
  const filename=side+'/'+mode+'/'+i
  if(i>0&&!existsSync(root+'/'+filename+'.json'))break
  const log=load(filename)
  const name=side+' '+({2:'High',3:'Ultra',auto:'Auto'})[mode]+' '+(i+1)
  if(mode==='auto'){
    const race=log.samples.filter(s=>s.mode==='race')
    const last=race.at(-1),warm=race.filter(s=>s.t>last.t-6000)
    for(const [suffix,frames] of [['race',race],['last 6s',warm]]){
      const size=[...new Set(frames.map(f=>f.width+'×'+f.height))]
      const times=frames.slice(1).map((s,i)=>s.t-frames[i].t)
      row(name+' '+suffix,times,pct(frames.map(s=>s.cpu)),last,size.length>1?size[0]+' → '+size.at(-1):size[0],'-')
    }
  }else{
    const t=log.timing
    row(name,t.intervals,t.cpu,t.draw,t.pixels.join('×'),[log.ready,log.selectMs,log.frames.grid.ms].map(Math.round).join(' / '))
  }
}
