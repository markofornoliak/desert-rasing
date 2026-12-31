// Test-only Vite dev harness. The real game scene/renderer are used; route
// instrumentation exposes deterministic starting poses without shipping a
// new gameplay API. Run against an unmodified baseline and the candidate.
import {chromium,webkit} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const {CHROMIUM,WEBKIT,URL='http://127.0.0.1:4173/desert-rasing/',OUTPUT='qa-output/contact/replay',LEVEL='0',FRAMES='20'}=process.env
const browser=WEBKIT?await webkit.launch():await chromium.launch({executablePath:CHROMIUM,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
const hook=`
  contactSetup:kind=>{
    options.assist=false
    const put=(car,x,z,yaw,v,d)=>{
      const loc=project(x,z),y=elevation(x,z)
      Object.assign(car,{x,z,y,yaw,v,d,loc,ground:y,vy:0,sideSpeed:0,omega:0,steer:0,pitch:0,roll:0,numContact:4,
        gate:Math.max(1,Math.floor(d/(length/12))+1)})
    }
    const p=race.player,other=race.cars[1]
    race.driver=()=>({gas:0,brake:0,turn:0})
    for(const c of race.cars.slice(1))c.ghost=99
    if(kind==='rear'){
      put(p,0,-30,0,28,30)
      put(other,0,-36,0,16,36)
      other.ghost=0
      inspection=[7,8,5,.9,53,0]
    }else if(kind==='glance'){
      // A QA-only solid fixture on the clear start straight prevents the
      // irregular arch mesh from hiding the body during the tangential shot.
      const x=10,z=-48.5,r=5.5,h=3.2
      qaObstacle(x,z,r,h)
      const mesh=new T.Mesh(new T.CylinderGeometry(r,r,h,48),
        new T.MeshStandardMaterial({color:0xb76f41,roughness:.88}))
      mesh.position.set(x,elevation(x,z)+h*.5,z)
      scene.add(mesh);mesh.castShadow=true;mesh.receiveShadow=true
      qaReplayFixture={mesh,obstacle:qaObstacles.at(-1)}
      put(p,.5,-42,.55,25,project(.5,-42).d)
      inspection=[-8,9,5,.9,55,0]
    }else{
      const center=sample(440,24),road=sample(440)
      const wall=nearestBarrier(center.x,center.z,1.19)
      if(!wall)throw Error('Missing arch stone')
      const norm=hypot(road.x-wall.x,road.z-wall.z),nx=(road.x-wall.x)/norm,nz=(road.z-wall.z)/norm
      const x=wall.x+nx*(wall.r+8),z=wall.z+nz*(wall.r+8)
      const yaw=Math.atan2(-nx,nz)
      put(p,x,z,yaw,25,project(x,z).d)
      inspection=[-7,7,5,.9,53,-1.7]
    }
    wait=-1;setMode('race');snap();dust.reset();water.clear()
  },
  contactCleanup:()=>{
    if(qaReplayFixture){
      const {mesh,obstacle}=qaReplayFixture
      scene.remove(mesh);mesh.geometry.dispose();mesh.material.dispose()
      if(qaObstacles.at(-1)===obstacle)qaObstacles.pop()
      qaReplayFixture=null
    }
  },
  contactState:()=>race.cars.slice(0,2).map(c=>({id:c.id,x:c.x,z:c.z,v:c.v,sideSpeed:c.sideSpeed,yaw:c.yaw,hit:c.hit,
    ghost:c.ghost,impact:c.impact?{kind:c.impact.kind,power:c.impact.power,life:c.impact.life}:null})),
`
try{
  const page=await browser.newPage({viewport:{width:512,height:288}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.addInitScript(()=>{localStorage.setItem('dr.sound','false');let seed=315;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)})
  // Dev modules keep their source names. Only the local QA route is changed.
  await page.route(/\/src\/main\.js(?:\?|$)/,async route=>{
    const response=await route.fetch(),body=await response.text()
    const qaStart=/if\s*\(qa\)\s*window\.qa\s*=\s*\{/
    assert.ok(qaStart.test(body),'QA injection point changed')
    await route.fulfill({response,body:'import {obstacle as qaObstacle,obstacles as qaObstacles} from "/desert-rasing/src/course.js"; let qaReplayFixture=null;\n'+body.replace(qaStart,m=>m+hook)})
  })
  await page.goto(URL+'?qa')
  await page.waitForSelector('#start:enabled',{timeout:90000})
  await page.evaluate(level=>qa.quality(level),+LEVEL)
  for(const kind of (process.env.KINDS||'glance,direct,rear').split(',')){
    const dir=OUTPUT+'/'+kind;mkdirSync(dir,{recursive:true})
    await page.evaluate(kind=>{
      document.querySelector('#start').click();qa.setGrid();qa.contactSetup(kind)
    },kind)
    const trace=[]
    for(let i=0;i<+FRAMES;i++){
      const {state,jpg}=await page.evaluate(i=>{
        if(i)qa.step(1/12)
        qa.frame()
        const canvas=document.querySelector('#view')
        if(canvas.getContext('webgl2').getError())throw Error('WebGL capture')
        return {state:qa.contactState(),jpg:canvas.toDataURL('image/jpeg',.92)}
      },i)
      trace.push(state)
      writeFileSync(dir+'/'+String(i).padStart(3,'0')+'.jpg',Buffer.from(jpg.split(',')[1],'base64'))
    }
    const first=trace.findIndex(f=>f[0].impact||f[1].impact)
    writeFileSync(dir+'/trace.json',JSON.stringify({kind,first,trace},null,2))
    console.log(kind,'first contact frame',first,'initial',trace[0].map(c=>c.v),'final',trace.at(-1).map(c=>c.v))
    assert.ok(first>0,'must capture an approach and contact: '+kind)
    assert.ok(trace.every(f=>!f[0].ghost),'unexpected recovery: '+kind)
    await page.evaluate(()=>qa.contactCleanup())
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
