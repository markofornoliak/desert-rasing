// Run an isolated production preview in an Xcode simulator. The test runner
// and its reporting endpoint exist only on this loopback server, never in dist.
import {execFileSync,execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {setTimeout as delay} from 'node:timers/promises'
import {preview} from 'vite'
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const kind=process.argv[2]
assert.ok(['iPhone','iPad'].includes(kind))
const sim=(...args)=>execFileSync('xcrun',['simctl',...args],{encoding:'utf8',timeout:240000})
const {devices}=JSON.parse(sim('list','devices','available','-j'))
const pool=Object.keys(devices).filter(k=>k.includes('.iOS-')).sort((a,b)=>b.localeCompare(a,'en',{numeric:true}))
  .flatMap(k=>devices[k].map(entry=>({...entry,runtime:k})))
  .filter(x=>x.isAvailable&&x.name.startsWith(kind)&&x.state==='Shutdown')
// Prefer a compact display to keep the simulator's compositing cost down.
const entry=pool.find(x=>x.name===(kind==='iPhone'?'iPhone 16e':'iPad mini (A17 Pro)'))||pool[0]
assert.ok(entry,'No available '+kind+' simulator')
const id=entry.udid
console.log('Booting',entry.name,entry.runtime)
sim('bootstatus',id,'-b')
const invoke=promisify(execFile)
const open=async(...args)=>invoke('xcrun',['simctl',...args],{timeout:45000})
const dir='qa-output/'
mkdirSync(dir,{recursive:true})
const html=readFileSync('dist/index.html','utf8').replace('</body>','<script type="module" src="./mobile-test.js"></script></body>')
const script=readFileSync('tests/mobile-test.js','utf8')
let contacted=false
const result=Promise.withResolvers()
const plugin={name:'local-mobile-check',configurePreviewServer(s){
  s.middlewares.use(async(req,res,next)=>{
    try{
      if(req.url==='/validate.html?qa'){
        contacted=true
        console.log('Safari requested the test page')
        res.setHeader('content-type','text/html');res.end(html);return
      }
      if(req.url==='/mobile-test.js'){
        res.setHeader('content-type','text/javascript');res.end(script);return
      }
      if(req.url==='/report'&&req.method==='POST'){
        let body=''
        for await(const chunk of req){
          body+=chunk
          if(body.length>10000)throw Error('Oversized report')
        }
        const report=JSON.parse(body),{stage}=report
        assert.ok(['menu','grid','dust','oasis','finish','failure'].includes(stage))
        console.log('Mobile Safari',body)
        writeFileSync(dir+kind+'-'+stage+'.json',body)
        sim('io',id,'screenshot','--type=jpeg',dir+kind+'-'+stage+'.jpg')
        res.end('received')
        if(stage==='failure')result.reject(Error(report.error))
        if(stage==='finish')result.resolve(report)
        return
      }
      next()
    }catch(error){res.statusCode=500;res.end();result.reject(error)}
  })
}}
const server=await preview({plugins:[plugin],preview:{host:'127.0.0.1',port:4173,strictPort:true}})
// Safari can still be launching after SpringBoard reports a successful
// boot. Keep serving requests even when openurl hasn't returned yet.
let ended=false
async function navigate(){
  try{await open('launch',id,'com.apple.mobilesafari')}catch(e){console.warn('Safari launch',e.message)}
  for(let i=0;i<4&&!contacted&&!ended;i++){
    await delay(8000)
    if(contacted||ended)return
    try{await open('openurl',id,'http://127.0.0.1:4173/validate.html?qa')}
    catch(e){console.warn('Open attempt',i+1,e.message)}
    for(let n=0;n<12&&!contacted&&!ended;n++)await delay(1000)
  }
  if(!contacted&&!ended)throw Error('Simulator did not request the page')
}
const timer=setTimeout(()=>result.reject(Error('Simulator did not finish in 330 seconds')),330000)
try{
  navigate().catch(result.reject)
  const report=await result.promise
  assert.ok(report.state.mode==='results'&&report.state.laps.length===3)
  console.log(kind,'simulator passed')
}finally{
  ended=true
  clearTimeout(timer)
  try{sim('io',id,'screenshot','--type=jpeg',dir+kind+'-last.jpg')}catch{}
  server.httpServer.close()
  sim('shutdown',id)
}
