import * as T from 'three'
import {V,decal,seesPond} from './mesh.js'
import {sin,cos,rng,clamp,abs,hypot,elevation,waterY,PI,smooth} from './course.js'
import waterShader from './water.frag?raw'
import finish from './finish.frag?raw'

const rand=rng(7)
export function surfaces(scene,world,renderer){
  const mirror=new T.PerspectiveCamera(),target=V(),buf=new T.WebGLRenderTarget(384,216)
  const matrix=new T.Matrix4(),wake=V(),lastEye=V()
  const plane=new T.Plane(),clip=new T.Vector4(),q=new T.Vector4()
  const hidden=[],simplified=[]
  let reflectedLevel=-1
  const geo=new T.CircleGeometry(1,64)
  const rx=44,rz=26
  geo.rotateX(-PI/2);geo.scale(rx,1,rz)
  const u={...world.global,mirror:{value:buf.texture},ref:{value:matrix},wake:{value:wake},live:{value:0}}
  const lake=new T.Mesh(geo,new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,
    vertexShader:`varying vec3 p;varying vec4 at;uniform mat4 ref;
      void main(){vec4 point=modelMatrix*vec4(position,1.);p=point.xyz;at=ref*point;gl_Position=projectionMatrix*viewMatrix*point;}`,
    fragmentShader:waterShader
  }))
  lake.position.set(381,waterY,-8);scene.add(lake)
  let frame=0
  return {reset(){buf.dispose();u.live.value=0;reflectedLevel=-1},dispose(){buf.dispose()},update(cam,car,level,menu){
    const dist=hypot(car.x-381,car.z+8)
    lake.visible=!menu&&dist<210&&seesPond(world.frustum,lake.position,rx,rz)
    wake.set(car.x,car.z,abs(car.v))
    if(!lake.visible||dist>(level?123:58)){
      u.live.value=0;return
    }
    // Keep the reflection in camera space between refreshes. Reusing the
    // old projection would leave the reflected car behind the moving one.
    cam.getWorldDirection(target)
    target.y*=-1
    mirror.position.copy(cam.position);mirror.position.y=2*waterY-cam.position.y
    mirror.lookAt(target.add(mirror.position))
    mirror.projectionMatrix.copy(cam.projectionMatrix)
    mirror.updateMatrixWorld()
    matrix.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
    if(reflectedLevel!==level){
      reflectedLevel=level
      const w=[192,320,384,512][level];buf.setSize(w,w*9/16)
    }else if(frame++%[4,4,2,1][level]&&u.live.value&&lastEye.distanceToSquared(cam.position)<81)return
    lastEye.copy(cam.position)
    u.live.value=1
    // Oblique near plane keeps submerged tread from reflecting above the bank.
    plane.setComponents(0,1,0,-waterY).applyMatrix4(mirror.matrixWorldInverse)
    clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant)
    const a=mirror.projectionMatrix.elements
    q.set((Math.sign(clip.x)+a[8])/a[0],(Math.sign(clip.y)+a[9])/a[5],-1,(1+a[10])/a[14])
    clip.multiplyScalar(2/clip.dot(q))
    a[2]=clip.x;a[6]=clip.y;a[10]=clip.z+1;a[14]=clip.w
    mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert()
    hidden.length=simplified.length=0
    for(const m of scene.children){
      if(!m.visible||m.isLight||m===world.sky||level&&(m===world.cliffs||m===world.props))continue
      if(m.userData.reflect&&m.position.distanceToSquared(lake.position)<5600){
        if(level<3&&m.userData.full&&m.userData.reflectDistant&&(!level||m.position.distanceToSquared(cam.position)>144))simplified.push(m)
        continue
      }
      hidden.push(m)
    }
    for(const m of world.clusters)if(m.visible&&(m.userData.fine||m.userData.type<4||m.userData.type>5))hidden.push(m)
    const sh=renderer.shadowMap.autoUpdate,needs=renderer.shadowMap.needsUpdate
    renderer.shadowMap.needsUpdate=false
    hidden.forEach(m=>m.visible=false)
    simplified.forEach(m=>m.userData.reflectDistant(true))
    renderer.shadowMap.autoUpdate=false
    try{
      renderer.setRenderTarget(buf)
      renderer.render(scene,mirror)
    }finally{
      renderer.setRenderTarget(null)
      renderer.shadowMap.autoUpdate=sh;renderer.shadowMap.needsUpdate=needs
      hidden.forEach(m=>m.visible=true)
      simplified.forEach(m=>m.userData.reflectDistant(false))
    }
  }}
}

