import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {createNoise2D} from 'simplex-noise'
import {V,raw,color,Batch,canvasMap,quad} from './mesh.js'
import {rng,PI,min,max,sin,cos,hypot,abs,smooth,clamp,sample,project,elevation,basin,length,obstacle,line,shortcut,gates} from './course.js'
import vert from './desert.vert?raw'
import frag from './desert.frag?raw'
import skyFrag from './sky.frag?raw'

const rand=rng(30749),noise=createNoise2D(rng(19))
const dice=(a,b)=>a+rand()*(b-a)
const up=V(0,1,0)
const tau=2*PI
export async function desert(scene,renderer){
  const loader=new T.TextureLoader()
  const [strata,playa]=await Promise.all(['strata','playa'].map(name=>loader.loadAsync('./'+name+'.jpg')))
  for(const m of [playa,strata]){
    m.wrapS=m.wrapT=T.RepeatWrapping;m.flipY=false;m.anisotropy=2
  }
  const sunDir=V(-.415,.24,-.88).normalize()
  const global={strata:{value:strata},playa:{value:playa},time:{value:0},sunlight:{value:sunDir},quality:{value:2}}
  const shader=(cliff)=>new T.ShaderMaterial({
    uniforms:{...T.UniformsUtils.clone(T.UniformsLib.lights),...global},
    defines:cliff?{CLIFF:1}:{},lights:true,vertexShader:vert,fragmentShader:frag
  })
  const sky=new T.Mesh(new T.SphereGeometry(855,40,18),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:global,
    vertexShader:'varying vec3 ray; void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:skyFrag
  }))
  sky.renderOrder=10;sky.frustumCulled=false;scene.add(sky)
  const light=new T.DirectionalLight(0xffddb5,3.35)
  light.castShadow=true;light.shadow.bias=-.00034;light.shadow.normalBias=.025
  const sc=light.shadow.camera
  Object.assign(sc,{left:-24,right:24,top:24,bottom:-24,near:1,far:170})
  sc.updateProjectionMatrix()
  light.shadow.mapSize.set(1536,1536)
  scene.add(light,light.target,new T.HemisphereLight(0xfff4e3,0xe29b6d,1.58))
  scene.fog=new T.FogExp2(0xf4ad71,.0055)
  const dome=canvasMap(1024,512,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h)
    for(const [a,b] of [[0,'#1b528f'],[.32,'#85b9da'],[.44,'#ffecce'],[.49,'#fff5dc'],[.505,'#5e2718'],[.55,'#c76634'],[.78,'#f8ac52'],[1,'#77442f']])g.addColorStop(a,b)
    c.fillStyle=g;c.fillRect(0,0,w,h)
    for(let i=0;i<60;i++){
      const l=dice(2,38)
      c.fillStyle=rand()<.4?'#592b23':'#aa5331';c.fillRect(dice(0,w),h*.51-l,dice(5,70),l)
    }
    c.fillStyle='white';c.fillRect(0,203,w,11);c.fillRect(490,90,220,89)
  })
  dome.mapping=T.EquirectangularReflectionMapping
  scene.environment=dome;scene.environmentIntensity=1.04
  const ground=new T.Group(),cliffs=new T.Group(),props=new T.Group()
  scene.add(ground,cliffs,props)
  buildLand(ground,shader(false))
  const rockMat=shader(true)
  buildMesas(cliffs,rockMat)
  const vista=new T.Group()
  scene.add(vista)
  buildVista(vista,rockMat)
  const clusters=scatter(props)
  const banners=markers(props)
  return {global,light,sky,ground,cliffs,props,clusters,
    update(cam,p,t,level,menu){
      vista.visible=menu;cliffs.visible=props.visible=!menu
      global.time.value=t;global.quality.value=level
      const dir=global.sunlight.value
      dir.set(-.415+sin(t*.006)*.083,.24+sin(t*.007)*.036,-.88).normalize()
      if(menu)dir.set(-.491,.163,-.859).normalize()
      sky.position.copy(cam.position)
      light.position.copy(p).addScaledVector(dir,92)
      light.target.position.copy(p);light.target.updateMatrixWorld()
      for(const obj of clusters){
        const d=obj.userData.d
        obj.visible=obj.userData.center.distanceToSquared(cam.position)<(d*(.74+.145*level))**2
      }
      for(const b of banners)b.rotation.z=.035*sin(t*3+b.position.x)
    }
  }
}

