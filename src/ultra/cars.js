import * as T from 'three'
import {Batch} from '../mesh.js'
import {illuminate} from './light.js'
import {precisionExterior,ultraWheel} from '../cars.js'
import {contacts,tireOffset} from '../race.js'
import {formedExterior} from './construction.js'

// Paint, bare metal and seals share a draw. Dust accumulates preferentially
// below the belt line. Mud rides up behind the wheel and masks the varnish.
const coating=`
  vec3 fines=texture2D(mudColor,uv0*.77).rgb;
  float grain=texture2D(mudSurface,uv0*1.35).b;
  float apron=1.-smoothstep(.46,1.31,localP.y);
  float dust=clamp((.044+wear)*(.18+.82*apron)*(.31+grain+fleck.g),0.,.86)*sealed;
  float kick=exp(-abs(abs(localP.z-.23)-1.47)*2.);
  float splatter=localClay*(.42+.58*paintZone)*smoothstep(.42,.70,.57*grain+.43*scar+.16*kick);
  // Fine manufacturing marks sampled from existing maps. Derivatives fade
  // the high frequency variation before it can sparkle at distance.
  float grainFine=texture2D(mudSurface,uv0*7.0).b;
  float fineFade=1.-smoothstep(.045,.15,length(fwidth(uv0*7.0)));
  float chip=paintZone*smoothstep(.796,.91,.56*grain+.44*scar+.12*apron);
  float gap=0.;
  if(vFinish.z<-.5){
    vec2 side=vec2(localP.z,localP.y);
    float seam=min(abs(side.x+.684),abs(side.x-.63+.13*(side.y-.61)));
    seam=min(seam,abs(side.y-.603)+max(0.,abs(side.x)-.638));
    gap=(1.-smoothstep(.003,.007+fwidth(seam)*.57,seam))*step(.985,abs(localP.x));
    gap*=1.-smoothstep(1.13,1.19,side.y);
  }
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.11,.043,.018),chip);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.33,.198,.107)*(.54+grain),dust);
  diffuseColor.rgb=mix(diffuseColor.rgb,fines*.65,splatter);
  diffuseColor.rgb*=1.-.946*gap;
  float roughnessFactor=mix(clamp(vFinish.y+(grainFine-.5)*.045*fineFade,.09,.96),.83,dust+chip*.12);
  roughnessFactor=mix(roughnessFactor,.80,splatter);
  roughnessFactor=mix(roughnessFactor,.9,gap);
  diffuseColor.rgb*=1.+.17*paintZone*(1.-splatter);
  float lacquer=paintZone*(1.-dust)*(1.-splatter)*(1.-gap)*(1.-chip);
`
const lamps=`
  if(vFinish.z>0.){
    float power=vFinish.z;
    if(numbered>.5&&localP.z>2.&&diffuseColor.g<.13){
      float radius=length(vec2(abs(localP.x)-.797,localP.y-.931));
      float rib=0.;
      float reflector=exp(-radius*9.)+.52*exp(-abs(radius-.121)*120.);
      power*=(.55+.45*reflector)*(1.+brake*3.0);
      diffuseColor.rgb*=vec3(.71,.71,.67);
    }
    if(numbered<.5)power*=1.+brake*step(diffuseColor.g,.13)*3.6;
    totalEmissiveRadiance+=power*diffuseColor.rgb;
  }
`

// A separate material for each car keeps its live damage and dirt uniforms.
function panels(global,maps,base,hero=false){
  const m=new T.MeshPhysicalMaterial({vertexColors:true,clearcoat:1,clearcoatRoughness:.103})
  m.customProgramCacheKey=()=> 'ultra-panel-'+Number(hero)
  m.onBeforeCompile=(s,r)=>{
    base(s,r,{coating,lamps,film:'paintZone+.28*(1.-paintZone)*sealed'})
    illuminate(s,global)
    Object.assign(s.uniforms,{mudColor:maps.mudColor,mudSurface:maps.mudSurface})
    s.fragmentShader='uniform sampler2D mudColor,mudSurface;\n'+s.fragmentShader
      .replace('#include <lights_physical_fragment>',`
        metalnessFactor*=1.-max(splatter,gap);
        #include <lights_physical_fragment>
        material.clearcoat*=max(lacquer,film*(1.-gap));
        material.clearcoatRoughness=mix(material.clearcoatRoughness+.039*grain+.13*dust,.068,film);`)
  }
  return m
}