export function atmosphere(scene,world){
  const cap=410
  const pool=Array.from({length:cap},()=>({life:0}))
  let next=0
  function spawn(kind,x,y,z,vx,vy,vz,r,life,alpha){
    const p=pool[next++%cap]
    p.x=x;p.y=y;p.z=z;p.vx=vx;p.vy=vy;p.vz=vz;p.r=r;p.life=life;p.max=life;p.alpha=alpha;p.kind=kind;p.seed=rand()
  }
  const geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1))
  const a=new T.InstancedBufferAttribute(new Float32Array(cap*4),4).setUsage(T.DynamicDrawUsage)
  const b=new T.InstancedBufferAttribute(new Float32Array(cap*4),4).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('iPos',a);geo.setAttribute('iState',b);geo.instanceCount=0
  const plumes=new T.Mesh(geo,new T.ShaderMaterial({uniforms:world.global,transparent:true,depthWrite:false,
    vertexShader:`
    attribute vec4 iPos,iState;
    varying vec2 fogUV;varying vec4 state;varying float sun;varying vec3 plume;
    uniform vec3 sunlight;
    void main(){
      fogUV=uv;state=iState;plume=iPos.xyz;
      vec4 v=viewMatrix*vec4(iPos.xyz,1.);
      v.xy+=position.xy*iPos.w*vec2(1.25,1.);
      sun=max(0.,dot(sunlight,normalize(iPos.xyz-cameraPosition)));
      if(state.y==0.||state.y==4.)state.x*=smoothstep(3.1,14.,-v.z);
      else state.x*=smoothstep(1.32,3.3,-v.z);
      gl_Position=projectionMatrix*v;
    }`,
    fragmentShader:`
    #include <basin_light>
    uniform sampler2D strata;uniform float time,quality;
    varying vec2 fogUV;varying vec4 state;varying float sun;varying vec3 plume;
    void main(){
      vec2 p=fogUV*2.-1.;
      vec2 tex=p*.31+state.z+vec2(0.,-time*.041-state.w*.14);
      vec3 n=texture2D(strata,tex).rgb;
      float den=clamp(1.0-dot(p,p)+.7*(n.r-.51),0.,1.);
      if(quality>1.5)den*=.63+.64*texture2D(strata,tex*1.63).g;
      vec3 c=mix(vec3(.47,.158,.037),vec3(1.53,.61,.189),.4+.22*p.y+.4*n.g+.25*sun);
      if(state.y==1.)c=vec3(.69,1.22,1.44);
      if(state.y==2.)c=vec3(.21,.081,.017);
      if(state.y==5.)c=vec3(.63,1.62,1.93);
      if(state.y==6.)c=vec3(.206,.074,.026);
      if(state.y==3.)c=vec3(.13,1.55,3.5);
      if(state.y==4.)c=vec3(1.72,.87,.325);
      if(state.y==7.){
        float angle=state.z*31.+state.w*14.;
        vec2 shard=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*p;
        if(abs(shard.y+.26*shard.x)>.32-.2*shard.x||abs(shard.x)>.87)discard;
        c=mix(vec3(.025,.013,.012),vec3(1.9,1.6,1.3),smoothstep(.28,.92,sin(angle)));
        den=1.;
      }
      gl_FragColor=vec4(desertAir(c*(skyFlux+sunFlux*vec3(.45,.76,1.38)),plume),state.x*den*den*(.61+.62*n.b));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  }))
  plumes.frustumCulled=false;plumes.renderOrder=5;scene.add(plumes)
  const stamp=decal('stamp')
  const marks=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:stamp,transparent:true,opacity:.38,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}),512)
  // Transverse profiles suggest the ridge of displaced soil and a recessed tread.
  const groove=new T.InstancedBufferAttribute(new Float32Array(512),1).setUsage(T.DynamicDrawUsage)
  marks.geometry.setAttribute('groove',groove)
  marks.material.onBeforeCompile=s=>{
    s.vertexShader='attribute float groove; varying float rut;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n rut=groove;')
    s.fragmentShader='varying float rut;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float edge=abs(vMapUv.x-.5);
      float shoulder=smoothstep(.342,.441,edge);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.612,.221,.067),shoulder*(1.-rut*.57));
      diffuseColor.a*=mix(.96,1.85,rut)*(1.-smoothstep(.452,.5,edge));
    `)
  }
  marks.instanceMatrix.setUsage(T.DynamicDrawUsage)
  marks.frustumCulled=false;marks.count=0;scene.add(marks)
  const pen=new T.Object3D(),last=Array.from({length:6},()=>V(0,-99,0))
  let markIndex=0,wind=0
  const buildup=new Float32Array(6)
  const lastImpact=[]
  function trails(c,dt,level){
    const id=c.id,v=abs(c.v),sx=cos(c.yaw),sz=sin(c.yaw)
    const x=c.x-1.6*sz,z=c.z+1.6*sx,p=last[id],dist=hypot(x-p.x,z-p.z)
    const hit=c.impact
    if(hit?.life>0&&lastImpact[id]!==hit){
      lastImpact[id]=hit
      for(let i=0;i<5+13*hit.power;i++){
        const across=(i%2?-1:1)*(3+rand()*hit.power*12)
        const forward=c.v*.85+rand()*7-3
        spawn(7,hit.x,hit.y,hit.z,sz*forward+sx*across,2.4+rand()*5,
          -sx*forward+sz*across,.085+.15*rand(),.44+.36*rand(),1)
      }
    }
    if(v>2&&c.air<.01){
      buildup[id]+=dt*(level+2)*(id===0?8:4.7)*clamp(v/18,.19,1)
      while(buildup[id]>=1){
        buildup[id]--
        for(const s of [-1,1]){
          const u=x+sx*s*1.13,w=z+sz*s*1.13,y=c.y+.22
          const t=rand()*.65+.64
          const drift=c.drift?1.32:1
          spawn(c.wet?1:0,u,y,w,sx*s*1.44+1.1,(c.wet?2.82:1.04)*t,sz*s*2.35,(id?.92:.57)*t*drift,c.wet?.65:1.37*t,(id?.31:.16)*drift*(c.wet?1.5:1))
          if(level>0&&c.wet){
            const wisp=rand(),mud=wisp<.28
            spawn(mud?6:5,u,y,w,sx*s*(2.5+wisp)+sz*-1,1.6+wisp*3.86,sz*s*3+sx*2,.056+.091*rand(),.39+wisp*.32,.83)
          }
          if(!id&&level>0){
            if(rand()<.51)spawn(c.wet?1:2,u,y,w,s*rand()*3,rand()*4,-sx*1.4,.046+rand()*.058,.47,.97)
            if(c.boost)spawn(3,x+s*.544*sx-1.04*sz,y+.197,z+s*.544*sz+1.04*sx,-sz*6,0,sx*6,.345,.128,1)
          }
        }
      }
      if(p.y!==-99&&dist>.56&&dist<4&&!c.wet){
        const angle=Math.atan2(x-p.x,p.z-z)
        const y=elevation(x,z)
        for(const s of [-1,1]){
          const X=(x+p.x)*.5+s*sx*1.084,Z=(z+p.z)*.5+s*sz*1.084
          pen.position.set(X,elevation(X,Z)+.047,Z)
          pen.rotation.set(-PI/2+Math.atan2(y-p.y,dist),-angle,0,'YXZ')
          pen.scale.set(c.drift||c.braking?.495:.407,dist+.071,1);pen.updateMatrix()
          const slot=markIndex++%512
          marks.setMatrixAt(slot,pen.matrix)
          groove.setX(slot,clamp(c.mud+(c.off?.21:0)+(c.braking||c.drift?.45:0)))
          groove.needsUpdate=true
        }
        marks.count=Math.min(512,markIndex);marks.instanceMatrix.needsUpdate=true
      }
    }
    if(p.y===-99||dist>.56)p.set(x,elevation(x,z),z)
  }
  return {reset(){
    for(const p of pool)p.life=0
    for(const p of last)p.y=-99
    lastImpact.length=0;buildup.fill(0)
    marks.count=markIndex=wind=0
  },update(cars,focus,t,dt,level,menu){
    if(!menu)for(const car of cars){
      if(!car.finish&&hypot(car.x-focus.x,car.z-focus.z)<68)trails(car,dt,level)
    }
    wind-=dt
    if(wind<=0){
      wind=.19
      const x=focus.x+rand()*65-37,z=focus.z+rand()*58-42
      spawn(4,x,elevation(x,z)+rand()*1.7,z,2.4,.16,.7,rand()*7+5,4,.051)
      if(abs(focus.v)<3)spawn(0,focus.x+.54,focus.y+.46,focus.z+2.55,1,.54,1.4,.43,.85,.138)
    }
    let count=0
    for(const p of pool){
      if(p.life<=0)continue
      p.life-=dt
      const t=1-p.life/p.max
      p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt
      if(p.kind===1||p.kind===2||p.kind>4)p.vy-=dt*9.5
      const size=p.kind===0?p.r*(1.+t*4.84):p.kind===1?p.r*(1+t):p.r
      a.setXYZW(count,p.x,p.y,p.z,size)
      b.setXYZW(count,clamp(1-t)*p.alpha*(p.kind===4?smooth(0,.35,t):1),p.kind,p.seed,t)
      count++
    }
    geo.instanceCount=count;a.needsUpdate=b.needsUpdate=true
  }}
}
export function film(renderer,world){
  const hdr=!!renderer.extensions.has('EXT_color_buffer_float')
  const buf=new T.WebGLRenderTarget(2,2,{type:hdr?T.HalfFloatType:T.UnsignedByteType})
  const gl=renderer.getContext()
  const supported=gl.getInternalformatParameter(gl.RENDERBUFFER,hdr?gl.RGBA16F:gl.RGBA8,gl.SAMPLES)
  const msaa=supported?.find(n=>n<=4)??0
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const u={...world.global,frame:{value:buf.texture},pixel:{value:new T.Vector2()},speed:{value:0},glow:{value:V()}}
  const mat=new T.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,
    vertexShader:'varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:finish})
  const m=new T.Mesh(new T.PlaneGeometry(2,2),mat);scene.add(m)
  return {reset(){buf.dispose()},dispose(){buf.dispose();m.geometry.dispose();mat.dispose()},render(s,c,p,quality){
    const w=renderer.domElement.width,h=renderer.domElement.height
    const samples=quality===3?msaa:0
    if(buf.samples!==samples){buf.dispose();buf.samples=samples}
    if(quality===0){if(buf.width>2)buf.setSize(2,2);renderer.render(s,c);return}
    buf.setSize(w,h)
    u.pixel.value.set(1/w,1/h);u.speed.value=clamp((abs(p.v)-28)/44)+(p.boost?.24:0)
    c.updateMatrixWorld()
    u.glow.value.copy(world.global.sunlight.value).multiplyScalar(330).add(c.position).project(c)
    renderer.setRenderTarget(buf);renderer.render(s,c)
    renderer.setRenderTarget(null);renderer.render(scene,camera)
  }}
}