function buildLand(group,mat){
  for(let ax=-250;ax<750;ax+=100)for(let az=-530;az<470;az+=100){
    const cx=ax+50,cz=az+50
    const l=project(cx,cz)
    let n=abs(l.side)<97?32:8
    if(ax<=0&&ax>=-100&&az===-230||ax===150&&az===170)n=80
    const points=[],detail=[],indices=[]
    const relevant=line.filter(p=>abs(p.x-cx)<84&&abs(p.z-cz)<84)
    for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
      const x=ax+100*i/n,z=az+100*j/n
      let nearest=1024
      for(const p of relevant){
        const a=p.x-x,b=p.z-z
        nearest=min(nearest,a*a+b*b)
      }
      const d=Math.sqrt(nearest)
      const wash=x>308&&x<426&&z>138&&z<275?abs(.76*(x-372)+.65*(z-202)):100
      const dunes=smooth(13,44,d)*smooth(.9,2,basin(x,z))*smooth(6,16,wash)
      const height=elevation(x,z)+dunes*(1.9+noise(x*.027,z*.014)*3.2+noise(x*.065,z*.045)*.55)
      points.push(x,height,z);detail.push(d,wash)
      const a=i+j*(n+1)
      if(i*j>0)indices.push(a-n-2,a-1,a,a-n-2,a,a-n-1)
    }
    const mesh=new T.Mesh(raw(points,indices,detail),mat)
    mesh.receiveShadow=true;group.add(mesh)
  }
}
// Eroded stepped cross sections with vertical fluting and irregular cap ledges.
function butte(x,z,rx,rz,H,seed,distant){
  const pos=[],idx=[],data=[],N=distant?12:26
  const rot=dice(-.6,.6)
  const sections=[[-.12,1.31],[.05,1.22],[.17,1.06],[.24,.94],[.27,.91],
    [.28,.85],[.36,.833],[.39,.86],[.41,.84],[.43,.78],[.55,.756],[.568,.78],[.594,.74],
    [.61,.65],[.63,.65],[.65,.60],[.78,.595],[.85,.56],[.86,.59],[.89,.576],[.90,.535],[.972,.531],[1,.49],[1.003,.39]]
  const low=[sections[0],sections[2],sections[4],sections[7],sections[11],sections[15],sections[18],sections[22],sections[23]]
  const rows=distant?low:sections
  const base=elevation(x,z)-2
  for(let j=0;j<rows.length;j++){
    const [u,r]=rows[j]
    for(let i=0;i<N;i++){
      const a=i*tau/N,s=sin(a),c=cos(a)
      const ridge=noise(s*2.7+seed,c*2.7)
      const flute=noise(c*6.7+seed,s*6.7)
      const rr=r*(1+ridge*.16+flute*.091+noise(seed+c*3+u,s*3+u)*.093)+dice(-.019,.019)
      const b=rx*rr*Math.sign(c)*abs(c)**.69, f=rz*rr*Math.sign(s)*abs(s)**.71
      pos.push(x+b*cos(rot)+f*sin(rot)+u*rx*.064,base+H*(u+.019*ridge+.016*noise(seed+s,c+u)+.028*c),z-b*sin(rot)+f*cos(rot))
      data.push((.87+.18*ridge+.12*flute)*((rows[j-1]?.[1]||0)<r?.68:1)*(.73+.34*smooth(.0,.48,u)),0)
      const A=j*N+i,B=j*N+(i+1)%N
      if(j)idx.push(A-N,A,B,B,B-N,A-N)
    }
  }
  const n=(rows.length-1)*N
  for(let i=1;i<N-1;i++)idx.push(n,n+i+1,n+i)
  return raw(pos,idx,data)
}
function buildMesas(group,material){
  const sets=new Map()
  function formation(x,z,w,d,h,far=false){
    const tag=Math.floor(x/151)+'/'+Math.floor(z/151)
    if(!sets.has(tag))sets.set(tag,[])
    const list=sets.get(tag)
    list.push(butte(x,z,w,d,h,rand()*700,far))
    if(!far)for(let i=0;i<4;i++){
      const a=rand()*tau,k=dice(.43,.88)
      const tx=x+cos(a)*w*k,tz=z+sin(a)*d*k
      list.push(butte(tx,tz,w*dice(.23,.45),d*dice(.23,.53),h*dice(.44,1.04),rand()*500,i>0))
    }
  }
  for(const [x,z,r,d,h] of [
    [-116,-43,54,51,59],[-73,-113,36,37,48],[-112,-134,49,46,74],
    [-151,-10,71,55,50],[-80,34,32,31,42],[-41,-205,24,36,47],[-107,-261,46,63,103],
    [82,-115,43,32,56],[156,-85,63,42,96],[83,-195,31,41,77],[36,-385,62,41,70],
    [-207,-212,77,69,117],[-284,-132,123,75,92],[170,110,85,56,86],
    [212,7,67,61,73],[271,-131,44,38,78],[293,148,34,37,64],[525,80,74,88,92]
  ])formation(x,z,r,d,h)
  for(let i=0;i<76;i++){
    const s=i%2===0?1:-1,d=dice(285,length-100),r=dice(11,42),q=sample(d,s*(r*1.35+dice(23,54)))
    if(abs(project(q.x,q.z).side)>r*1.55+12&&basin(q.x,q.z)>4)
      formation(q.x,q.z,r,r*dice(.6,1.1),r*dice(.85,2.1))
  }
  for(let i=0;i<67;i++){
    const a=rand()*tau
    formation(209+cos(a)*dice(604,808),sin(a)*dice(598,755),dice(52,127),dice(54,130),dice(62,173),true)
  }
  for(const list of sets.values()){
    const m=new T.Mesh(mergeGeometries(list),material)
    group.add(m)
  }
}