function wheels(global,maps,base,key){
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.66,metalness:.23})
  m.customProgramCacheKey=()=>key+'-scan-tire'
  m.onBeforeCompile=(s,r)=>{
    base(s,r,{coating:`
        vec2 uv=1.6*tireP.yz+vec2(.8,.3)*tireP.x;
        float grit=texture2D(mudSurface,uv).b;
        float dirt=tireLive*rubber*(.03+.54*wear)*grit;
        float clay=tireCoat.y*smoothstep(.28,.8,grit)*(.17+.62*rubber);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.25,.136,.075),dirt);
        diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(mudColor,uv).rgb*.66,clay);`})
    illuminate(s,global)
    Object.assign(s.uniforms,{mudColor:maps.mudColor,mudSurface:maps.mudSurface})
    s.fragmentShader='uniform sampler2D mudColor,mudSurface;\n'+s.fragmentShader
  }
  return m
}

function glazing(global){
  // Thin tinted panes. Fresnel coverage increases towards grazing incidence
  // without a second full-scene render for transmission.
  const glass=new T.MeshPhysicalMaterial({color:0x233d44,ior:1.52,roughness:.068,transparent:true,depthWrite:false,opacity:.32})
  glass.onBeforeCompile=s=>{
    illuminate(s,global)
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      float edge=pow(1.-saturate(dot(normal,normalize(vViewPosition))),5.);
      diffuseColor.a=mix(opacity,.98,edge);
      outgoingLight+=(totalSpecular/diffuseColor.a-totalSpecular);
      #include <opaque_fragment>`)
  }
  return glass
}

function cockpit(global){
  const b=new Batch()
  const bronze=0xa18562,seal=0x141519
  // Rubber surrounds, wiper, door locks and fittings on the fastback.
  for(const s of [-1,1]){
    b.tube(seal,[s*.889,1.195,-1.03],[s*.802,1.581,-.511],.02,.024)
    // 07 roof gasket is now a single formed rail in precisionExterior.
    b.tube(seal,[s*.929,1.2,-1.04],[s*.934,1.2,.86],.014)
    b.tube(bronze,[s*1.076,.995,.54],[s*1.1,.995,.54],.017,.017)
    b.tube(seal,[s*1.099,.995,.54],[s*1.101,.995,.54],.008,.008)
    b.tube(seal,[s*.694,1.208,-1.065],[s*.061,1.242,-1.002],.011)
    b.tube(0x50515a,[s*.536,1.194,-1.083],[s*.31,1.232,-1.044],.008)
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2
      const x=s*.797+Math.cos(a)*.189,y=.931+Math.sin(a)*.189
      b.tube(0x33231a,[x,y,2.426],[x,y,2.43],.009,.009)
    }
    // Helmet vents and visor pivot bolts.
    for(let j=0;j<3;j++){
      b.tube(seal,[.56+s*.14,1.339+j*.008,-.356],[.56+s*.15,1.34+j*.008,-.36],.005)
    }
    b.tube(bronze,[.56+s*.174,1.409,-.285],[.56+s*.179,1.409,-.285],.009,.009)
    b.tube(0x84311d,[.56+s*.17,1.25,-.345],[.56+s*.2,1.2,-.436],.052,.044)
  }
  b.box(seal,0,1.491,-.829,.221,.067,.028,.011)
  b.tube(seal,[0,1.49,-.829],[0,1.56,-.656],.012)
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.43,metalness:.3})
  m.onBeforeCompile=s=>illuminate(s,global)
  return new T.Mesh(b.build(),m)
}

