// Fixed 20 fps capture of 60 Hz simulation. Contains cuts, not an FPS test.
import {chromium,webkit} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const {CHROMIUM,WEBKIT,URL='http://127.0.0.1:4173/',OUTPUT='qa-output/motion',LEVEL='2'}=process.env
mkdirSync(OUTPUT,{recursive:true})
const b=WEBKIT?await webkit.launch():await chromium.launch({executablePath:CHROMIUM,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
  const p=await b.newPage({viewport:{width:640,height:360}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await p.addInitScript(()=>localStorage.setItem('dr.sound','false'))
  await p.goto(URL+'?qa')
  await p.waitForSelector('#start:enabled',{timeout:90000})
  await p.evaluate(async level=>{
    await qa.quality(level)
    document.querySelector('#start').click();qa.setGrid()
  },+LEVEL)
  let frame=0
  for(const [scene,start,n] of [['pack',3,20],['jump',6.6,25],['arch',14.32,26],['ford',0,63],['cactus',0,30],['nitro',0,22]]){
    await p.evaluate(({scene,start})=>{
      if(scene==='cactus'||scene==='nitro'){
        document.querySelector('#start').click();qa.setGrid()
        if(scene==='cactus')qa.approachCactus()
      }else if(scene==='ford'){
        qa.step(15,true)
        while(qa.state.d<981)qa.step(1/60,true)
      }else qa.step(start-(scene==='pack'?0:scene==='jump'?4:7.85),true)
    },{scene,start})
    if(scene==='nitro'){
      await p.keyboard.down('w')
      await p.evaluate(()=>qa.step(1.65))
    }
    for(let i=0;i<n;i++){
      if(scene==='nitro'&&i===3)await p.keyboard.down('Shift')
      if(scene==='nitro'&&i===15)await p.keyboard.up('Shift')
      const jpg=await p.evaluate(scene=>{
        qa.step(.05,scene!=='cactus'&&scene!=='nitro')
        qa.frame()
        const c=document.querySelector('#view')
        if(c.getContext('webgl2').getError())throw Error('WebGL '+scene)
        return c.toDataURL('image/jpeg',.965)
      },scene)
      writeFileSync(OUTPUT+'/'+String(frame++).padStart(3,'0')+'.jpg',Buffer.from(jpg.split(',')[1],'base64'))
    }
    console.log(scene,frame,await p.evaluate(()=>[qa.state.d,qa.state.broken]))
    if(scene==='cactus')assert.equal(await p.evaluate(()=>qa.state.broken),1)
  }
  assert.deepEqual(errors,[])
}finally{await b.close()}
