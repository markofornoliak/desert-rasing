import * as T from 'three'
import {gravity,waterY,waterDepth,sin,cos,min,clamp,rng} from './course.js'
import {contacts,tireOffset,dt} from './race.js'

// Visit each immersed patch once per physics tick, including off-screen AI.
// Transform the tire centres at the same track width as the rendered wheels.
export function forWetWheels(cars,visit){
  for(const car of cars){
    if(car.finish||!car.wetMask)continue
    const a=cos(car.yaw),s=sin(car.yaw)
    for(let i=0;i<4;i++){
      if(!(car.wetMask&(1<<i)))continue
      const [side,z]=contacts[i],x=side*tireOffset
      const u=car.x+x*a-z*s,w=car.z+x*s+z*a
      const along=car.v-x*car.omega,across=car.sideSpeed-z*car.omega
      const speed=Math.hypot(along,across)
      if(speed>.05)visit(car.id*4+i,u,w,car.immersion[i],speed,along,s,a,across)
    }
  }
}

// Semi-implicit drag. Small droplets entrain in the air faster than sheets.
export function fly(p){
  const k=1/(1+p.drag*dt)
  p.vx*=k;p.vz*=k;p.vy=(p.vy-gravity*dt)*k
  p.x+=dt*p.vx;p.y+=dt*p.vy;p.z+=dt*p.vz
  p.age+=dt
}