// Built only while the Ultra installation is active. Each wheel assembly is
// one instanced knuckle, six links (wishbones, toe link and halfshaft)
// and an articulated coilover with a rigid telescoping housing.
// The hubs steer but do not spin, while the wheel's existing matrix spins
// normally. No physics state is mutated.
function linkGeometry(){
  const b=new Batch()
  const steel=[.68,.37,0],machined=[.89,.23,0],seal=[.15,.72,0]
  b.tube(0x55514b,[0,0,0],[0,.85,0],.035,.028,steel,8)
  b.tube(0xc3b9a4,[0,.78,0],[0,1,0],.022,.022,machined,8)
  for(const y of [.035,.965]){
    b.tube(0x242322,[0,y-.045,0],[0,y+.045,0],.058,.058,seal,8)
    b.tube(0x9b9284,[-.052,y,0],[.052,y,0],.025,.025,[.7,.3,0],8)
    // Small retaining flange makes the collar read as a joint, not a tube.
    b.tube(0xa19788,[0,y-.052,0],[0,y-.033,0],.062,.062,steel,8)
  }
  return b.build()
}
function knuckleGeometry(){
  const b=new Batch()
  const steel=[.61,.39,0],machined=[.79,.27,0],seal=[.12,.73,0]
  // x points outboard on both sides. A forged upright carries upper and
  // lower spherical joints and the spindle; the wheel alone spins.
  b.tube(0x484441,[-.215,-.085,0],[-.215,.099,0],.068,.060,steel,12)
  b.tube(0x66625c,[-.215,0,0],[.075,0,0],.073,.052,steel,12)
  for(const y of [-.085,.099]){
    b.add(new T.SphereGeometry(.052,8,5),0x8e8577,-.215,y,0,machined)
    b.tube(0x232323,[-.215,y-.061,0],[-.215,y-.025,0],.058,.038,seal,10)
  }
  for(const z of [-.12,.12]){
    b.tube(0x59544d,[-.215,.035,0],[-.215,.035,z],.044,.039,steel,9)
    b.add(new T.SphereGeometry(.047,8,5),0x978e81,-.215,.035,z,machined)
  }
  // Carrier bridge lies radially outside the rotating disc, inside the
  // rim barrel. Two pad blocks straddle its friction faces (x=.125..156).
  // Nothing extends into the swept spokes beginning around x=.190.
  b.tube(0x55514b,[-.215,.078,0],[-.215,.206,0],.032,.023,steel,9)
  b.box(0x5c5751,-.027,.215,0,.384,.028,.064,.006,steel)
  for(const x of [.109,.171])b.box(0xc46b28,x,.175,0,.029,.065,.115,.008,[.48,.33,0])
  b.box(0xd18743,.140,.211,0,.088,.033,.116,.008,[.48,.33,0])
  for(const z of [-.042,.042]){
    b.tube(0xc5b6a2,[.140,.219,z],[.140,.229,z],.012,.012,machined,6)
    b.box(0x312c29,.140,.222,z,.044,.008,.014,0,seal)
  }
  return b.build()
}
function coilGeometry(){
  const b=new Batch(),helix=[]
  for(let i=0;i<=72;i++){
    const t=i/72,a=t*Math.PI*14
    helix.push(new T.Vector3(.080*Math.cos(a),.053+.354*t,.080*Math.sin(a)))
  }
  b.add(new T.TubeGeometry(new T.CatmullRomCurve3(helix),72,.014,6,false),0xe08b28,0,0,0,[.5,.34,0])
  // Only the spring and exposed piston travel in length. The lower housing
  // is a separate rigid instance, sliding over this polished piston.
  b.tube(0xb8a995,[0,0,0],[0,.46,0],.027,.027,[.89,.22,0],12)
  for(const y of [.028,.415])b.tube(0x292827,[0,y,0],[0,y+.025,0],.092,.092,[.55,.44,0],14)
  for(const y of [.012,.448]){
    b.add(new T.TorusGeometry(.033,.014,6,12).rotateY(Math.PI/2),0x6d655b,0,y,0,[.7,.35,0])
    b.tube(0xbbb2a4,[-.052,y,0],[.052,y,0],.019,.019,[.83,.3,0],8)
  }
  return b.build()
}
function damperHousing(){
  const b=new Batch()
  b.tube(0x55514e,[0,.016,0],[0,.163,0],.047,.047,[.6,.38,0],12)
  b.tube(0x81786e,[0,.147,0],[0,.184,0],.052,.035,[.72,.31,0],12)
  for(let k=0;k<4;k++){
    const y=.035+k*.021
    b.tube(0x82766a,[0,y,0],[0,y+.008,0],.053,.053,[.72,.32,0],10)
  }
  return b.build()
}
function mechanicalMaterial(global){
  const m=new T.MeshStandardMaterial({vertexColors:true,metalness:.68,roughness:.36})
  m.onBeforeCompile=s=>{
    illuminate(s,global)
    s.vertexShader='attribute vec3 finish;varying vec3 partFinish;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npartFinish=finish;')
    s.fragmentShader='varying vec3 partFinish;\n'+s.fragmentShader
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=partFinish.y;')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=partFinish.x;')
  }
  return m
}
function opticalLens(global,data){
  const m=new T.MeshPhysicalMaterial({vertexColors:true,roughness:.14,metalness:.02,clearcoat:.48,
    transparent:true,opacity:.26,depthWrite:false,side:T.DoubleSide})
  m.forceSinglePass=true
  m.onBeforeCompile=s=>{
    s.uniforms.dents=data.dents
    // Same localized body deformation; optical panes never detach from
    // their housings when the current visual dent state changes.
    s.vertexShader='uniform vec4 dents[4];\n'+s.vertexShader
      .replace('#include <beginnormal_vertex>',`
        #include <beginnormal_vertex>
        vec3 crush=vec3(0.);
        for(int i=0;i<4;i++){
          vec4 mark=dents[i];
          if(mark.w>0.){
            vec3 delta=position-mark.xyz;
            vec3 axis=i<2?vec3(sign(mark.x),0.,0.):vec3(0.,0.,sign(mark.z));
            vec3 slope=delta*vec3(1.38,3.8,1.38);
            float weight=max(0.,1.-dot(delta,slope));
            float trim=i>=2?1.-.84*(1.-smoothstep(.115,.245,abs(position.y-.92))):1.;
            float depth=.18*mark.w*weight*trim;
            crush+=axis*depth*weight;
            objectNormal-=4.*depth*slope*dot(axis,objectNormal);
          }
        }`)
      .replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed-=crush;')
    illuminate(s,global)
  }
  return m
}
function gear(model,geometry,lens,glassGeometry,lensMaterial,shared,resources,undo){
  const {root,body,mesh,tires,id,baseBody,baseTire,springs,heroGear}=model
  const previousBody=mesh.geometry,previousTire=tires.geometry
  const previousSpring=springs?.geometry,previousSpringMaterial=springs?.material
  const pane=glassGeometry?body.children.find(p=>p.material?.transparent&&p.geometry.attributes.normal):null
  const previousGlass=pane?.geometry
  if(glassGeometry)resources.add(glassGeometry)
  const group=new T.Group();group.name='Ultra running gear';root.add(group)
  const make=(g,count)=>{
    const part=new T.InstancedMesh(g,shared.material,count)
    part.instanceMatrix.setUsage(T.DynamicDrawUsage)
    // Conservative local sphere contains every existing hub/contact travel
    // and rod endpoint. No per-frame bounds scan; off-screen gear is culled.
    part.boundingSphere=new T.Sphere(new T.Vector3(0,.8,0),3.2)
    part.receiveShadow=true;part.renderOrder=-2;group.add(part);resources.add(part)
    return part
  }
  const arms=make(shared.arms,24),hub=make(shared.hub,4)
  arms.name='Ultra control links';hub.name='Ultra steerable knuckles'
  const coil=make(shared.coil,4),housing=make(shared.housing,4)
  coil.name='Ultra coilovers';housing.name='Ultra rigid damper housings'
  const lensMesh=lens?new T.Mesh(lens,lensMaterial):null
  if(lensMesh){lensMesh.name='Ultra optical lenses';body.add(lensMesh);resources.add(lens);resources.add(lensMaterial);lensMesh.renderOrder=2}
  const a=new T.Vector3(),b=new T.Vector3(),axis=new T.Vector3(0,1,0),pitch=new T.Vector3(1,0,0),steerAxis=new T.Vector3(0,1,0)
  const v=new T.Vector3(),offset=new T.Vector3(),o=new T.Object3D()
  let detailed=true,wheelDetailed=true,reflected=false
  function select(on){
    mesh.geometry=on?geometry:(model.heroLiteGeometry??baseBody);tires.geometry=on&&wheelDetailed?shared.wheel[id===0?0:1]:baseTire
    group.visible=on&&!reflected
    if(lensMesh)lensMesh.visible=on
    if(pane)pane.geometry=on?glassGeometry:previousGlass
    if(springs)springs.visible=!on&&body.visible
    heroGear?.show(!on&&body.visible&&!reflected)
  }
  function rod(part,i,start,end,nominal=1,radial=1,rigid=false){
    v.subVectors(end,start)
    o.position.copy(start);o.scale.set(radial,rigid?1:v.length()/nominal,radial)
    o.quaternion.setFromUnitVectors(axis,v.normalize());o.updateMatrix();part.setMatrixAt(i,o.matrix)
  }
  root.userData.ultraGear={
    reflect(enabled){
      reflected=enabled;group.visible=detailed&&!enabled
      if(springs)springs.visible=!detailed&&!enabled&&body.visible
      heroGear?.show(!detailed&&!enabled&&body.visible)
    },
    update(c,bodyPitch,d,near,human=c.id===0){
      // A hysteresis band prevents chattering near the detail transition.
      detailed=near&&(human||d<(detailed?25:21))
      wheelDetailed=detailed&&(human||d<(wheelDetailed?15:12))
      select(detailed)
      if(!detailed)return
      for(let i=0;i<4;i++){
        const [side,z]=contacts[i],wheelY=.585+c.wheel[i],yaw=i<2?-c.steer*.421:0
        // Knuckle and contact attachment points rotate together, including
        // the trailing toe link. Neither depends on wheel spin.
        o.position.set(side*tireOffset,wheelY,z);o.scale.set(1,1,1);o.rotation.set(0,yaw+(side<0?Math.PI:0),0)
        o.updateMatrix();hub.setMatrixAt(i,o.matrix)
        for(let j=0;j<5;j++){
          const upper=j>=2&&j<4
          const az=j===4?-.24:(j%2?1:-1)*.34
          a.set(side*(upper?.53:.39),upper?.68:j===4?.61:.433,z+az).applyAxisAngle(pitch,bodyPitch)
          offset.set(-side*.215,upper?.099:j===4?.035:-.085,j===4?.12:0).applyAxisAngle(steerAxis,yaw)
          b.set(side*tireOffset+offset.x,wheelY+offset.y,z+offset.z)
          rod(arms,i*6+j,a,b)
        }
        // Halfshaft from the fixed differential to the inboard spindle.
        a.set(side*.22,.56,z).applyAxisAngle(pitch,bodyPitch)
        offset.set(-side*.215,0,0).applyAxisAngle(steerAxis,yaw)
        b.set(side*tireOffset+offset.x,wheelY,z+offset.z)
        rod(arms,i*6+5,a,b,1,1.22)
        // The spring seats on the outer lower wishbone, rather than a
        // floating point inside the moving tire. Upper towers are body-fixed.
        a.set(side*.39,.433,z).applyAxisAngle(pitch,bodyPitch)
        offset.set(-side*.215,-.085,0).applyAxisAngle(steerAxis,yaw)
        b.set(side*tireOffset+offset.x,wheelY+offset.y,z+offset.z)
        a.lerp(b,.89)
        b.set(side*.744,id===3?1.32:.917,z).applyAxisAngle(pitch,bodyPitch)
        rod(coil,i,a,b,.46)
        rod(housing,i,a,b,1,1,true)
      }
      arms.instanceMatrix.needsUpdate=hub.instanceMatrix.needsUpdate=true
      coil.instanceMatrix.needsUpdate=housing.instanceMatrix.needsUpdate=true
    }
  }
  select(true)
  undo.push(()=>{
    delete root.userData.ultraGear;group.removeFromParent();lensMesh?.removeFromParent()
    mesh.geometry=previousBody;tires.geometry=previousTire
    if(pane)pane.geometry=previousGlass
    if(springs){springs.geometry=previousSpring;springs.material=previousSpringMaterial;springs.visible=body.visible}
    heroGear?.show(body.visible)
  })
}