function scatter(group){
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const clusters=[],tmp=new T.Object3D()
  const shapes=[]
  for(let i=0;i<4;i++){
    const g=new T.DodecahedronGeometry(1,i>2?1:0)
    const p=g.attributes.position
    for(let k=0;k<p.count;k++){
      const factor=.95+.26*noise(p.getX(k)*2+i,p.getY(k)*2+p.getZ(k))
      p.setXYZ(k,p.getX(k)*factor,p.getY(k)*factor,p.getZ(k)*factor)
    }
    g.computeVertexNormals()
    const b=new Batch()
    b.add(g,[0xaf5533,0xec9450,0x793d2a,0xd2703a][i])
    shapes.push(b.build())
  }
  for(let n=0;n<2;n++){
    const b=new Batch()
    b.tube(0x687638,[0,-.25,0],[0,2.95,0],.21,.137)
    for(const s of [-1,1]){
      const y=s===1?1.4:.75
      b.tube(0x637332,[0,y,0],[s*.344,y+.057,0],.148,.13)
      b.tube(0x708137,[s*.319,y+.046,0],[s*.52,y+.19,0],.134,.124)
      b.tube(0x73853c,[s*.52,y+.12,0],[s*.57,y+.95+n*.45,0],.122,.096)
      b.add(new T.SphereGeometry(.1,6,4),0x73853c,s*.57,y+.95+n*.45,0)
    }
    for(let k=0;k<8;k++){
      const t=k*PI/4
      b.tube(0x8b963e,[cos(t)*.20,0,sin(t)*.20],[cos(t)*.14,2.95,sin(t)*.14],.016,.01,undefined,4)
    }
    shapes.push(b.build())
  }
  for(let n=0;n<3;n++){
    const b=new Batch()
    for(let i=0;i<24;i++){
      const a=i*2.39,h=dice(.43,1.15),s=dice(.12,.97)
      b.tube([0xc89331,0x8f832d,0x838344][n], [cos(a)*s*.17,0,sin(a)*s*.17],
        [cos(a)*s,h*(1-s*.49),sin(a)*s],.062,.003,undefined,3)
    }
    shapes.push(b.build())
  }
  const cells=new Map()
  function plant(type,x,z,size,sy,rot=rand()*tau){
    const tag=Math.floor(x/130)+','+Math.floor(z/130)+','+type
    if(!cells.has(tag))cells.set(tag,{type,items:[]})
    tmp.position.set(x,elevation(x,z)-.027-size*.06,z)
    tmp.scale.set(size,sy,size*dice(.72,1.29));tmp.rotation.set(0,rot,0);tmp.updateMatrix()
    cells.get(tag).items.push(tmp.matrix.clone())
  }
  for(let i=0;i<4400;i++){
    const d=rand()*length,s=rand()<.5?1:-1,r=rand()
    const offset=r<.47?dice(9.4,28):r<.84?dice(11,42):dice(2,14)
    const p=sample(d,s*offset),x=p.x,z=p.z
    if(basin(x,z)<1.17||shortcut(x,z))continue
    let size=dice(.048,.22)
    if(r<.13&&offset>14){
      size=rand()<.4?dice(.93,2.3):dice(.3,1.4)
      if(size>1.3)obstacle(x,z,size*.7)
    }else if(r<.18&&offset>11.8){
      size=dice(.48,1.6);plant(4+(i%2),x,z,size,size)
      continue
    }else if(r<.49&&offset>10){
      size=dice(.15,.83)
      plant(6+i%3,x,z,size,size);continue
    }
    plant(i%4,x,z,size,size*dice(.36,.86))
  }
  for(let i=0;i<300;i++){
    let x=dice(-21,21),z=dice(-23,40)
    const s=dice(.012,.111)
    plant(i%4,x,z,s,s*dice(.42,.88))
  }
  for(const [x,z,s] of [[-15,15,1.55],[-20,18,.85],[15,-21,1.36],[-16,-12,1.4],[-8,-19,.72]])plant(5,x,z,s,s,.4)
  for(const {type,items} of cells.values()){
    const m=new T.InstancedMesh(shapes[type],mat,items.length)
    items.forEach((v,i)=>m.setMatrixAt(i,v));m.computeBoundingSphere()
    m.userData.center=m.boundingSphere.center;m.userData.d=type<6?151:123
    m.castShadow=true;m.receiveShadow=true;clusters.push(m);group.add(m)
  }
  const rusty=new Batch()
  for(const d of [169,641,1555,1840]){
    const p=sample(d,-19),x=p.x,z=p.z,y=elevation(x,z)
    obstacle(x,z,3.7,8)
    for(let i=-1;i<=1;i+=2){
      for(let j=-1;j<=1;j+=2){
        rusty.tube(0x523125,[x+i*2.8,y-.5,z+j*2.8],[x+i*1.6,y+6,z+j*1.6],.18)
        rusty.tube(0x72402b,[x+i*2.8,y+.3,z+j*2.8],[x-i*1.6,y+5.4,z+j*1.6],.08)
      }
    }
    rusty.tube(0x94432b,[x,y+5,z],[x,y+9,z],2.65,2.65,undefined,24)
    rusty.tube(0x572f25,[x,y+9,z],[x,y+10,z],2.8,.12,undefined,24)
    for(let j=0;j<4;j++)rusty.tube(0x402c25,[x,y+5.2+j*1.2,z],[x,y+5.32+j*1.2,z],2.7,2.7,undefined,24)
  }
  rusty.mesh(group,mat)
  const palms=new Batch()
  for(let i=0;i<18;i++){
    const a=rand()*tau,x=381+cos(a)*48,z=-8+sin(a)*30
    if(abs(project(x,z).side)<12)continue
    const h=dice(4,8)
    palms.tube(0x80552d,[x,0,z],[x+.75,h,z],.41,.2)
    for(let j=0;j<14;j++){
      const b=j*2.39
      palms.tube(0x648130,[x+.75,h,z],[x+.75+cos(b)*3.3,h+dice(-1.6,1.1),z+sin(b)*3.3],.53,.036,undefined,5)
    }
  }
  palms.mesh(group,mat)
  return clusters
}
function markers(group){
  const m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const b=new Batch(),flags=[]
  const sign=canvasMap(256,512,c=>{
    c.fillStyle='#ff4e19';c.fillRect(0,0,256,512)
    c.fillStyle='#fff5d5'
    for(let j=0;j<3;j++){
      const y=j*105+175
      c.beginPath();c.moveTo(20,y);c.lineTo(128,y-74);c.lineTo(236,y);c.lineTo(236,y+64);c.lineTo(128,y-10);c.lineTo(20,y+64);c.fill()
    }
    c.fillStyle='#291a15';c.fillRect(0,0,256,36);c.fillRect(0,470,256,42)
  })
  for(let i=0;i<gates.length;i++)for(const s of [-1,1]){
    const p=sample(i*length/gates.length,s*11.8),{x,z}=p,y=elevation(x,z)
    b.tube(0x3e2d24,[x,y-.45,z],[x,y+5.8,z],.091)
    flags.push(quad(group,sign,1.42,4.2,x,y+3.46,z,-p.theta))
  }
  for(let d=0;d<length;d+=22){
    const t=sample(d),ahead=sample(d+27)
    for(const s of [-1,1]){
      const {x,z,theta}=sample(d,11*s),y=elevation(x,z)
      b.box(0x482c1b,x,y+.51,z,.13,1.48,.13)
      b.box(0xffdfb4,x,y+1.12,z,.15,.25,.15);b.box(0xf44410,x,y+1.39,z,.17,.28,.17)
      if(s*sin(ahead.theta-t.theta)<-.25){
        b.box(0x211d1e,x,y+1.75,z,2.35,1.29,.16,0,undefined,0,-theta)
        for(let l=-1;l<=1;l++)for(const a of [-1,1]){
          const u=l*.672
          b.box(0xffc53b,x+u*cos(theta)-.092*sin(theta),y+1.75+a*.212,z+u*sin(theta)+.092*cos(theta),.255,.659,.073,0,undefined,0,-theta,-s*a*.67)
        }
      }
    }
  }
  b.mesh(group,m)
  const start=canvasMap(2048,160,(c,w,h)=>{
    c.fillStyle='#201d19';c.fillRect(0,0,w,h)
    c.font='italic 900 126px sans-serif';c.textAlign='center';c.fillStyle='#ffefcf';c.fillText('DUST',w/2-195,128)
    c.fillStyle='#ff5825';c.fillText('RUSH',w/2+195,128)
    for(let i=0;i<16;i++)for(let j=0;j<4;j++){
      c.fillStyle=(i+j)%2?'#f7e8d1':'#201d19'
      c.fillRect(i*40,j*40,40,40);c.fillRect(w-640+i*40,j*40,40,40)
    }
  })
  quad(group,start,23.7,1.83,0,6.52,0,-gates[0].theta)
  return flags
}