const capacity=[1024,2688,4096,6144],density=[138,304,432,610]
export function spray(scene,uniforms){
  // Separate from the dust and exhaust pool. Pack live instances into one draw.
  const pool=[],carry=new Float32Array(24)
  const geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1))
  function attribute(name){
    const value=new T.InstancedBufferAttribute(new Float32Array(capacity[3]*4),4)
    geo.setAttribute(name,value.setUsage(T.DynamicDrawUsage))
    return value
  }
  const pos=attribute('drop'),motion=attribute('motion'),detail=attribute('detail')
  const mesh=new T.Mesh(geo,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec4 drop,motion,detail;
      varying vec2 st;
      varying float glint;
      uniform vec3 sunlight;
      varying vec4 style;
      void main(){
        st=uv*2.-1.;
        glint=pow(max(0.,dot(normalize(drop.xyz-cameraPosition),sunlight)),5.);
        vec4 v=viewMatrix*vec4(drop.xyz,1.);
        vec2 speed=(viewMatrix*vec4(motion.xyz,0.)).xy;
        float len=length(speed);
        vec2 axis=len>.01?speed/len:vec2(0.,1.);
        float width=drop.w*mix(mix(.53,.72,smoothstep(4.,8.,-v.z)),1.,detail.y);
        vec2 size=vec2(width,drop.w+min(drop.w*1.18,len*.014));
        v.xy+=mat2(axis.y,-axis.x,axis.x,axis.y)*(position.xy*size);
        style=vec4(detail.xyz,motion.w*smoothstep(2.,6.,-v.z));
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`
      uniform vec3 skyFlux,sunFlux;
      uniform sampler2D strata;
      varying vec2 st;
      varying float glint;
      uniform vec3 sunlight;
      varying vec4 style;
      void main(){
        // Air resistance pulls out the trailing end of a small drop.
        vec2 point=st;
        point.x*=1.-.34*st.y*(1.-style.y);
        float r=dot(point,point);
        vec3 n=texture2D(strata,st*.28+style.x).rgb;
        float flecks=n.g+.5*(n.r-.5);
        float edge=1.-r+(flecks-.5)*style.y*1.4;
        float mask=smoothstep(.02,.42,edge)*mix(1.,smoothstep(.36,.69,flecks),style.y);
        vec3 clay=vec3(.065,.032,.016);
        vec3 foam=vec3(1.,.88,.75);
        vec3 col=mix(clay,foam,smoothstep(.2,.82,style.z*.58+flecks*.48+st.y*.24));
        col*=skyFlux+sunFlux*(.32+.41*style.z);
        // The torn lip picks up blue skylight against a darker body.
        col+=skyFlux*vec3(.68,1.12,1.65)*(1.-smoothstep(.12,.39,edge));
        col+=sunFlux*pow(max(0.,1.-length(st-vec2(-.28,.32))),6.)*(1.-style.y)*2.1;
        col+=sunFlux*.68*glint*(1.-style.y);
        gl_FragColor=vec4(col,style.w*mask);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }))
  mesh.visible=false;mesh.frustumCulled=false;mesh.renderOrder=6;scene.add(mesh)
  let rand,count,next
  function reset(){
    rand=rng(1827);count=next=0;mesh.visible=false
    for(let i=0;i<carry.length;i++)carry[i]=rand()
  }
  reset()
  function emit(index,x,z,depth,speed,along,s,a,level,across=0){
    // Expected displaced volume is proportional to v². Each preset samples
    // this with a different number of parcels per unit volume.
    const fill=clamp(depth/.085)
    carry[index]+=dt*density[level]*(speed/25)**2*fill
    const side=index%2?1:-1,sign=Math.sign(along),front=(index%4<2)===(sign>0)
    const power=min(speed,38)*Math.sqrt(fill)
    while(carry[index]>=1){
      carry[index]--
      const slot=count<capacity[level]?count++:next++%capacity[level]
      const p=pool[slot]??={}
      // A low bow curling ahead of the leading tires, twin trailing jets,
      // and the broad lateral fans from both axles.
      const fan=rand()<.66,bow=!fan&&front,fine=rand()<.59
      const angle=rand(),spread=rand()
      const outward=.54*across+side*power*(fan?.19+spread*.21:bow?.04+.14*spread:.01+.13*spread)
      const forward=along*(fan?.44+angle*.45:bow?1.06+rand()*.16:rand()*.34-.17)
      const height=power*(fan?.065+.20*angle:bow?.038+.069*angle:.052+.13*angle)
      const lead=bow?sign*.42:0
      p.x=x+s*lead;p.y=waterY+.045;p.z=z-a*lead
      p.vx=s*forward+a*outward;p.vz=-a*forward+s*outward;p.vy=height
      p.secondary=false;p.age=0;p.drag=fine?1.8:.94
      p.seed=rand();p.tint=fine?.28+rand()*.72:rand()
      p.size=(fine?.024+rand()*.051:.18+rand()*.245)*(level===0?1.3:level===3?.86:1)
      p.sheet=fine?0:1
      p.fadeRate=fine?1.03:2.36
      // More samples per splash resolve fine detail on High / Ultra
      // without turning the extra overlapping sheets into an opaque wall.
      p.opacity=min(1,density[1]/density[level])*(fine?1:.86)*(index<4?1:.74)
    }
  }
  function tick(level){
    count=min(count,capacity[level])
    for(let i=count-1;i>=0;i--){
      const p=pool[i]
      fly(p)
      // Tear a sheet into a trailing bead. Recycle the same slot for
      // the smaller return splash, never a new unbounded emitter.
      if(p.sheet&&p.age>.18&&p.seed>.55){
        p.sheet=0;p.size*=.32;p.drag=1.38;p.fadeRate=1.48;p.tint=.82
      }
      if(p.y<waterY&&!p.secondary&&p.age<.79&&p.size>.064&&p.vy<-.95&&waterDepth(p.x,p.z)>.015){
        p.secondary=true;p.sheet=0;p.age=0;p.y=waterY+.012
        p.vy=-p.vy*.31;p.vx*=.37;p.vz*=.37
        p.size=min(.072,p.size*.52);p.tint=.9;p.fadeRate=5.8
      }
      if(p.y<waterY||p.age*p.fadeRate>=1){
        pool[i]=pool[--count];pool[count]=p
      }
    }
  }
  function draw(visible){
    geo.instanceCount=count
    mesh.visible=visible&&count>0
    if(!mesh.visible)return
    for(let i=0;i<count;i++){
      const p=pool[i]
      const opacity=(1-p.age*p.fadeRate)*(p.sheet?.75:1)*p.opacity
      pos.setXYZW(i,p.x,p.y,p.z,p.size*(1+p.age*p.sheet))
      motion.setXYZW(i,p.vx,p.vy,p.vz,opacity)
      detail.setXYZW(i,p.seed,p.sheet,p.tint,0)
    }
    for(const attr of [pos,motion,detail]){
      attr.clearUpdateRanges();attr.addUpdateRange(0,count*4);attr.needsUpdate=true
    }
  }
  return {emit,tick,draw,reset}
}
