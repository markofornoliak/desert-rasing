import './style.css'
import * as T from 'three'
import {V,loadDecals} from './mesh.js'
import {shareAir} from './light.js'
import {desert} from './desert.js'
import {vehicle} from './cars.js'
import {Race,dt} from './race.js'
import {clamp,sin,cos,elevation,basin,sample,length,angle,abs,project,hypot,smooth,mix,nearestBarrier} from './course.js'
import {pixelRatio,resolutionController,adaptiveQuality,refreshBudget} from './resolution.js'
import {monitor} from './measure.js'
import {surfaces,atmosphere,film} from './effects.js'
import {haptics} from './cacti.js'
import {Motor} from './audio.js'
import {read,store} from './preferences.js'
import {MODELS,DEFAULT_MODEL,modelIndex,normalizeModel,assignment,bindModels} from './vehicle-selection.js'
import {$,input,hud,options,panels,vehicleSelector} from './ui.js'

const params=new URLSearchParams(location.search)
const qa=params.has('qa'),benchmark=!qa&&params.has('benchmark')
let canvas=$('#view')
const pauseFrame=()=>new Promise(r=>requestAnimationFrame(r))
const preset=['Low','Medium','High','Ultra']

const boot=window.dustBoot
let bootStage='module'
function stage(next){bootStage=next;return boot?.mark(next)}
async function launch(){
  if(stage('context')===false)return
  // High-performance is a preference, not a requirement. A rejected request
  // can still succeed with the browser's default attributes/GPU.
  let gl
  const freshCanvas=()=>{
    const next=canvas.cloneNode(false)
    canvas.replaceWith(next);canvas=next
  }
  const context=attrs=>{
    let candidate
    try{
      candidate=attrs?canvas.getContext('webgl2',attrs):canvas.getContext('webgl2')
      if(candidate&&!candidate.isContextLost()&&candidate.getContextAttributes())return candidate
    }catch(error){console.warn('WebGL 2 context request failed',error)}
    // A non-null but unusable context pins its attributes to this canvas.
    if(candidate)freshCanvas()
    return null
  }
  for(const ms of [0,350,1200,2400]){
    if(ms){await new Promise(resolve=>setTimeout(resolve,ms));freshCanvas()}
    gl=context({alpha:false,antialias:false,powerPreference:'high-performance'})||context()
    if(gl)break
  }
  if(!gl)throw Error('WebGL 2 is unavailable.')
  const maxLevel=gl.getParameter(gl.MAX_TEXTURE_SIZE)<4096?0:
    !gl.getExtension('EXT_color_buffer_float')||gl.getParameter(gl.MAX_SAMPLES)<4?1:2
  // Auto keeps its original ceiling; an explicit preset cannot request effects
  // whose required capabilities are missing on the chosen context.
  const qualityLimit=maxLevel<2?maxLevel:3
  const choose=()=>Math.min(maxLevel,matchMedia('(pointer:coarse)').matches?1:2)
  const autoQuality=adaptiveQuality(maxLevel)
  let budget=1000/60
  // Sample during loading, before the first expensive scene submission.
  function calibrate(){
    const intervals=[]
    let previous
    function tick(now){
      if(document.hidden)return
      if(previous)intervals.push(now-previous)
      previous=now
      if(intervals.length<16)requestAnimationFrame(tick)
      else budget=refreshBudget(intervals)
    }
    requestAnimationFrame(tick)
  }
  calibrate()
  const renderer=new T.WebGLRenderer({canvas,context:gl})
  // Three normally logs link failures and carries on. Do not enable Start
  // after a failed startup shader. Preserve its regular diagnostics afterward.
  renderer.debug.onShaderError=(gl,program,vertex,fragment)=>{
    stage('shader')
    console.error('Startup shader failed',gl.getProgramInfoLog(program),gl.getShaderInfoLog(vertex),gl.getShaderInfoLog(fragment))
    throw Error('Startup shader compilation or link failed')
  }
  renderer.info.autoReset=false
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=.998
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.12,985)
  const motor=new Motor(),pulse=haptics()
  let race=new Race(),mode='menu',time=0,last=0,quality=options.auto?choose():options.level,scale=1
  let wait=0,acc=0,frozen=false,contextLost=false,disposed=false,resizePending=true,frameId
  const demo={...race.player,x:0,z:30,y:elevation(0,30),yaw:0}
  let selected=benchmark?DEFAULT_MODEL:read('vehicle',DEFAULT_MODEL)
  let activeAssignment=assignment(DEFAULT_MODEL)
  // Immutable model order vs stable driver-index lookup for race effects.
  // Never move Race objects, change car.t or mutate canonical model IDs.
  const menuFrame=new Float64Array(MODELS[modelIndex(selected)].frame),menuFrom=menuFrame.slice()
  let menuChangeTime=-1,selector
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
  let omit,ultra,request=0,adjustScale
  const logicalSize=new T.Vector2()
  const resize=()=>{
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    camera.aspect=w/h
    camera.updateProjectionMatrix()
    const native=pixelRatio(quality,w,h,devicePixelRatio)
    const ratio=qa?(omit==='pixels'?.75:1):native*scale
    renderer.getSize(logicalSize)
    if(logicalSize.x!==w||logicalSize.y!==h||renderer.getPixelRatio()!==ratio){
      renderer.setDrawingBufferSize(w,h,ratio)
    }
    // A newly installed Ultra lens can need sizing even on an unchanged canvas.
    ultra?.lens.resize(canvas.width,canvas.height)
    resizePending=false
  }
  resize()
  const queueResize=()=>{resizePending=true}
  addEventListener('resize',queueResize)
  window.visualViewport?.addEventListener('resize',queueResize)
  stage('assets')
  $('#progress').value=26
  await pauseFrame()
  const decalsReady=loadDecals()
  // Observe both concurrent downloads even if the other one rejects first.
  decalsReady.catch(()=>{})
  const world=await desert(scene,renderer,decalsReady)
  $('#progress').value=65
  await pauseFrame()
  const models=Object.freeze(race.cars.map(c=>vehicle(scene,c,world.global.strata.value)))
  const driverModels=models.slice()
  const dust=atmosphere(scene,world,driverModels),water=surfaces(scene,world,renderer),grade=film(renderer,world)
  const finishes=shareAir(scene,world.global)
  $('#progress').value=84
  await document.fonts.ready
  await pauseFrame()
  let meter=monitor(renderer),nextRead=0,shadowTime=-1,previousMode=null
  const notice=document.createElement('div')
  notice.id='graphicsNotice'
  notice.setAttribute('role','status')
  document.body.appendChild(notice)
  let keys,ui
  async function selectQuality(q,startScale=1,manual=false){
    const ticket=++request
    notice.textContent=''
    if(q>qualityLimit){
      q=qualityLimit
      notice.textContent='Graphics limited · Using '+preset[q]
      setTimeout(()=>{if(ticket===request)notice.textContent=''},6000)
      if(manual){options.level=q;store('level',q);ui?.refreshSettings()}
    }
    if(q===3&&!ultra){
      notice.textContent='Loading Ultra…'
      try{
        const assets=await import('./ultra/index.js').then(m=>m.loadUltra(!(qa&&params.has('rgba'))))
        if(disposed||ticket!==request){assets.dispose();return}
        ultra=assets.install(scene,world,models,finishes,water,grade)
        notice.textContent=''
        adjustScale=resolutionController()
      }catch(error){
        if(disposed||ticket!==request)return
        console.error('Ultra assets unavailable',error)
        notice.textContent='Ultra unavailable · Using High'
        setTimeout(()=>{if(ticket===request)notice.textContent=''},6000)
        q=2
        if(manual){
          options.level=q
          store('level',q)
          ui?.refreshSettings()
        }
      }
    }else if(q!==3&&ultra){
      ultra.dispose();ultra=null
    }
    quality=q;scale=startScale
    const sh=world.light.shadow,size=[512,1024,1536,2048][q]
    if(size!==sh.mapSize.x){
      sh.map?.dispose();sh.map=null;sh.mapSize.set(size,size)
    }
    renderer.shadowMap.needsUpdate=true
    shadowTime=-1
    resizePending=true;meter.reset();last=0
  }
  if(benchmark){
    const fixed=preset.findIndex(name=>name.toLowerCase()===params.get('benchmark').toLowerCase())
    quality=fixed<0?choose():fixed
  }
  await selectQuality(quality,1,!benchmark&&!options.auto)
  const focus=V(),target=V(),eye=V()
  let heading=0,travel=0,boom=0,pull=0,look=0,fov=55,ySpeed=0
  function snap(){
    const p=race.player
    heading=p.yaw;travel=p.y;boom=6.55;pull=0;look=0;fov=55;ySpeed=0;acc=0
  }
  let inspection
  function pose(menu,p,delta){
    const ar=camera.aspect
    camera.clearViewOffset()
    if(qa&&inspection){
      const [x,y,z,lookY,angle,lookZ=0]=inspection,s=sin(p.yaw),c=cos(p.yaw)
      camera.position.set(p.x+x*c-z*s,p.y+y,p.z+x*s+z*c)
      camera.lookAt(p.x-lookZ*s,p.y+lookY,p.z+lookZ*c)
      camera.fov=angle
    }else if(menu){
      const theta=.737+sin(time*.135)*.069
      const goal=MODELS[modelIndex(selected)].frame
      const t=reducedMotion.matches?1:smooth(0,.18,time-menuChangeTime)
      for(let i=0;i<3;i++)menuFrame[i]=mix(menuFrom[i],goal[i],t)
      const R=(ar<1?8.35:7.58)+menuFrame[0]
      eye.set(p.x+sin(theta)*R,p.y+1.91+.117*cos(time*.175)+menuFrame[1],p.z+cos(theta)*R)
      target.set(p.x,p.y+1.376+menuFrame[2],p.z)
      camera.fov=ar<1?2*Math.atan(.398/ar)*180/Math.PI:Math.max(33,2*Math.atan(.65/ar)*180/Math.PI)
      camera.position.copy(eye)
      camera.lookAt(target)
      camera.setViewOffset(ar*1000,1000,ar<1?-ar*35:-ar*165,ar<1?-22:-36,ar*1000,1000)
    }else{
      const k=1-Math.exp(-delta*7),v=clamp(abs(p.v)/58),intro=smooth(2.94,4.35,wait)
      heading+=angle(p.yaw-heading)*(1-Math.exp(-delta*(p.drift?4.5:9)))
      look=mix(look,clamp(-p.sideSpeed*.016,-.24,.24),k)
      const theta=heading+look-intro*1.03
      // Keep the rear lamps and their reflection in the chase view at the ford.
      const ford=smooth(2.6,.64,basin(p.x,p.z))
      const s=sin(theta),c=cos(theta)
      let clear=1
      if(ford>0)for(const rival of race.cars){
        if(!rival.id)continue
        const dx=rival.x-p.x,dz=rival.z-p.z,behind=dz*c-dx*s
        const overlap=smooth(2.9,.8,abs(dx*c+dz*s))*smooth(2,4,behind)*smooth(9,5,behind)
        clear=Math.min(clear,1-overlap)
      }
      const wanted=(ar<1?8.05:6.62)+v*.84+ford*(2.45*clear-1.1)+clamp(p.ax*.023,-.28,.49)
      boom=mix(boom,wanted,k)
      pull=mix(pull,+p.boost,1-Math.exp(-delta*(p.boost?22:7)))
      const speedFov=(ar<1?74:ar>2?50:53)+v*8
      fov=mix(fov,speedFov,1-Math.exp(-delta*5))
      camera.fov=fov+10*pull-intro*11
      // Integrate a critically damped spring in bounded increments on landings.
      for(let remain=delta;remain>0;remain-=dt){
        const h=Math.min(dt,remain)
        ySpeed+=((p.y-travel)*156-ySpeed*24)*h
        travel+=ySpeed*h
      }
      // Spatial frequencies keep the vibration in step with the wheels.
      const rough=p.wet?.013:p.off?.044:.018
      const roadShake=options.shake?rough*v*p.numContact*.25:0
      const shake=options.shake?p.hit*.083+.072*smooth(0,.2,p.kick):0
      const bump=roadShake*(sin(p.spin*1.21)+.53*sin(p.spin*2.7)+.42*sin(p.spin*.39))
      const sway=roadShake*.55*cos(p.spin*.81)+shake*sin(time*39)
      let arm=boom+.5*pull
      for(let r=1.6;r<arm;r+=.57){
        const b=nearestBarrier(p.x-s*r,p.z+c*r)
        if(b&&b.h>1.8){arm=Math.max(2.8,r-.65);break}
      }
      const x=p.x-s*arm,z=p.z+c*arm
      const tall=activeAssignment[0]===4?1:0
      const y=Math.max(travel+3.03+v*.39+sin(time*58)*shake+bump-intro*1.31+tall*.68,elevation(x,z)+1.08,p.y+1.54+tall*.78)
      camera.position.set(x+c*sway,y,z+s*sway)
      const road=sample(p.d+13)
      const tilt=clamp(elevation(road.x,road.z)-elevation(p.x,p.z),-1.42,1.23)
      camera.lookAt(p.x+s*(8-intro*7),travel+.62-ford*.95+tilt*.46+intro*.39+tall*.24,p.z-c*(8-intro*7))
      camera.rotateZ(-p.roll*.12)
      if(ar<1)camera.setViewOffset(ar*1000,1000,0,-29,ar*1000,1000)
    }
    camera.updateProjectionMatrix()
  }
  function selectVehicle(id){
    if(mode!=='menu'||ui?.visible()||contextLost)return
    id=normalizeModel(id)
    if(id===selected)return
    selected=id;store('vehicle',id)
    const goal=MODELS[modelIndex(id)].frame
    menuFrom.set(menuFrame)
    // Never start a transition closer than the new model's safe framing.
    menuFrom[0]=Math.max(menuFrom[0],goal[0])
    menuChangeTime=time;shadowTime=-1
    selector?.render(id,true)
  }
  const setMode=m=>{
    if(m!=='menu')selector?.cancel()
    else{menuFrame.set(MODELS[modelIndex(selected)].frame);menuFrom.set(menuFrame);menuChangeTime=-1}
    mode=m;document.body.dataset.mode=m
    $('#menu').hidden=m!=='menu';$('#hud').hidden=m==='menu'||m==='results'
  }
  function start(event){
    if(contextLost||!qa&&mode!=='menu'&&!frozen&&mode!=='results')return
    activeAssignment=assignment(selected);bindModels(driverModels,models,activeAssignment)
    motor.activate(options.sound)
    motor.reset()
    race=new Race(options.realistic,world.field);snap();dust.reset();water.clear();keys.clear()
    wait=4.35;last=0;frozen=false;setMode('intro');keys.activateTilt(event)
    autoQuality.reset();meter.reset();ui.close();hud(race,wait,0)
  }
  function resume(event){
    if(contextLost)return
    motor.activate(options.sound);frozen=false;keys.clear();keys.activateTilt(event);last=0;meter.reset()
  }
  function home(){
    dust.reset();water.clear();setMode('menu');keys.clear();last=0;wait=0;frozen=false
    motor.activate(options.sound)
  }
  function pause(){
    if(benchmark||frozen||mode==='menu'||mode==='results')return
    keys.clear();frozen=true;motor.activate(false);ui.paused()
  }
  function recover(){
    if(!benchmark&&mode==='race'&&!frozen){race.recover();snap()}
  }
  function escape(event){
    if(benchmark)return
    if(ui.visible()){
      if(ui.submenu())ui.back()
      else if(frozen){ui.close();resume(event)}
      else if(mode==='results'){ui.close();home()}
    }else pause()
  }
  function changed(key,event){
    if(key==='touchMode'||key==='pedals'){keys.layout();if(key==='touchMode'&&options.touchMode==='tilt')keys.centerTilt(event)}
    if(key==='sound')motor.activate(options.sound&&!frozen)
    if(key==='auto'||key==='level'){
      autoQuality.reset()
      selectQuality(options.auto?choose():options.level,1,!options.auto)
    }
    $('#stats').hidden=!options.stats
  }
  keys=input({driving:()=>!frozen&&(mode==='race'||mode==='intro'),menu:()=>mode==='menu'&&!ui?.visible(),start,escape,recover,cycleVehicle:dir=>selector?.change(dir),tiltChanged:()=>ui?.refreshTilt()})
  ui=panels({start,resume,home,pause,recover,changed,paused:()=>frozen,closed:()=>{},centerTilt:event=>{if(frozen||mode==='menu')keys.centerTilt(event)},tiltStatus:()=>keys.tiltStatus(),
    modelLabel:slot=>activeAssignment[slot]===slot?'':' · '+MODELS[activeAssignment[slot]].name})
  selector=vehicleSelector({menu:()=>mode==='menu'&&!ui.visible(),selected:()=>selected,select:selectVehicle})
  const background=()=>{selector.cancel();keys.clear();pause();motor.activate(false);last=0}
  addEventListener('blur',background)
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)background()
    else{last=0;meter.reset();autoQuality.reset();calibrate();if(!frozen)motor.activate(options.sound&&!!motor.ctx)}
  })
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();contextLost=true;background()
    // Detach target listeners while the old context is still lost. On restore
    // Three.js constructs new GL state, which cannot delete the old handles.
    // Rich model meshes are lazy and may outlive their current preset.
    // Release their old GL listeners in the lost-context epoch.
    for(const model of models)model.releaseTransientBody()
    world.relief.reset();water.reset();grade.reset();ultra?.lens.reset()
    world.light.shadow.map?.dispose();world.light.shadow.map=null
    $('#load').hidden=false;$('#status').textContent='Restoring graphics'
  })
  canvas.addEventListener('webglcontextrestored',()=>{
    meter=monitor(renderer);contextLost=false;resizePending=true;last=0
    renderer.shadowMap.enabled=true;renderer.shadowMap.needsUpdate=true;shadowTime=-1
    $('#load').hidden=true
  })
  // Repeated 1/60 s subtractions can leave a tiny residual at green or a tick boundary.
  const epsilon=1e-12
  function simulate(delta,auto=false){
    if(frozen||mode==='menu'||mode==='results')return
    if(mode==='intro'){
      const prev=Math.ceil(wait)
      race.stage(keys.get(race.player).gas,wait,Math.min(wait,delta))
      wait-=delta
      if(abs(wait)<epsilon)wait=0
      if(Math.ceil(wait)<prev&&wait<=3)motor.tone(wait<=0)
      if(wait>0)return
      setMode('race')
      delta=-wait
    }else wait-=delta
    acc+=delta
    const controls=keys.get(race.player)
    while(acc+epsilon>=dt){
      const before=race.player.ghost
      const breaks=race.breaks,first=breaks.count
      race.tick(controls,auto)
      motor.tick(race)
      water.tick(race.cars,quality)
      acc-=dt
      const feedback=(!qa||window.qa.mockHaptics)&&!auto&&!benchmark&&!document.hidden&&options.haptics
      if(race.player.boostTime===dt)pulse(30,feedback,performance.now(),navigator)
      for(let i=first;i<breaks.count;i++){
        const hit=breaks.pool[i%breaks.pool.length]
        dust.snap(hit)
        if(!hit.car)pulse(15,feedback,performance.now(),navigator)
        shadowTime=-1;water.invalidate()
      }
      if(before<=0&&race.player.ghost>0)snap()
      if(race.player.finish){
        motor.activate(false);setMode('results');keys.clear();ui.results(race);break
      }
    }
  }
  function readStats(now){
    if(benchmark||qa||frozen||document.hidden||now<nextRead||!(options.stats||options.auto||ultra))return
    const m=meter.read(budget)
    if(m.frames<5)return
    nextRead=now+900
    // Non-overlapping windows prevent a single compile stall being counted twice.
    meter.reset()
    if(options.stats){
      $('#stats').hidden=false
      $('#stats').textContent=preset[quality]+'  '+Math.round(m.fps)+' fps  '+m.ms+' ms  CPU '+m.cpu+'  GPU '+(m.gpu??'—')+'  '+m.pixels.join('×')
    }
    let next=scale
    if(ultra)next=adjustScale(scale,m,budget)
    else if(options.auto){
      const choice=autoQuality.sample(quality,scale,m,budget)
      if(choice.level!==quality){
        // Keep the pixel count continuous across a preset boundary.
        const native=pixelRatio(choice.level,canvas.clientWidth,canvas.clientHeight,devicePixelRatio)
        selectQuality(choice.level,clamp(renderer.getPixelRatio()/native,.6,1))
        return
      }
      next=choice.scale
    }
    if(next!==scale){scale=next;resizePending=true}
  }
  const heroPixels=q=>canvas.height/(2*Math.tan(camera.fov*Math.PI/360)*Math.max(1,Math.hypot(camera.position.x-q.x,camera.position.y-q.y,camera.position.z-q.z)))
  function frame(now,forced){
    if(disposed)return
    if(contextLost||document.hidden&&!qa)return
    if((frozen||mode==='results')&&!resizePending&&!qa)return
    meter.begin(now)
    if(resizePending||qa&&canvas.clientWidth/canvas.clientHeight!==camera.aspect)resize()
    const delta=frozen?0:forced??(last?Math.min(.25,(now-last)/1000):0)
    last=now;time+=delta
    simulate(delta,benchmark)
    const menu=mode==='menu'
    const p=menu?demo:race.player
    focus.set(p.x,p.y,p.z)
    pose(menu,p,delta)
    world.update(camera,focus,time,quality,menu,race)
    if(menu){
      const chosen=modelIndex(selected)
      // No overlap, no queued models: one existing canonical model, latest
      // selection wins even if Start arrives before the next animation frame.
      models.forEach((v,i)=>v.update(demo,time,0,quality,i===chosen,v.id===0?heroPixels(demo):Infinity))
    }else{
      driverModels.forEach((v,i)=>{
        const q=race.cars[i]
        v.update(q,time,hypot(p.x-q.x,p.z-q.z),quality,true,v.id===0?heroPixels(q):Infinity)
      })
    }
    dust.jets.update(race.cars,time,menu)
    ultra?.update()
    dust.update(race.cars,p,time,delta,quality,menu)
    if(!menu)hud(race,wait,time)
    motor.update(p,menu?[p]:race.cars,quality===0)
    renderer.info.reset()
    // During the camera fly-in only the sun moves relative to the parked
    // shadow casters. Refresh immediately on launch, recovery or movement.
    const parked=mode==='intro'||mode==='race'&&race.cars.every(c=>abs(c.v)<.05&&abs(c.vy)<.15&&!c.ghost)
    const update=menu?.18:parked?.1:quality===0?1/30:0
    renderer.shadowMap.autoUpdate=false
    const dirty=shadowTime<0||time-shadowTime>=update||previousMode!==mode
    world.relief.update(quality,menu)
    if(omit!=='mirror')water.update(camera,p,quality,menu)
    if(omit==='particles')dust.plumes.visible=false
    if(omit==='rocks')world.cliffs.visible=false
    if(dirty&&omit!=='shadow'){renderer.shadowMap.needsUpdate=true;shadowTime=time}
    previousMode=mode
    grade.render(scene,camera,p,quality,ultra?.lens,omit==='post')
    if(omit==='particles')dust.plumes.visible=true
    meter.end()
    readStats(now)
  }
  // Manual draws in deterministic QA mode only. No automated driving in regular sessions.
  if(qa)window.qa={get selector(){
    return {selected,active:activeAssignment.map(i=>MODELS[i].id),driverModels:driverModels.map(v=>MODELS[v.id].id),
      player:race.player.id,visible:models.filter(v=>v.root.visible).map(v=>MODELS[v.id].id),
      models:models.map(v=>({id:MODELS[v.id].id,visible:v.root.visible,body:v.body.visible,tire:v.tires.visible,
        bodyTriangles:v.mesh.geometry.index.count/3,tireTriangles:v.tires.geometry.index.count/3,shade:v.shade.visible,
        position:v.root.position.toArray(),pipes:v.pipes.map(p=>p.toArray()),ultra:!!v.root.userData.ultraGear,
        lenses:!!v.body.getObjectByName('Ultra optical lenses')}))}
  },resources:()=>{
    const geometries=new Set(),materials=new Set(),attributes=new Set()
    let objects=0
    scene.traverse(o=>{objects++;if(o.geometry)geometries.add(o.geometry);if(o.material)materials.add(o.material);if(o.instanceMatrix)attributes.add(o.instanceMatrix)})
    for(const v of models){geometries.add(v.baseBody);geometries.add(v.baseTire);if(v.heroLiteGeometry)geometries.add(v.heroLiteGeometry);if(v.highGeometry)geometries.add(v.highGeometry)}
    for(const g of geometries){if(g.index)attributes.add(g.index);for(const a of Object.values(g.attributes))attributes.add(a)}
    return {objects,geometries:geometries.size,materials:materials.size,geometryBytes:[...attributes].reduce((n,a)=>n+a.array.byteLength,0),programs:renderer.info.programs.length,renderers:1,canvas:document.querySelectorAll('#view').length,...meter.read()}
  },get telemetry(){return race.cars.map(c=>({id:c.id,x:c.x,y:c.y,z:c.z,v:c.v,vy:c.vy,ax:c.ax,sideSpeed:c.sideSpeed,yaw:c.yaw,omega:c.omega,steer:c.steer,nitro:c.nitro,boost:c.boost,hit:c.hit,ghost:c.ghost,impact:c.impact,d:c.d,gate:c.gate,laps:c.laps.slice(),finish:c.finish,gear:c.gear,rpm:c.rpm,drift:c.drift,wheel:c.wheel.slice(),wetMask:c.wetMask}))},
    get camera(){return [...camera.matrixWorld.elements,...camera.projectionMatrix.elements]},get info(){return meter.read()},reset:()=>meter.reset(),get state(){
    const c=race.player
    return {broken:race.breaks?.count,mode,frozen,realistic:race.realistic,wait,time:race.time,input:keys.get(c),
      d:c.d,v:c.v,laps:c.laps,position:c.position,boost:c.boost,steer:c.steer,drift:c.drift,ghost:c.ghost,tilt:keys.tiltStatus(),
      rpm:c.rpm,gear:c.gear,engine:motor.engine?.node.constructor.name,
      audio:motor.ctx?.state,wet:c.wet,quality,lost:contextLost,renderer:gl.getParameter(gl.RENDERER)}
  },omit:pass=>{
    omit=pass;resizePending=true
    if(ultra)ultra.lens.forceMSAA=pass==='msaa'
  },approachCactus:()=>{
    const plant=world.field.plants.find(p=>p.x===15&&p.z===-21)
    const p=race.player,x=plant.x+1.12,z=plant.z+7
    Object.assign(p,{x,z,y:elevation(x,z),d:-z,loc:project(x,z),yaw:0,v:15})
    snap()
    return plant.id
  },inspect:pose=>{inspection=pose},verifyRace:(realistic=false)=>{
    // Exercise the populated course without touching player input, clocks or records.
    const sim=new Race(realistic,world.field),recoveries=Array(6).fill(0)
    const reset=sim.recover.bind(sim)
    sim.recover=c=>{recoveries[c.id]++;reset(c)}
    let air=0,wet=false,minReversal=Infinity
    const shifts=sim.cars.map(()=>({gear:1,dir:0,last:0}))
    while(sim.time<370&&sim.cars.some(c=>!c.finish)){
      sim.tick(undefined,true)
      air=Math.max(air,sim.player.air);wet||=sim.player.wet
      for(const c of sim.cars){
        const s=shifts[c.id],dir=Math.sign(c.gear-s.gear)
        if(!dir)continue
        if(s.dir===-dir)minReversal=Math.min(minReversal,sim.time-s.last)
        s.dir=dir;s.gear=c.gear;s.last=sim.time
      }
    }
    return {realistic,air,wet,recoveries,minReversal,results:sim.cars.map(c=>({id:c.id,shifts:c.shifts,time:c.finish,gate:c.gate,laps:c.laps.length}))}
  },frame:(delta=0)=>{frame(performance.now(),delta);gl.finish()},
  step:(seconds,auto=false)=>{
    for(let i=0;i<Math.round(seconds*60);i++){
      time+=1/60;simulate(1/60,auto)
      if(!frozen&&mode==='race'){pose(false,race.player,1/60);dust.update(race.cars,race.player,time,1/60,quality,false)}
    }
  },quality:selectQuality,setGrid:()=>{wait=-1;setMode('race');snap()},
  lose:()=>{const l=gl.getExtension('WEBGL_lose_context');if(!l)return false;l.loseContext();setTimeout(()=>l.restoreContext(),300);return true}}
  addEventListener('pagehide',e=>{
    keys.clear();selector.cancel()
    if(e.persisted){background();return}
    disposed=true;cancelAnimationFrame(frameId)
    ultra?.dispose()
    motor.dispose();meter.dispose();water.dispose();grade.dispose();world.relief.dispose()
    const resources=new Set()
    scene.traverse(m=>{
      if(m.geometry)resources.add(m.geometry)
      if(m.isInstancedMesh)resources.add(m)
      if(m.material){resources.add(m.material);if(m.material.map)resources.add(m.material.map);if(m.material.userData.data?.door)resources.add(m.material.userData.data.door.value);if(m.material.userData.letters)resources.add(m.material.userData.letters)}
    })
    for(const r of resources)r.dispose()
    for(const name of ['strata','playa','density'])world.global[name].value.dispose()
    scene.environment.dispose();world.light.shadow.dispose();renderer.dispose()
    renderer.forceContextLoss()
  })
  if(benchmark){
    const {measureTour}=await import('./tour.js')
    document.body.classList.add('testing')
    renderer.debug.onShaderError=null
    boot?.ready()
    $('#load').hidden=true
    await measureTour({
      preset:preset[quality],
      prepare(seconds){
        race=new Race(false,world.field);snap();dust.reset();water.clear();setMode('race')
        wait=-1;last=0;frozen=false
        for(let i=0;i<Math.round(seconds*60);i++){
          time+=1/60;simulate(1/60,true)
          pose(false,race.player,1/60)
          dust.update(race.cars,race.player,time,1/60,quality,false)
        }
      },
      reset:()=>meter.reset(),read:()=>meter.read(budget),
      draw:(now)=>{
        if(disposed||document.hidden||contextLost||frozen)return false
        frame(now)
        return true
      }
    })
  }else{
    stage('frame')
    frame(performance.now())
    // Do not schedule the regular loop or expose Start until the first draw succeeds.
    if(gl.isContextLost())throw Error('Graphics context lost before first frame')
    renderer.debug.onShaderError=null
    boot?.ready()
    $('#start').disabled=false;selector.enable()
    $('#load').hidden=true
    if(!qa){
      function animate(now){
        if(disposed)return
        frameId=requestAnimationFrame(animate)
        frame(now)
      }
      frameId=requestAnimationFrame(animate)
    }
  }
}
launch().catch(error=>{
  console.error(error)
  boot?.fail(bootStage)
})
