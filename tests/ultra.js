// Production-build review. Fresh pages give each preset the same race,
// particle seeds, camera spring history and canvas size. Capture the canvas
// before compositing HUD elements. There is no image post-processing.
import {chromium,webkit} from 'playwright'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'

const {URL='http://127.0.0.1:4173/',PRIOR,CHROMIUM,WEBKIT,OUTPUT='qa-output/ultra'}=process.env
const browser=WEBKIT?await webkit.launch():await chromium.launch({executablePath:CHROMIUM,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage']})
const issues=[],log={},colors=[]
mkdirSync(OUTPUT,{recursive:true})
async function open(url,width){
  const page=await browser.newPage({viewport:{width,height:width*9/16}})
  page.on('console',m=>{if(m.type()==='error')issues.push(m.text())})
  page.on('pageerror',err=>issues.push(err.message))
  await page.goto(url+'?qa')
  await page.waitForSelector('#start:enabled',{timeout:90000})
  return page
}
const requests=page=>page.evaluate(()=>performance.getEntriesByType('resource')
  .map(({name,encodedBodySize})=>[new URL(name).pathname,encodedBodySize]))
const isUltra=([name])=>/\/(ultra\/|assets\/ultra-)/.test(name)
async function select(page,level){
  await page.evaluate(q=>window.qa.quality(q),level)
  assert.equal(await page.evaluate(()=>window.qa.state.quality),level)
}
async function pixels(page){
  const data=await page.evaluate(()=>{
    const c=document.querySelector('#view')
    window.qa.frame(0)
    return c.toDataURL('image/png')
  })
  assert.ok(data.length>10000)
  return createHash('sha256').update(data).digest('hex')
}
async function regression(){
  const hashes=[]
  for(const url of [PRIOR,URL]){
    const page=await open(url,512)
    await page.evaluate(()=>{document.querySelector('#start').click();window.qa.setGrid()})
    const frames=[],tones=[]
    for(const level of [0,1,2]){
      await select(page,level)
      frames.push(await pixels(page))
      if(process.env.ART_REVIEW)tones.push(await page.evaluate(()=>{
        const gl=document.querySelector('#view').getContext('webgl2')
        qa.frame()
        const n=gl.drawingBufferWidth*gl.drawingBufferHeight,data=new Uint8Array(4*n)
        gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,data)
        let teal=0,amber=0,light=0,clip=0
        for(let i=0;i<data.length;i+=4){
          const r=data[i],g=data[i+1],b=data[i+2]
          if(g>r+55&&b>r+49&&g>90)teal++
          if(r>g+32&&g>b+22)amber++
          light+=.2126*r+.7152*g+.0722*b
          if(Math.min(r,g,b)>249)clip++
        }
        return {teal:teal/n,amber:amber/n,light:light/n,clip:clip/n}
      }))
    }
    assert.equal((await requests(page)).filter(isUltra).length,0)
    if(url===URL){
      await select(page,3)
      assert.notEqual(await pixels(page),frames[2])
      await select(page,2)
      assert.equal(await pixels(page),frames[2],'High must restore exactly after Ultra')
    }
    hashes.push(frames);colors.push(tones)
    await page.close()
  }
  console.log(JSON.stringify({hashes,colors}))
  if(process.env.ART_REVIEW){
    // Retain exact restoration within this build. Across the intentional
    // relight guard the palette, car coverage, luminance and highlights.
    for(const [i,t] of colors[1].entries()){
      const ref=colors[0][i]
      assert.ok(t.teal>ref.teal*.72&&t.amber>ref.amber*.8)
      assert.ok(Math.abs(t.light-ref.light)<23&&t.clip<.025)
    }
  }else assert.deepEqual(hashes[0],hashes[1])
  console.log('Grid comparison passed. High restores exactly after Ultra')
}

const shots=[
  ['turnout',-1,[5.46,1.9,5.86,1.22,32]],
  ['cabin',-1,[3.95,1.53,-.42,1.05,27]],
  ['grid',0],
  ['jump',7.22],
  ['suspension',7.22,[5.82,.64,2.1,.81,32]],
  ['arch',14.17],
  ['water',33.72],
  ['mirror',33.72,[7.4,1.38,4.7,.64,28]],
  ['ford',35.21],
  ['mud',36.9,[4.86,1.14,3.98,1.01,30]]
]
async function capture(level){
  const name=level===3?'ultra':'high'
  const page=await open(URL,1280)
  await select(page,level)
  let at=-1
  const frames={}
  for(const [shot,t,pose] of shots){
    const {image,...record}=await page.evaluate(({t,at,pose})=>{
      const q=window.qa
      q.inspect(null)
      if(at<0&&t>=0){document.querySelector('#start').click();q.setGrid()}
      if(t>0)q.step(t-Math.max(at,0),true)
      q.inspect(pose)
      q.frame(0)
      const c=document.querySelector('#view'),gl=c.getContext('webgl2')
      return {image:c.toDataURL('image/jpeg',.97),camera:q.camera,d:q.state.d,wet:q.state.wet,
        glError:gl.getError(),lost:q.state.lost,pixels:q.info.pixels}
    },{t,at,pose})
    at=t
    assert.deepEqual(record.pixels,[1280,720])
    assert.equal(record.glError,0)
    assert.ok(!record.lost&&image.length>20000&&record.camera.length===32)
    if(level===3)assert.deepEqual(record,log.high.frames[shot])
    frames[shot]=record
    writeFileSync(OUTPUT+'/'+name+'-'+shot+'.jpg',Buffer.from(image.split(',')[1],'base64'))
    console.log(name,shot,record.d)
  }
  const traffic=await requests(page)
  const extra=traffic.filter(isUltra)
  const bytes=extra.reduce((n,[,size])=>n+size,0)
  if(level===2)assert.equal(extra.length,0)
  else{
    assert.equal(extra.filter(([path])=>/\.(jpg|hdr)$/.test(path)).length,16)
    assert.ok(bytes>0&&bytes<60_000_000)
  }
  log[name]={frames,traffic,bytes}
  await page.close()
}

try{
  if(PRIOR)await regression()
  if(!process.env.CHECK_ONLY){
    // Reuse a verified High capture when iterating solely on the lazy chunk.
    if(process.env.REUSE_HIGH)log.high=JSON.parse(readFileSync(OUTPUT+'/captures.json','utf8')).high
    else await capture(2)
    await capture(3)
    writeFileSync(OUTPUT+'/captures.json',JSON.stringify(log,null,2))
    console.log('Extra Ultra bytes',log.ultra.bytes)
  }
  assert.deepEqual(issues,[])
  console.log('PASS')
}finally{await browser.close()}
