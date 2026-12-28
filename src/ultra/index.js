import * as T from 'three'
import {lens} from './lens.js'
import {erode,boulder} from './geology.js'
import waterFragment from './water.frag?raw'
import {fittings} from './cars.js'
import {plant,leaves,foreground,talus} from './plants.js'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import {illuminate,orient,terrain,sky} from './light.js'

async function scans(){
  const loader=new T.TextureLoader(),maps={}
  const jobs=['earth','sand','mud','rock','face'].flatMap(name=>['Color','Normal','Surface'].map(async channel=>{
    const tex=await loader.loadAsync('./ultra/'+name+'-'+channel.toLowerCase()+'.jpg')
    tex.wrapS=tex.wrapT=T.RepeatWrapping
    tex.anisotropy=2
    if(channel==='Color')tex.colorSpace=T.SRGBColorSpace
    maps[name+channel]={value:tex}
  }))
  const [hdr]=await Promise.all([new HDRLoader().loadAsync('./ultra/sunset.hdr'),...jobs])
  hdr.mapping=T.EquirectangularReflectionMapping
  hdr.wrapS=T.RepeatWrapping
  // PureSky mirrors the sky below the horizon. Replace that with ground
  // bounce and clip the solar core before Three convolves it for IBL.
  const {data,width,height}=hdr.image
  const toHalf=T.DataUtils.toHalfFloat,ceiling=toHalf(32)
  const soil=[.18,.086,.051].map(x=>toHalf(x))
  for(let i=0;i<data.length;i+=4){
    if(i>width*height*2){
      data[i]=soil[0];data[i+1]=soil[1];data[i+2]=soil[2]
    }else if(data[i]>ceiling){
      data[i]=ceiling;data[i+1]=toHalf(16);data[i+2]=toHalf(4)
    }
  }
  return {hdr,maps,dispose(){
    hdr.dispose()
    for(const {value} of Object.values(maps))value.dispose()
  }}
}

// Load off the active scene. A selection made during a download can
// discard this result without mutating any of the other presets.
export async function loadUltra(){
  const assets=await scans()
  return {dispose:assets.dispose,install(scene,world,models,hooks,water,grade){
    const {light}=world,{hdr,maps}=assets
    const contact=models.map(()=>new T.Vector4())
    const global={...world.global,contact:{value:contact}}
    const undo=[],resources=new Set()
    function set(object,key,value){
      const old=object[key]
      undo.push(()=>{object[key]=old})
      object[key]=value
    }
    function replace(mesh,material){
      resources.add(material)
      set(mesh,'material',material)
    }
    const rotation=new T.Matrix3()
    const ground=terrain(global,maps,'ground'),cliff=terrain(global,maps,'cliff')
    for(const tile of world.ground.children)replace(tile,ground)
    function geometry(mesh,geo){
      set(mesh,'geometry',geo)
      resources.add(geo)
    }
    for(const rock of [...world.cliffs.children,world.vista.children[0]]){
      replace(rock,cliff)
      geometry(rock,erode(rock.geometry))
    }
    const stone=terrain(global,maps,'rubble'),foliage=leaves(global)
    for(const mesh of world.clusters){
      const {type,fine,far}=mesh.userData
      if(fine)continue
      replace(mesh,type<4?stone:foliage)
      set(mesh,'receiveShadow',true)
      if(type<4)geometry(mesh,boulder(type,far))
      else if(!far)geometry(mesh,plant(type))
    }
    talus(world,stone,foliage,resources,undo)
    set(world.vista.children[1],'visible',false)
    const group=new T.Group()
    foreground(group,stone,foliage,resources)
    world.vista.add(group)
    undo.push(()=>world.vista.remove(group))
    replace(world.sky,sky(world.sky.material,hdr,global,rotation))
    geometry(water.lake,new T.PlaneGeometry(88,53,264,159).rotateX(-Math.PI/2))
    const lake=water.lake.material
    replace(water.lake,new T.ShaderMaterial({
      uniforms:{...lake.uniforms,panorama:{value:hdr},rotation:{value:rotation}},
      vertexShader:lake.vertexShader,fragmentShader:waterFragment,
      transparent:true,premultipliedAlpha:true,depthWrite:false
    }))
    set(scene,'environment',hdr)
    set(scene,'environmentIntensity',.51)
    set(scene,'environmentRotation',new T.Euler())
    set(scene.children.find(m=>m.isHemisphereLight),'visible',false)
    set(light,'color',new T.Color(0xffbf89))
    set(light,'intensity',6.9)
    set(global.sunFlux,'value',light.color.clone().multiplyScalar(light.intensity/Math.PI))
    set(global.skyFlux,'value',new T.Color(.36,.42,.55))
    set(global.soilFlux,'value',new T.Color(.1,.05,.024))
    fittings(models,global,maps,hooks,replace,resources,undo)
    // Lambert props receive no IBL in Three. Give the palms and signs
    // the same diffuse sky illumination as the rest of the scenery.
    const diffuse=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide})
    diffuse.onBeforeCompile=s=>illuminate(s,global)
    world.props.traverse(o=>{
      if(o.material?.isMeshLambertMaterial&&o.material.vertexColors)replace(o,diffuse)
    })
    for(const [mat,original] of hooks){
      const key=mat.customProgramCacheKey()
      set(mat,'customProgramCacheKey',()=>key+'-hdr')
      set(mat,'onBeforeCompile',function(s,renderer){
        original.call(this,s,renderer)
        illuminate(s,global)
      })
      mat.needsUpdate=true
    }
    const camera=lens(grade)
    resources.add(camera)
    return {
      lens:camera,
      update(){
        orient(scene,global.sunlight.value,rotation)
        // Mask only the ambient lobes under each chassis, never the sun.
        models.forEach(({root,shade},i)=>{
          shade.visible=false
          const {x,y,z}=root.position
          contact[i].set(x,z,root.rotation.y,root.visible?y:1e4)
        })
      },
      dispose(){
        while(undo.length)undo.pop()()
        for(const [mat] of hooks)mat.needsUpdate=true
        for(const r of resources)r.dispose()
        assets.dispose()
      }
    }
  }}
}
