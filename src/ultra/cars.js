import * as T from 'three'
import {Batch} from '../mesh.js'
import {illuminate} from './light.js'

// Paint, bare metal and seals share a draw. Dust accumulates preferentially
// below the belt line. Mud rides up behind the wheel and masks the varnish.
const coating=`
  vec3 fines=texture2D(mudColor,uv0*.77).rgb;
  float grain=texture2D(mudSurface,uv0*1.35).b;
  float apron=1.-smoothstep(.46,1.31,localP.y);
  float dust=clamp((.044+wear)*(.18+.82*apron)*(.31+grain+fleck.g),0.,.86);
  float kick=exp(-abs(abs(localP.z-.23)-1.47)*2.);
  float splatter=mud*smoothstep(.50,.67,.57*grain+.43*scar+.22*kick)
    *(1.-smoothstep(.49,1.12+.31*kick,localP.y));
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
  float roughnessFactor=mix(vFinish.y,.83,dust+chip*.12);
  roughnessFactor=mix(roughnessFactor,.38,splatter);
  roughnessFactor=mix(roughnessFactor,.9,gap);
  diffuseColor.rgb*=1.+.17*paintZone*(1.-splatter);
  float lacquer=paintZone*(1.-dust)*(1.-splatter)*(1.-gap)*(1.-chip);
`
const lamps=`
  if(vFinish.z>0.){
    float power=vFinish.z;
    if(localP.z>2.&&diffuseColor.g<.13){
      float radius=length(vec2(abs(localP.x)-.797,localP.y-.931));
      float rib=cos(radius*491.)*(1.-smoothstep(.003,.014,fwidth(radius)));
      float reflector=exp(-radius*9.)+.52*exp(-abs(radius-.121)*120.);
      power*=(.34+reflector+.14*rib)*(1.+brake*4.2);
      diffuseColor.rgb*=vec3(.71,.71,.67);
    }
    totalEmissiveRadiance+=power*diffuseColor.rgb;
  }
`

// A separate material for each car keeps its live damage and dirt uniforms.
function panels(global,maps,base){
  const m=new T.MeshPhysicalMaterial({vertexColors:true,clearcoat:1,clearcoatRoughness:.103})
  m.onBeforeCompile=(s,r)=>{
    base(s,r,{coating,lamps})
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

function wheels(global,maps,{wear,mud},base){
  const m=new T.MeshStandardMaterial({vertexColors:true})
  m.customProgramCacheKey=()=>'tire-'+base.toString()
  m.onBeforeCompile=(s,r)=>{
    base(s,r)
    illuminate(s,global)
    Object.assign(s.uniforms,{wear,mud,mudColor:maps.mudColor,mudSurface:maps.mudSurface})
    s.vertexShader='attribute vec3 finish;varying vec3 tireP,tireFinish;\n'+s.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\n tireP=position;tireFinish=finish;')
    s.fragmentShader='varying vec3 tireP,tireFinish; uniform float wear,mud;uniform sampler2D mudColor,mudSurface;\n'+s.fragmentShader
      .replace('#include <roughnessmap_fragment>',`
        vec2 uv=1.6*tireP.yz+vec2(.8,.3)*tireP.x;
        float grit=texture2D(mudSurface,uv).b;
        float rubber=1.-step(.1,tireFinish.x);
        float dirt=rubber*(.03+.54*wear)*grit;
        float wet=mud*smoothstep(.36,.8,grit)*(.21+.79*rubber);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.25,.136,.075),dirt);
        diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(mudColor,uv).rgb*.66,wet);
        float roughnessFactor=mix(tireFinish.y,.32,wet);`)
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=tireFinish.x*(1.-wet);')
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
    b.tube(seal,[s*.812,1.599,-.515],[s*.828,1.581,.499],.019)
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

export function fittings(models,global,maps,hooks,replace,resources,undo){
  const glass=glazing(global)
  for(const {body,mesh,tires} of models){
    replace(tires,wheels(global,maps,mesh.material.userData.data,hooks.get(tires.material)))
    replace(mesh,panels(global,maps,hooks.get(mesh.material)))
    for(const part of body.children){
      if(part.material?.isMeshStandardMaterial&&part.material.transparent)replace(part,glass)
    }
  }
  const detail=cockpit(global)
  resources.add(detail.material);resources.add(detail.geometry)
  models[0].body.add(detail)
  undo.push(()=>detail.removeFromParent())
}
