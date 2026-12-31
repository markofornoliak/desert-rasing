// One production build, one private preview, selected existing tests in series.
import {spawn} from 'node:child_process'
import {existsSync} from 'node:fs'
import {get} from 'node:http'
import path from 'node:path'
import {fileURLToPath} from 'node:url'

const root=fileURLToPath(new URL('../',import.meta.url))
const both=['chromium','webkit']
const tests=new Map([
  ...['auto','cacti','controls','fallback','frame-input','frame-pacing','live','motion',
    'nitro-camera','pass','passes','profile','reliability','replay','sound','tilt','tour','touch-wheel','ultra','vehicle-selector','visual','water']
    .map(name=>[name,both]),
  ...['nitro','soak','steering-arrows'].map(name=>[name,['chromium']]),
  ['steering-webkit',['webkit']],
  ['startup',['chromium','webkit','firefox']]
])
const browsers=['chromium','webkit','firefox']
const available=name=>tests.has(name)&&existsSync(path.join(root,'tests',name+'.js'))
const flag=name=>!!process.env[name]&&process.env[name]!=='0'
function usage(){
  console.log('Usage: npm run check:browser -- [--browser chromium|webkit|firefox] <test> [test ...]')
  console.log('       npm run check:browser -- --list')
  console.log('Builds once and serves /desert-rasing/ on a free loopback port. Tests run sequentially.')
  console.log('Available tests: '+[...tests].filter(([name])=>available(name)).map(([name,engines])=>name+' ('+engines.join('/')+')').join(', '))
  console.log('Existing native iOS/Safari and two-build comparison utilities are not part of this runner.')
}
function parse(args){
  if(args.some(a=>a==='--help'||a==='--list')){
    if(args.length!==1)throw Error('--help and --list must be used alone')
    usage();return null
  }
  let browser,selected=[]
  for(let i=0;i<args.length;i++){
    const a=args[i]
    if(a==='--browser'||a.startsWith('--browser=')){
      if(browser!==undefined)throw Error('--browser can be specified only once')
      browser=a==='--browser'?args[++i]:a.slice('--browser='.length)
      if(!browsers.includes(browser))throw Error('Unknown browser: '+browser)
    }else{
      if(!available(a))throw Error('Unknown browser test: '+a+' (use --list)')
      selected.push(a)
    }
  }
  if(!selected.length)throw Error('Select at least one browser test (use --list)')
  if(browser===undefined){
    if(flag('WEBKIT')&&flag('FIREFOX'))throw Error('Choose a single browser with --browser')
    browser=flag('WEBKIT')?'webkit':flag('FIREFOX')?'firefox':'chromium'
  }
  for(const name of selected)if(!tests.get(name).includes(browser))
    throw Error(name+' does not support '+browser+'; supported: '+tests.get(name).join(', '))
  return {browser,selected}
}

let child,server,interrupted=0
const signals={SIGINT:130,SIGTERM:143}
function interrupt(signal){
  interrupted=signals[signal]
  process.exitCode=interrupted
  // Only the child of this command, never an externally running server.
  child?.kill(signal)
}
function runChild(command,args,env){
  if(interrupted)return Promise.reject(Error('Interrupted'))
  return new Promise((resolve,reject)=>{
    const proc=child=spawn(command,args,{cwd:root,env,stdio:'inherit',windowsHide:true})
    proc.once('error',reject)
    proc.once('close',(code,signal)=>{
      if(child===proc)child=null
      if(code===0&&!interrupted)resolve()
      else reject(Object.assign(Error('Child failed: '+args.join(' ')+' ('+(signal||code)+')'),{exitCode:code>0?code:1}))
    })
  })
}
async function build(){
  // npm passes its JS CLI path to scripts on all supported platforms.
  if(process.env.npm_execpath)return runChild(process.execPath,[process.env.npm_execpath,'run','build'],process.env)
  if(process.platform==='win32')
    return runChild(process.env.ComSpec||'cmd.exe',['/d','/s','/c','npm run build'],process.env)
  return runChild('npm',['run','build'],process.env)
}
function checkURL(url){
  return new Promise((resolve,reject)=>{
    const req=get(url,res=>{
      let body=''
      res.setEncoding('utf8')
      res.on('data',data=>body+=data)
      res.on('end',()=>res.statusCode===200&&body.includes('id="view"')?resolve():reject(Error('Preview did not serve Dust Rush: '+res.statusCode)))
      res.on('error',reject)
    })
    req.setTimeout(10000,()=>req.destroy(Error('Preview readiness timed out')))
    req.on('error',reject)
  })
}

async function main(){
  const selection=parse(process.argv.slice(2))
  if(!selection)return
  const {browser,selected}=selection
  const onInt=()=>interrupt('SIGINT'),onTerm=()=>interrupt('SIGTERM')
  process.once('SIGINT',onInt)
  process.once('SIGTERM',onTerm)
  try{
    const start=performance.now()
    await build()
    console.log('[browser] build '+((performance.now()-start)/1000).toFixed(2)+'s')
    if(interrupted)throw Error('Interrupted')
    // Let the OS choose the port atomically. No probing/killing other previews.
    const {preview}=await import('vite')
    server=await preview({root,base:'/desert-rasing/',preview:{host:'127.0.0.1',port:0,strictPort:true,open:false}})
    const address=server.httpServer.address()
    if(!address||typeof address==='string'||!address.port)throw Error('Preview has no loopback port')
    const url='http://127.0.0.1:'+address.port+'/desert-rasing/'
    await checkURL(url)
    console.log('[browser] preview '+url)
    const env={...process.env,URL:url}
    delete env.WEBKIT;delete env.FIREFOX
    if(browser==='webkit')env.WEBKIT='1'
    if(browser==='firefox')env.FIREFOX='1'
    for(const name of selected){
      if(interrupted)throw Error('Interrupted')
      const at=performance.now()
      console.log('[browser] '+browser+' '+name)
      await runChild(process.execPath,[path.join(root,'tests',name+'.js')],env)
      console.log('[browser] PASS '+name+' '+((performance.now()-at)/1000).toFixed(2)+'s')
    }
  }finally{
    try{if(server){await server.close();console.log('[browser] preview closed')}}finally{
      process.removeListener('SIGINT',onInt);process.removeListener('SIGTERM',onTerm)
    }
  }
}
try{await main()}catch(error){console.error('[browser] '+error.message);process.exitCode=interrupted||error.exitCode||1}