// Separate staging turnout. Use camera-relative coordinates to keep a pass open beneath the sun.
function buildVista(g,mat){
  const u=.737,c=cos(u),s=sin(u),out=[]
  const at=(d,l)=>[l*c-d*s,30-d*c-l*s]
  const gen=rng(707)
  function mesa(d,l,r,h,depth=1){
    const [x,z]=at(d,l)
    out.push(butte(x,z,r,r*depth,h,gen()*30,false))
    for(let i=0;i<5;i++){
      const side=r*(gen()*1.7-.85)
      const [a,b]=at(d-r*gen()*.58,l+side)
      out.push(butte(a,b,r*(.17+.28*gen()),r*.33,h*(.45+.53*gen()),gen()*90,i>1))
    }
  }
  mesa(127,-110,53,70);mesa(116,-58,22,32)
  mesa(154,-30,18,37);mesa(167,-12,8,22)
  mesa(208,74,25,48);mesa(111,58,16,34)
  mesa(68,39,13,22)
  mesa(307,9,38,34)
  for(let i=0;i<14;i++){
    const [x,z]=at(370+gen()*120,gen()*480-270)
    out.push(butte(x,z,48,42,18+gen()*50,gen()*45,true))
  }
  g.add(new T.Mesh(mergeGeometries(out),mat))
  const b=new Batch()
  for(let i=0;i<11;i++){
    const [d,l,H]=[[15,8.35,3.8],[24,10.44,2.4],[10,-7.3,3.2],[11,-8.3,1.52],[38,-3,1.9],[25,3,1.45],[44,12,2.53],[57,-11,2.35],[23,-7.7,1.4],[38,-12.5,2.3],[15,9.3,1.45]][i]
    const [x,z]=at(d,l),y=elevation(x,z)-.12
    b.tube(0x696a32,[x,y,z],[x,y+H,z],.057*H,.038*H)
    b.add(new T.SphereGeometry(.038*H,9,5),0x778036,x,y+H,z)
    for(const dir of [-1,1]){
      const ex=x+dir*H*.15,ez=z-dir*H*.076
      const h=y+H*(dir===1?.49:.28)
      b.tube(0x656e2c,[x,h,z],[ex,h+.23,ez],.041*H,.036*H)
      b.tube(0x6a7938,[ex,h+.16,ez],[ex,h+H*.29+.12,ez],.036*H,.032*H)
      b.add(new T.SphereGeometry(.032*H,7,5),0x778036,ex,h+H*.29+.12,ez)
    }
  }
  for(let i=0;i<480;i++){
    const d=gen()*32-5,l=(gen()-.51)*(d+9)*1.32
    if(d<3&&abs(l)<2.9)continue
    const [x,z]=at(d,l),y=elevation(x,z)
    let r=(gen()**4+.08)*.064
    if(abs(l)>4&&d>3)r*=15
    const rock=new T.DodecahedronGeometry(r,0)
    rock.scale(1.61,.62,1)
    b.add(rock,[0x8c3d1f,0x52241a,0xc57836,0xa54a29][i%4],x,y-.024,z,undefined,.23,gen()*6,.188)
    if(i%4===0&&abs(l)>3.4)for(let k=0;k<15;k++){
      const a=gen()*6.28
      b.tube(k%2?0xb38336:0x73532b,[x,y-.03,z],[x+cos(a)*.35,y+gen()*.51,z+sin(a)*.35],.031,.003,undefined,3)
    }
  }
  b.mesh(g,new T.MeshLambertMaterial({vertexColors:true}))
}
