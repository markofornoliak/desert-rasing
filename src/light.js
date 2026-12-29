import * as T from 'three'
import lightCode from './light.glsl?raw'
import jetLight from './jet-light.glsl?raw'
T.ShaderChunk.jet_light=jetLight
T.ShaderChunk.basin_light=lightCode

export function lightRig(scene,global){
  // Periodic world-space density, independent of the tire emission budget.
  const data=new Uint8Array(64*64)
  for(let i=0;i<data.length;i++){
    const u=(i%64)*Math.PI/32,v=(i>>6)*Math.PI/32
    data[i]=128+48*Math.cos(u+2*v)+42*Math.sin(3*u-v)+26*Math.cos(4*u+5*v)
  }
  const density=new T.DataTexture(data,64,64,T.RedFormat)
  density.wrapS=density.wrapT=T.RepeatWrapping
  density.magFilter=density.minFilter=T.LinearFilter;density.needsUpdate=true
  global.density={value:density}
  global.haze={value:1}
  global.jetLights={value:Array.from({length:16},()=>new T.Vector4())}
  global.jetCount={value:0}
  const sun=new T.DirectionalLight(0xffd2a3,3.8)
  const fill=new T.HemisphereLight(0xfff3e5,0xf6a372,1.56)
  scene.add(sun,sun.target,fill)
  const flux=(c,power)=>({value:c.clone().multiplyScalar(power/Math.PI)})
  Object.assign(global,{sunFlux:flux(sun.color,sun.intensity),skyFlux:flux(fill.color,fill.intensity),soilFlux:flux(fill.groundColor,fill.intensity)})
  return sun
}

// Layer the same aerial perspective on top of each built-in shading model.
// mvPosition already includes the instance and any parent transforms.
export function shareAir(scene,uniforms){
  const seen=new Map()
  scene.traverse(object=>{
    const mat=object.material
    if(!mat||mat.isShaderMaterial||seen.has(mat))return
    seen.set(mat,mat.onBeforeCompile)
    const previous=mat.onBeforeCompile,key=mat.customProgramCacheKey()
    const transmit=mat.userData.translucent??0
    mat.customProgramCacheKey=()=>key+'-basin'+transmit
    mat.onBeforeCompile=function(s,renderer){
      previous.call(this,s,renderer)
      Object.assign(s.uniforms,uniforms)
      s.vertexShader='varying vec3 basinPoint;\n'+s.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        basinPoint=cameraPosition+(vec4(mvPosition.xyz,0.)*viewMatrix).xyz;`)
      s.fragmentShader='varying vec3 basinPoint;\n#include <basin_light>\n'+s.fragmentShader.replace('#include <tonemapping_fragment>',`
        ${transmit?`float back=max(0.,dot(normalize(basinPoint-cameraPosition),sunlight));
        gl_FragColor.rgb+=sunFlux*diffuseColor.rgb*pow(back,3.)*${transmit.toFixed(3)};`:''}
        gl_FragColor.rgb=desertAir(gl_FragColor.rgb*mix(1.,cliffLight(basinPoint),.52),basinPoint);
        #include <tonemapping_fragment>`)
    }
  })
  return seen
}

// A second, slowly updated light frustum covers the entire circuit. The
// original high-density map is reserved for moving, nearby shadow casters.
export function canyonShadows(renderer,global,cliffs){
  const sunCam=new T.OrthographicCamera(-620,620,414,-414,15,1700)
  const center=new T.Vector3(208,33,-16),last=new T.Vector3()
  const transform=new T.Matrix4(),depth=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false})
  let map
  const uniforms={rockDepth:{value:null},rockProj:{value:transform},rockPixel:{value:0}}
  Object.assign(global,uniforms)
  function clear(){
    map?.dispose();map=null;uniforms.rockDepth.value=null;uniforms.rockPixel.value=0;last.set(0,0,0)
  }
  return {dispose(){clear();depth.dispose()},reset:clear,update(level,menu){
    if(!level){if(map)clear();return}
    if(menu){uniforms.rockPixel.value=0;return}
    const size=[0,1024,1536,2048][level]
    if(map?.width!==size){
      clear()
      map=new T.WebGLRenderTarget(size,size,{depthTexture:new T.DepthTexture(size,size),format:T.RGBAFormat})
      uniforms.rockDepth.value=map.depthTexture
    }
    uniforms.rockPixel.value=1/size
    const dir=global.sunlight.value
    if(dir.distanceToSquared(last)<.000022)return
    sunCam.position.copy(center).addScaledVector(dir,880)
    sunCam.lookAt(center);sunCam.updateMatrixWorld()
    transform.multiplyMatrices(sunCam.projectionMatrix,sunCam.matrixWorldInverse)
    const previous=renderer.getRenderTarget(),sh=renderer.shadowMap,enabled=sh.enabled
    const saved=cliffs.children.map(o=>o.material)
    try{
      sh.enabled=false
      for(const m of cliffs.children)m.material=depth
      renderer.setRenderTarget(map)
      renderer.render(cliffs,sunCam)
      last.copy(dir)
    }finally{
      renderer.setRenderTarget(previous)
      cliffs.children.forEach((m,i)=>m.material=saved[i])
      sh.enabled=enabled
    }
  }}
}
