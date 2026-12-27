import * as T from 'three'
import shadow from './shadow.glsl?raw'
import air from './air.glsl?raw'
import surface from './surface.glsl?raw'

// Substitute only the directional filter. Keep Three's BRDF, IBL and
// shadow packing, and apply the canyon visibility to the sun alone.
const chunk=T.ShaderChunk.shadowmap_pars_fragment
const shadows=chunk.slice(0,chunk.indexOf('float getShadow('))+shadow+chunk.slice(chunk.indexOf('vec2 cubeToUV('))
const lights=T.ShaderChunk.lights_fragment_begin.replace(
  'getDirectionalLightInfo( directionalLight, directLight );',
  '$&\n directLight.color*=canyon(basinPoint);')

export function illuminate(s,global){
  Object.assign(s.uniforms,global)
  s.vertexShader='varying vec3 basinPoint;\n'+s.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    basinPoint=cameraPosition+(vec4(mvPosition.xyz,0.)*viewMatrix).xyz;`)
  s.fragmentShader='varying vec3 basinPoint;\n'+air+s.fragmentShader
    .replace('#include <shadowmap_pars_fragment>',shadows)
    .replace('#include <lights_fragment_begin>',lights)
    .replace('#include <tonemapping_fragment>',`
      gl_FragColor.rgb=aerial(gl_FragColor.rgb,basinPoint);
      #include <tonemapping_fragment>`)
}

export function terrain(global,maps,kind){
  const m=new T.MeshStandardMaterial()
  if(kind!=='ground')m.defines.SANDSTONE=1
  if(kind==='rubble')m.defines.RUBBLE=1
  m.customProgramCacheKey=()=>kind
  m.onBeforeCompile=s=>{
    illuminate(s,global)
    Object.assign(s.uniforms,maps)
    s.vertexShader=`
      attribute vec2 detail;
      attribute float occlusion;
      varying vec3 terrain;
    `+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      #if defined(RUBBLE)
        terrain=vec3(1.);
      #elif defined(SANDSTONE)
        terrain=vec3(detail,detail.x);
      #else
        terrain=vec3(detail,occlusion);
      #endif`)
    if(kind==='ground')s.fragmentShader='#include <jet_light>\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight+=jetLight(basinPoint,inverseTransformDirection(normal,viewMatrix));
      #include <opaque_fragment>`)
    s.fragmentShader=surface+s.fragmentShader
      .replace('#include <roughnessmap_fragment>','float roughnessFactor;')
      .replace('#include <normal_fragment_maps>',`
        vec3 n=inverseTransformDirection(normal,viewMatrix);
        Sample scan=surface(basinPoint,n);
        diffuseColor.rgb=scan.color;
        normal=normalize(normal+mat3(viewMatrix)*scan.slope);
        roughnessFactor=clamp(scan.props.y,.12,1.);`)
      .replace('#include <aomap_fragment>',`
        float occ=clamp(scan.props.x,0.,1.);
        reflectedLight.indirectDiffuse*=occ;
        reflectedLight.indirectSpecular*=occ;`)
  }
  return m
}

// Qwantani's solar centre is at (1228,477) in the top-down 2K panorama.
// Align the panorama and the PMREM used for both IBL lobes to the same sun.
export function orient(scene,dir,rotation){
  const a=(1228.5/2048-.5)*Math.PI*2,h=(.5-477.5/1024)*Math.PI
  const yaw=Math.atan2(dir.z,dir.x)-a
  const axis=new T.Vector3(-Math.sin(a),0,Math.cos(a))
  const pitch=new T.Matrix4().makeRotationAxis(axis,h-Math.asin(dir.y))
  pitch.multiply(new T.Matrix4().makeRotationY(yaw))
  rotation.setFromMatrix4(pitch)
  // WebGLMaterials negates the Euler components for PMREM lookup.
  const e=scene.environmentRotation.setFromRotationMatrix(pitch)
  e.set(-e.x,-e.y,-e.z)
}

export function sky(base,hdr,global,rotation){
  return new T.ShaderMaterial({
    vertexShader:base.vertexShader,side:T.BackSide,depthWrite:false,
    uniforms:{sunlight:global.sunlight,panorama:{value:hdr},rotation:{value:rotation}},
    fragmentShader:`
      #include <common>
      varying vec3 ray;
      uniform sampler2D panorama;
      uniform vec3 sunlight;
      uniform mat3 rotation;
      void main(){
        vec3 dir=normalize(ray);
        // Pitching the panorama to put the sun above the canyon can
        // expose the lower IBL hemisphere through gaps between ridges.
        vec2 uv=equirectUv(rotation*dir);
        uv.y=max(uv.y,.501);
        vec3 color=texture2D(panorama,uv).rgb*vec3(.44,.364,.30);
        // The clipped core is replaced by the visible disk of the direct light.
        float r=length(dir-sunlight);
        color+=vec3(58.,28.,9.)*(1.-smoothstep(.0037,.0056,r));
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
}
