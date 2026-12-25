import * as T from 'three'
import {V,canvasMap} from './mesh.js'
import {sin,cos,rng,clamp,abs,hypot,elevation,waterY,PI,smooth} from './course.js'
import waterShader from './water.frag?raw'
import finish from './finish.frag?raw'

const rand=rng(7)
export function surfaces(scene,world,renderer){
  const mirror=new T.PerspectiveCamera(),target=V(),buf=new T.WebGLRenderTarget(384,216)
  const matrix=new T.Matrix4(),wake=new T.Vector3()
  const geo=new T.CircleGeometry(1,64)
  geo.rotateX(-PI/2);geo.scale(44,1,26)
  const u={...world.global,mirror:{value:buf.texture},ref:{value:matrix},wake:{value:wake},live:{value:0}}
  const lake=new T.Mesh(geo,new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,
    vertexShader:`varying vec3 p;varying vec4 at;uniform mat4 ref;
      void main(){vec4 point=modelMatrix*vec4(position,1.);p=point.xyz;at=ref*point;gl_Position=projectionMatrix*viewMatrix*point;}`,
    fragmentShader:waterShader
  }))
  lake.position.set(381,waterY,-8);scene.add(lake)
  let frame=0
  return {dispose(){buf.dispose()},update(cam,car,level,menu){
    const dist=hypot(car.x-381,car.z+8)
    lake.visible=!menu&&dist<210
    wake.set(car.x,car.z,abs(car.v))
    if(!lake.visible||!level||dist>123){
      u.live.value=0;return
    }
    if(frame++%[1,4,2,1][level]&&u.live.value)return
    u.live.value=1
    cam.getWorldDirection(target)
    target.y*=-1
    mirror.position.copy(cam.position);mirror.position.y=2*waterY-cam.position.y
    mirror.lookAt(target.add(mirror.position))
    mirror.projectionMatrix.copy(cam.projectionMatrix)
    mirror.updateMatrixWorld()
    matrix.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
    const candidates=scene.children.filter(m=>m.visible&&!m.isLight&&m!==world.cliffs&&m!==world.sky&&m!==world.props)
    const sh=renderer.shadowMap.autoUpdate,needs=renderer.shadowMap.needsUpdate
    renderer.shadowMap.needsUpdate=false
    candidates.forEach(m=>m.visible=false)
    renderer.shadowMap.autoUpdate=false
    renderer.setRenderTarget(buf);renderer.render(scene,mirror);renderer.setRenderTarget(null)
    renderer.shadowMap.autoUpdate=sh;renderer.shadowMap.needsUpdate=needs
    candidates.forEach(m=>m.visible=true)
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
    varying vec2 fogUV;varying vec4 state;varying float sun;
    uniform vec3 sunlight;
    void main(){
      fogUV=uv;state=iState;
      vec4 v=viewMatrix*vec4(iPos.xyz,1.);
      v.xy+=position.xy*iPos.w*vec2(1.25,1.);
      sun=max(0.,dot(sunlight,normalize(iPos.xyz-cameraPosition)));
      state.x*=smoothstep(1.32,3.3,-v.z);
      gl_Position=projectionMatrix*v;
    }`,
    fragmentShader:`
    uniform sampler2D strata;uniform float time,quality;
    varying vec2 fogUV;varying vec4 state;varying float sun;
    void main(){
      vec2 p=fogUV*2.-1.;
      vec2 tex=p*.31+state.z+vec2(0.,-time*.041-state.w*.14);
      vec3 n=texture2D(strata,tex).rgb;
      float den=clamp(1.0-dot(p,p)+.7*(n.r-.51),0.,1.);
      if(quality>1.5)den*=.63+.64*texture2D(strata,tex*1.63).g;
      vec3 c=mix(vec3(.47,.158,.037),vec3(1.53,.61,.189),.4+.22*p.y+.4*n.g+.25*sun);
      if(state.y==1.)c=vec3(.69,1.22,1.44);
      if(state.y==2.)c=vec3(.21,.081,.017);
      if(state.y==3.)c=vec3(.13,1.55,3.5);
      if(state.y==4.)c=vec3(1.72,.87,.325);
      gl_FragColor=vec4(c,state.x*den*den*(.61+.62*n.b));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  }))
  plumes.frustumCulled=false;plumes.renderOrder=5;scene.add(plumes)
  const stamp=canvasMap(64,128,c=>{
    c.fillStyle='#281209'
    c.globalAlpha=.41;c.fillRect(0,0,64,128);c.globalAlpha=.84
    for(let i=0;i<8;i++){
      c.fillRect(0,i*16,31,11);c.fillRect(34,i*16+6,30,10)
    }
  })
  const marks=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:stamp,transparent:true,opacity:.38,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}),512)
  marks.instanceMatrix.setUsage(T.DynamicDrawUsage)
  marks.frustumCulled=false;marks.count=0;scene.add(marks)
  const pen=new T.Object3D(),last=Array.from({length:6},()=>V(0,-99,0))
  let markIndex=0,wind=0
  const buildup=new Float32Array(6)
  function trails(c,dt,level){
    const id=c.id,v=abs(c.v),sx=cos(c.yaw),sz=sin(c.yaw)
    const x=c.x-1.6*sz,z=c.z+1.6*sx,p=last[id],dist=hypot(x-p.x,z-p.z)
    if(v>2&&c.air<.01){
      buildup[id]+=dt*(level+2)*(id===0?8:4.7)*clamp(v/18,.19,1)
      while(buildup[id]>=1){
        buildup[id]--
        for(const s of [-1,1]){
          const u=x+sx*s*1.13,w=z+sz*s*1.13,y=c.y+.22
          const t=rand()*.65+.64
          const drift=c.drift?1.32:1
          spawn(c.wet?1:0,u,y,w,sx*s*1.44+1.1,(c.wet?2.82:1.04)*t,sz*s*2.35,(id?.92:.57)*t*drift,c.wet?.65:1.37*t,(id?.39:.188)*drift*(c.wet?1.5:1))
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
          pen.position.set((x+p.x)*.5+s*sx*1.084,(y+p.y)*.5+.033,(z+p.z)*.5+s*sz*1.084)
          pen.rotation.set(-PI/2+Math.atan2(y-p.y,dist),-angle,0,'YXZ')
          pen.scale.set(c.drift||c.braking?.455:.326,dist+.071,1);pen.updateMatrix()
          marks.setMatrixAt(markIndex++%512,pen.matrix)
        }
        marks.count=Math.min(512,markIndex);marks.instanceMatrix.needsUpdate=true
      }
    }
    if(p.y===-99||dist>.56)p.set(x,elevation(x,z),z)
  }
  return {reset(){
    for(const p of pool)p.life=0
    for(const p of last)p.y=-99
    buildup.fill(0)
    marks.count=markIndex=wind=0
  },update(cars,focus,t,dt,level,menu){
    if(!menu)for(const car of cars){
      if(!car.finish&&hypot(car.x-focus.x,car.z-focus.z)<68)trails(car,dt,level)
    }
    wind-=dt
    if(wind<=0){
      wind=.19
      const x=focus.x+rand()*65-37,z=focus.z+rand()*58-42
      spawn(4,x,elevation(x,z)+rand()*1.7,z,2.4,.16,.7,rand()*7+5,4,.083)
      if(abs(focus.v)<3)spawn(0,focus.x+.54,focus.y+.46,focus.z+2.55,1,.54,1.4,.43,.85,.138)
    }
    let count=0
    for(const p of pool){
      if(p.life<=0)continue
      p.life-=dt
      const t=1-p.life/p.max
      p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt
      if(p.kind===1||p.kind===2)p.vy-=dt*9.5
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
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const u={...world.global,frame:{value:buf.texture},pixel:{value:new T.Vector2()},speed:{value:0},glow:{value:V()}}
  const mat=new T.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,
    vertexShader:'varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:finish})
  const m=new T.Mesh(new T.PlaneGeometry(2,2),mat);scene.add(m)
  return {dispose(){buf.dispose();m.geometry.dispose();mat.dispose()},render(s,c,p,quality){
    const w=renderer.domElement.width,h=renderer.domElement.height
    if(quality===0){renderer.render(s,c);return}
    buf.setSize(w,h)
    u.pixel.value.set(1/w,1/h);u.speed.value=clamp((abs(p.v)-28)/44)+(p.boost?.24:0)
    c.updateMatrixWorld()
    u.glow.value.copy(world.global.sunlight.value).multiplyScalar(330).add(c.position).project(c)
    renderer.setRenderTarget(buf);renderer.render(s,c)
    renderer.setRenderTarget(null);renderer.render(scene,camera)
  }}
}