export function fittings(models,global,maps,hooks,replace,resources,undo){
  const glass=glazing(global)
  const shared={material:mechanicalMaterial(global),wheel:[ultraWheel(true),ultraWheel(false)],arms:linkGeometry(),hub:knuckleGeometry(),coil:coilGeometry(),housing:damperHousing()}
  for(const r of [shared.material,...shared.wheel,shared.arms,shared.hub,shared.coil,shared.housing])resources.add(r)
  for(const model of models){
    const {body,mesh,tires,id,color}=model
    replace(tires,wheels(global,maps,hooks.get(tires.material),tires.material.customProgramCacheKey()))
    const material=panels(global,maps,hooks.get(mesh.material),id===0)
    material.userData.data=mesh.material.userData.data
    replace(mesh,material)
    for(const part of body.children){
      if(part.material?.isMeshStandardMaterial&&part.material.transparent)replace(part,glass)
    }
    const built=precisionExterior(id,color,2)
    built.body=formedExterior(id,color,built.body)
    resources.add(built.body)
    gear(model,built.body,built.lenses,built.glass,built.lenses?opticalLens(global,material.userData.data):null,shared,resources,undo)
  }
  const detail=cockpit(global)
  resources.add(detail.material);resources.add(detail.geometry)
  models.find(model=>model.id===0).body.add(detail)
  undo.push(()=>detail.removeFromParent())
}
