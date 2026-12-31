import * as T from 'three'
import {V,decal,seesPond} from './mesh.js'
import {sin,cos,rng,clamp,abs,hypot,elevation,waterY,PI,smooth} from './course.js'
import {spray,forWetWheels} from './spray.js'
import {tireOffset} from './race.js'
import {Waves} from './waves.js'
import waterShader from './water.frag?raw'
import finish from './finish.frag?raw'
import exhaustShader from './exhaust.frag?raw'
import {exhaust} from './exhaust.js'
import aa from './aa.glsl?raw'
T.ShaderChunk.basin_aa=aa


export function surfaces(scene,world,renderer){
  const mirror=new T.PerspectiveCamera(),target=V(),buf=new T.WebGLRenderTarget(384,216)
  const matrix=new T.Matrix4(),lastEye=V()
  const plane=new T.Plane(),clip=new T.Vector4(),q=new T.Vector4()
  const hidden=[],simplified=[]
  const lastRotation=new T.Quaternion()
  let reflectedLevel=-1,lastFov=0,lastAspect=0
  const geo=new T.CircleGeometry(1,64)
  const rx=44,rz=26.5
  geo.rotateX(-PI/2);geo.scale(rx,1,rz)
  const waves=new Waves()
  const field=new T.DataTexture(new Uint8Array(waves.pixels.buffer),waves.width,waves.height)
  field.magFilter=field.minFilter=T.LinearFilter
  const u={...world.global,mirror:{value:buf.texture},ref:{value:matrix},field:{value:field},live:{value:0}}
  const lake=new T.Mesh(geo,new T.ShaderMaterial({uniforms:u,transparent:true,premultipliedAlpha:true,depthWrite:false,
    vertexShader:`varying vec3 p;varying vec4 at;uniform mat4 ref;
      uniform sampler2D field;
      uniform float quality;
      void main(){
        vec4 point=modelMatrix*vec4(position,1.);
        if(quality>2.5){
          vec2 uv=position.xz/vec2(96.,60.)+.5;
          point.y+=(texture2D(field,uv).a*255.-128.)/800.;
        }
        p=point.xyz;at=ref*point;gl_Position=projectionMatrix*viewMatrix*point;
      }`,
    fragmentShader:waterShader
  }))
  lake.position.set(381,waterY,-8);scene.add(lake)
  const splashes=spray(scene,world.global)
  let frame=0,quality
  function disturb(index,x,z,depth,speed,along,s,a,across){
    waves.disturb(x,z,depth,speed,(along*s+across*a)/speed,(along*a-across*s)/speed,(index%4<2)===(along>0))
    splashes.emit(index,x,z,depth,speed,along,s,a,quality,across)
  }
  return {lake,invalidate(){u.live.value=0},clear(){splashes.reset();waves.clear()},tick(cars,level){
    quality=level
    splashes.tick(level)
    forWetWheels(cars,disturb)
    waves.tick()
  },reset(){buf.dispose();u.live.value=0;reflectedLevel=-1},dispose(){buf.dispose();field.dispose()},update(cam,car,level,menu){
    const dist=hypot(car.x-381,car.z+8)
    lake.visible=!menu&&dist<210&&seesPond(world.frustum,lake.position,rx,rz)
    splashes.draw(!menu&&dist<120)
    if(lake.visible&&waves.dirty){waves.pack();field.needsUpdate=true}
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
    // Overscan both axes so perturbed edge rays see the opposite bank
    // instead of crossing the transition to the fallback sky on turns.
    const projection=mirror.projectionMatrix.elements
    projection[0]*=.78;projection[5]*=.78
    projection[8]*=.78;projection[9]*=.78
    mirror.updateMatrixWorld()
    matrix.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
    if(reflectedLevel!==level){
      reflectedLevel=level
      const w=[192,320,384,768][level]
      buf.texture.type=level===3&&renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType
      buf.setSize(w,w*9/16)
    }else if(frame++%(dist>61?[6,6,4,3][level]:[4,4,2,1][level])&&u.live.value&&lastEye.distanceToSquared(cam.position)<36
      &&Math.abs(cam.quaternion.dot(lastRotation))>.9995&&abs(cam.fov-lastFov)<3&&cam.aspect===lastAspect)return
    lastEye.copy(cam.position);lastRotation.copy(cam.quaternion)
    lastFov=cam.fov;lastAspect=cam.aspect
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
      if(!m.visible||m.isLight||m===world.sky||level&&(m===world.cliffs||m===world.props||level===3&&m===world.ground))continue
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

export function atmosphere(scene,world,models){
  let rand=rng(7)
  const cap=410
  const pool=Array.from({length:cap},()=>({life:0}))
  let next=0
  function spawn(kind,x,y,z,vx,vy,vz,r,life,alpha){
    const p=pool[next++%cap]
    p.x=x;p.y=y;p.z=z;p.vx=vx;p.vy=vy;p.vz=vz;p.r=r;p.life=life;p.max=life;p.alpha=alpha;p.kind=kind;p.seed=rand();p.fresh=kind===3
  }
  const jets=exhaust(scene,world,models,spawn,exhaustShader)
  const geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1))
  const a=new T.InstancedBufferAttribute(new Float32Array(cap*4),4).setUsage(T.DynamicDrawUsage)
  const b=new T.InstancedBufferAttribute(new Float32Array(cap*4),4).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('iPos',a);geo.setAttribute('iState',b);geo.instanceCount=0
  const plumes=new T.Mesh(geo,new T.ShaderMaterial({uniforms:world.global,transparent:true,depthWrite:false,
    vertexShader:`
    #include <basin_light>
    attribute vec4 iPos,iState;
    varying vec2 fogUV;varying vec4 state;varying float sun;
    varying vec3 airOffset;varying float airGain,plumeLight;
    uniform float quality;
    void main(){
      fogUV=uv;state=iState;
      // The billboard's world-space plume centre is identical at all four
      // vertices. Aerial perspective is two affine mixes of lit radiance:
      // evaluate its offset and gain here, not for every overlapping pixel.
      airOffset=desertAir(vec3(0.),iPos.xyz);
      airGain=desertAir(vec3(1.),iPos.xyz).r-airOffset.r;
      plumeLight=quality>2.5?cliffLight(iPos.xyz):1.;
      vec4 v=viewMatrix*vec4(iPos.xyz,1.);
      v.xy+=position.xy*iPos.w*vec2(1.25,1.);
      sun=max(0.,dot(sunlight,normalize(iPos.xyz-cameraPosition)));
      if(state.y==0.||state.y==4.)state.x*=smoothstep(3.1,14.,-v.z);
      else if(state.y!=3.)state.x*=smoothstep(1.32,3.3,-v.z);
      gl_Position=projectionMatrix*v;
    }`,
    fragmentShader:`
    uniform vec3 skyFlux,sunFlux;
    uniform sampler2D strata;uniform float time,quality;
    varying vec2 fogUV;varying vec4 state;varying float sun;
    varying vec3 airOffset;varying float airGain,plumeLight;
    void main(){
      vec2 p=fogUV*2.-1.;
      if(state.x<.002||dot(p,p)>1.35)discard;
      vec2 tex=p*.31+state.z+vec2(0.,-time*.041-state.w*.14);
      vec3 n=texture2D(strata,tex).rgb;
      float den=clamp(1.0-dot(p,p)+.7*(n.r-.51),0.,1.);
      if(quality>1.5)den*=.63+.64*texture2D(strata,tex*1.63).g;
      vec3 c=mix(vec3(.47,.158,.037),vec3(1.53,.61,.189),.4+.22*p.y+.4*n.g+.25*sun);
      if(state.y==2.)c=vec3(.21,.081,.017);
      if(state.y==3.)c=vec3(.51,.55,.61);
      if(state.y==4.)c=vec3(1.72,.87,.325);
      vec3 lit=c*(skyFlux+sunFlux*vec3(.45,.76,1.38));
      if(quality>2.5){
        vec3 scattering=skyFlux+plumeLight*sunFlux*(.15+.52*pow(sun,6.));
        if(state.y==0.||state.y==4.)lit=vec3(1.19,.67,.29)*scattering*(.67+.56*n.g);
      }
      gl_FragColor=vec4(lit*airGain+airOffset,state.x*den*den*(.61+.62*n.b));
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
    s.fragmentShader='uniform float quality;varying float rut;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float edge=abs(vMapUv.x-.5);
      float shoulder=smoothstep(.342,.441,edge);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.612,.221,.067),shoulder*(1.-rut*.57));
      if(quality>2.5)diffuseColor.rgb*=vec3(.29,.32,.39);
      diffuseColor.a*=mix(.96,1.85,rut)*(1.-smoothstep(.452,.5,edge));
    `)
  }
  marks.instanceMatrix.setUsage(T.DynamicDrawUsage)
  marks.frustumCulled=false;marks.count=0;scene.add(marks)
  const pen=new T.Object3D(),last=Array.from({length:6},()=>V(0,-99,0))
  let markIndex=0,wind=0
  const buildup=new Float32Array(6),lastWet=new Uint8Array(6)
  const lastImpact=[]
  function trails(c,dt,level){
    const id=c.id,v=abs(c.v),sx=cos(c.yaw),sz=sin(c.yaw)
    const x=c.x-1.47*sz,z=c.z+1.47*sx,p=last[id],dist=hypot(x-p.x,z-p.z)
    const hit=c.impact
    if(hit?.life>0&&lastImpact[id]!==hit){
      lastImpact[id]=hit
      // The chassis stays intact. A stone contact can raise a tiny short
      // clay puff, but neither a metal impact nor an overlap emits shards.
      // Cactus pieces have their own bounded pool and are unaffected.
      if(hit.kind==='stone'){
        for(let i=0;i<2;i++){
          const across=i?-.55:.55,forward=c.v*.12
          spawn(0,hit.x,hit.y-.42,hit.z,sz*forward+sx*across,.36,
            -sx*forward+sz*across,.13+i*.04,.22,.21*hit.power)
        }
      }
    }
    // Bit 2 is rear left and bit 3 rear right. Both endpoints of a
    // footprint must be dry, including when the car straddles a bank.
    lastWet[id]|=c.wetMask
    if(v>2&&c.air<.01&&(c.wetMask&12)!==12){
      buildup[id]+=dt*(level===3?3.65:level+2)*(id===0?8:4.7)*clamp(v/18,.19,1)
      while(buildup[id]>=1){
        buildup[id]--
        for(const s of [-1,1]){
          if(c.wetMask&(s<0?4:8))continue
          const u=x+sx*s*tireOffset,w=z+sz*s*tireOffset,y=c.y+.22
          const t=rand()*.65+.64
          const drift=1+clamp(abs(c.sideSpeed)/7)*.46+(c.drift?.21:0)
          spawn(0,u,y,w,sx*(s*1.54*drift+c.sideSpeed*.27)+1.1,1.07*t,sz*(s*1.54*drift+c.sideSpeed*.27),(id?.92:.57)*t*drift,(level===3?2.25:1.53)*t,(id?.34:.17)*Math.sqrt(drift)*(level===3?.93:1))
          if(level&&t>1.02)spawn(1,u,y-.06,w,sx*s*1.8,.46*t,sz*s*1.8,.63*t,.36,.33)
          if(!id&&level>0&&rand()<.51)spawn(2,u,y,w,s*rand()*3,rand()*4,-sx*1.4,.046+rand()*.058,.47,.97)
        }
      }
      if(p.y!==-99&&dist>.56&&dist<4){
        const angle=Math.atan2(x-p.x,p.z-z)
        const y=elevation(x,z)
        for(const s of [-1,1]){
          if(lastWet[id]&(s<0?4:8))continue
          const X=(x+p.x)*.5+s*sx*tireOffset,Z=(z+p.z)*.5+s*sz*tireOffset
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
    if(p.y===-99||dist>.56){
      p.set(x,elevation(x,z),z)
      lastWet[id]=c.wetMask
    }
  }
  return {plumes,jets,snap({plant:p,power,dx,dz}){
    for(let i=0;i<3;i++)spawn(0,p.x,p.y+.2,p.z,dx*(i+power*4),.6+power,dz*(i+power*4),.58+.21*i,.46+power*.22,.19+power*.21)
  },reset(){
    jets.reset();rand=rng(7);next=0
    for(const p of pool)p.life=0
    for(const p of last)p.y=-99
    lastImpact.length=0;buildup.fill(0);lastWet.fill(0)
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
      if(abs(focus.v)<3&&!focus.wetMask)spawn(0,focus.x+.54,focus.y+.46,focus.z+2.55,1,.54,1.4,.43,.85,.138)
    }
    let count=0
    for(const p of pool){
      if(p.life<=0)continue
      // Smoke is already at the current frame’s outlet, not the last one.
      const step=p.fresh?0:dt
      p.fresh=false
      p.life-=step
      const t=1-p.life/p.max
      p.x+=p.vx*step;p.y+=p.vy*step;p.z+=p.vz*step
      if(p.kind===2)p.vy-=dt*9.5
      if(level===3&&(p.kind===0||p.kind===4)){
        // Entrain in a crosswind as the plume loses lift, then settle.
        const k=1-Math.exp(-dt*1.6)
        p.vx+=(1.04-p.vx)*k;p.vz+=(.32-p.vz)*k
        p.vy+=(-.31-p.vy)*k*.64
        p.y=Math.max(elevation(p.x,p.z)+.074,p.y)
      }
      const size=p.kind===0?p.r*(1.+t*4.84):p.kind===1?p.r*(1+1.9*t):p.kind===3?p.r*(1+3*t):p.r
      a.setXYZW(count,p.x,p.y,p.z,size)
      b.setXYZW(count,clamp(1-t)*p.alpha*(p.kind===4?smooth(0,.35,t):1),p.kind,p.seed,t)
      count++
    }
    geo.instanceCount=count
    plumes.visible=count>0
    if(count)for(const attr of [a,b]){
      attr.clearUpdateRanges();attr.addUpdateRange(0,count*4);attr.needsUpdate=true
    }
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
  return {buf,u,msaa,reset(){buf.dispose()},dispose(){buf.dispose();m.geometry.dispose();mat.dispose()},render(s,c,p,quality,lens,skipPost){
    const w=renderer.domElement.width,h=renderer.domElement.height
    if(quality===0){if(buf.width>2)buf.setSize(2,2);renderer.render(s,c);return}
    buf.setSize(w,h)
    u.pixel.value.set(1/w,1/h);u.speed.value=clamp((abs(p.v)-28)/44)+(p.boost?.24:0)
    c.updateMatrixWorld()
    u.glow.value.copy(world.global.sunlight.value).multiplyScalar(330).add(c.position).project(c)
    renderer.setRenderTarget(buf);renderer.render(s,c)
    if(skipPost){renderer.setRenderTarget(null);return}
    if(lens){
      lens.update(c,p,w,h)
      m.material=lens.scatter
      renderer.setRenderTarget(lens.target);renderer.render(scene,camera)
    }
    m.material=lens?.finish??mat
    renderer.setRenderTarget(null);renderer.render(scene,camera)
  }}
}
