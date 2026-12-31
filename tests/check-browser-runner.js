// Explicit browser integration test. Start our own unrelated loopback server and
// ensure the runner neither reuses nor closes it, even when a test fails.
import {createServer,get} from 'node:http'
import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import path from 'node:path'
import os from 'node:os'
import assert from 'node:assert/strict'
const root=fileURLToPath(new URL('../',import.meta.url))
const server=createServer((_,res)=>res.end('unrelated preview sentinel'))
await new Promise((resolve,reject)=>{
  // Occupy the usual preview port when possible; if another process already
  // owns it, leave that process alone and use an ephemeral sentinel.
  server.once('error',error=>{
    if(error.code==='EADDRINUSE')server.listen(0,'127.0.0.1',resolve)
    else reject(error)
  })
  server.listen(4173,'127.0.0.1',resolve)
})
const sentinel='http://127.0.0.1:'+server.address().port+'/'
function request(url){
  return new Promise((resolve,reject)=>{
    const req=get(url,res=>{let body='';res.setEncoding('utf8');res.on('data',x=>body+=x);res.on('end',()=>resolve(body));res.on('error',reject)})
    req.setTimeout(3000,()=>req.destroy(Error('timeout')))
    req.on('error',reject)
  })
}
async function run(label,args,env={}){
  const at=performance.now()
  const outcome=await new Promise((resolve,reject)=>{
    const child=spawn(process.execPath,[path.join(root,'tools/check-browser.js'),...args],{cwd:root,env:{...process.env,...env},stdio:['ignore','pipe','pipe']})
    let stdout='',stderr=''
    child.stdout.on('data',c=>{stdout+=c;process.stdout.write(c)})
    child.stderr.on('data',c=>{stderr+=c;process.stderr.write(c)})
    child.once('error',reject)
    child.once('close',(code,signal)=>resolve({code,signal,stdout,stderr}))
  })
  const urls=[...outcome.stdout.matchAll(/\[browser\] preview (http:\/\/127\.0\.0\.1:\d+\/desert-rasing\/)/g)].map(x=>x[1])
  assert.equal(await request(sentinel),'unrelated preview sentinel')
  for(const url of urls){
    assert.notEqual(new URL(url).port,new URL(sentinel).port)
    assert.ok(outcome.stdout.includes('preview closed'),label)
    await assert.rejects(request(url),e=>e.code==='ECONNREFUSED',label+' preview must be closed')
  }
  console.log(JSON.stringify({label,seconds:(performance.now()-at)/1000,code:outcome.code,urls,sentinelPreserved:true}))
  return outcome
}
try{
  assert.equal(await request(sentinel),'unrelated preview sentinel')
  const good=await run('two selected Chromium tests',['--browser','chromium','frame-input','live'])
  assert.equal(good.code,0)
  assert.ok(good.stdout.includes('PASS frame-input')&&good.stdout.includes('PASS live'))
  assert.equal([...good.stdout.matchAll(/\[browser\] preview http/g)].length,1)
  const badName=await run('unknown name',['unknown-test'])
  assert.notEqual(badName.code,0);assert.ok(badName.stderr.includes('Unknown browser test'))
  assert.ok(!badName.stdout.includes('[browser] build')&&!badName.stdout.includes('[browser] preview'))
  const badEngine=await run('unsupported browser/test',['--browser','webkit','steering-arrows'])
  assert.notEqual(badEngine.code,0);assert.ok(badEngine.stderr.includes('does not support'))
  assert.ok(!badEngine.stdout.includes('[browser] build'))
  const badChild=await run('browser launch failure',['--browser','chromium','frame-input'],{CHROMIUM:path.join(os.tmpdir(),'non-existent-dust-chromium')})
  assert.notEqual(badChild.code,0)
  assert.ok(badChild.stdout.includes('[browser] preview http')&&badChild.stdout.includes('preview closed'))
  console.log('PASS targeted runner lifecycle, unknown name, unsupported browser, child failure')
}finally{await new Promise(resolve=>server.close(resolve))}
