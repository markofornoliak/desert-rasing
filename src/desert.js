import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {createNoise2D} from 'simplex-noise'
import {V,raw,color,Batch,decal,quad} from './mesh.js'
import {rng,PI,min,max,sin,cos,hypot,abs,smooth,clamp,sample,project,elevation,basin,length,obstacle,line,shortcut,gates,cutAt,branches} from './course.js'
import {Cacti} from './cacti.js'
import {breakage} from './breakage.js'
import {lightRig,canyonShadows} from './light.js'
import vert from './desert.vert?raw'
import frag from './desert.frag?raw'
import skyFrag from './sky.frag?raw'

// Preserve the course seed after the 240 random draws now baked into the sky map.
const rand=rng(2572944781),noise=createNoise2D(rng(19))
const dice=(a,b)=>a+rand()*(b-a)
const up=V(0,1,0)
const tau=2*PI
// Shared between the near, far and spine batches. Reject whole patches
// outside the draw radius before touching individual instance matrices.
const patches=new WeakMap()
function spatialPatches(items){
  if(patches.has(items))return patches.get(items)
  const cells=new Map()
  for(const item of items){
    const e=item.elements,x=Math.floor(e[12]/32),z=Math.floor(e[14]/32)
    const key=x*4096+z
    if(!cells.has(key))cells.set(key,{x:32*x+16,z:32*z+16,list:[]})
    cells.get(key).list.push(item)
  }
  const groups=[...cells.values()]
  patches.set(items,groups)
  return groups
}
export async function desert(scene,renderer,decalsReady){
  const loader=new T.TextureLoader()
  const [strata,playa]=await Promise.all(['strata','playa'].map(name=>loader.loadAsync('./'+name+'.jpg')))
  for(const m of [playa,strata]){
    m.wrapS=m.wrapT=T.RepeatWrapping;m.flipY=false;m.anisotropy=2
  }
  const sunDir=V(-.415,.24,-.88).normalize()
  const global={mist:{value:0},strata:{value:strata},playa:{value:playa},time:{value:0},sunlight:{value:sunDir},quality:{value:2}}
  const cliffs=new T.Group(),relief=canyonShadows(renderer,global,cliffs)
  const light=lightRig(scene,global)
  const shader=(cliff)=>new T.ShaderMaterial({
    uniforms:{...T.UniformsUtils.clone(T.UniformsLib.lights),...global},
    defines:cliff?{CLIFF:1}:{},lights:true,vertexShader:vert,fragmentShader:frag
  })
  const sky=new T.Mesh(new T.SphereGeometry(855,40,18),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:global,
    vertexShader:'varying vec3 ray; void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:skyFrag
  }))
  sky.renderOrder=10;sky.frustumCulled=false;scene.add(sky)
  light.castShadow=true;light.shadow.bias=-.00034;light.shadow.normalBias=.025
  const sc=light.shadow.camera
  Object.assign(sc,{left:-24,right:24,top:24,bottom:-24,near:1,far:170})
  sc.updateProjectionMatrix()
  light.shadow.mapSize.set(1536,1536)
  await decalsReady
  const dome=decal('dome')
  dome.mapping=T.EquirectangularReflectionMapping
  scene.environment=dome;scene.environmentIntensity=1.04
  const ground=new T.Group(),props=new T.Group()
  scene.add(ground,cliffs,props)
  const footprints=[]
  const rockMat=shader(true)
  buildMesas(cliffs,rockMat,footprints)
  buildLand(ground,shader(false),footprints)
  const vista=new T.Group()
  scene.add(vista)
  buildVista(vista,rockMat)
  const field=new Cacti(),pieces=breakage(props)
  const clusters=scatter(props,footprints,field)
  arch(cliffs,rockMat)
  const banners=markers(props),frustum=new T.Frustum(),clip=new T.Matrix4(),bounds=new T.Sphere()
  return {field,global,light,sky,relief,ground,cliffs,vista,props,clusters,frustum,
    update(cam,p,t,level,menu,race){
      vista.visible=menu;cliffs.visible=props.visible=!menu
      global.mist.value=menu||level<2?0:.076*smooth(159,72,hypot(p.x-381,p.z+8))
      global.time.value=t;global.quality.value=level
      const dir=global.sunlight.value
      dir.set(-.415+sin(t*.006)*.083,.24+sin(t*.007)*.036,-.88).normalize()
      if(menu)dir.set(-.565,.151,-.854).normalize()

      sky.position.copy(cam.position)
      for(const tile of ground.children){
        const {cx,cz,dense,sparse}=tile.userData
        const range=menu?135:[122,153,186,238][level]
        const distant=(cx-p.x)**2+(cz-p.z)**2>range*range
        tile.geometry.setDrawRange(distant?dense:0,distant?sparse:dense)
      }
      light.position.copy(p).addScaledVector(dir,92)
      light.target.position.copy(p);light.target.updateMatrixWorld()
      if(!menu){
        cam.updateMatrixWorld()
        frustum.setFromProjectionMatrix(clip.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
        const {breaks,time}=race
        pieces.update(breaks,time)
        for(const m of clusters){
          const {items,type,fine,far}=m.userData
          if(fine&&(!level||level===3)){m.visible=false;continue}
          let total=0,casts=false
          const detailRange=(type<4?18:type<=5?30:19)+level*9
          const range=fine?15+level*5:(type<4?85:type<6?165:65)*(.67+.24*level)
          const limit=range+Math.SQRT2*16
          for(const patch of spatialPatches(items)){
            if((cam.position.x-patch.x)**2+(cam.position.z-patch.z)**2>limit*limit)continue
            for(const obj of patch.list){
              const e=obj.elements
              bounds.center.set(e[12],e[13]+e[5],e[14])
              bounds.radius=type===4||type===5?4.7:Math.max(1,e[5]*2.4)
              const ds=cam.position.distanceToSquared(bounds.center)
              if(ds>range*range||ds>1296&&!frustum.intersectsSphere(bounds))continue
              if(!fine&&far!==undefined&&far!==(ds>detailRange**2))continue
              if(ds<1250)casts=true
              if(type<4&&e[5]<.24&&ds>(level+1)*430)continue
              if(obj.cactus!==undefined&&breaks.broken.has(obj.cactus)){
                const hit=breaks.active.get(obj.cactus)
                if(hit)m.setMatrixAt(total++,pieces.bend(obj,hit,time))
                continue
              }
              m.setMatrixAt(total++,obj)
            }
          }
          m.count=total
          m.visible=!!total
          if(total){
            m.instanceMatrix.clearUpdateRanges()
            m.instanceMatrix.addUpdateRange(0,total*16)
            m.instanceMatrix.needsUpdate=true
          }
          m.castShadow=casts&&!fine&&(type===4||type===5||level>1&&type<4)
        }
      }
      for(const b of banners){
        b.visible=!menu&&cam.position.distanceToSquared(b.position)<280*280
        if(b.visible)b.rotation.z=.035*sin(t*3+b.position.x)
      }
    }
  }
}

function divisions(x,z){
  if(x===-50&&z===-230||x===150&&z===170)return 96
  return abs(project(x+50,z+50).side)<97?32:8
}
function buildLand(group,mat,footprints){
  for(let ax=-250;ax<750;ax+=100)for(let az=-530;az<470;az+=100){
    const cx=ax+50,cz=az+50
    const n=divisions(ax,az)
    const points=[],detail=[],indices=[]
    const bases=footprints.filter(b=>abs(b.x-cx)<76+1.5*b.w&&abs(b.z-cz)<76+1.5*b.d)
    const ao=[]
    const relevant=line.filter(p=>abs(p.x-cx)<84&&abs(p.z-cz)<84)
    const cuts=[]
    for(const [a,b] of branches)for(let s=a;s<=b;s+=2){
      const p=sample(s,cutAt(s))
      if(abs(p.x-cx)<68&&abs(p.z-cz)<68)cuts.push(p)
    }
    for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
      const x=ax+100*i/n,z=az+100*j/n
      let nearest=1024
      for(const p of relevant){
        const a=p.x-x,b=p.z-z
        nearest=min(nearest,a*a+b*b)
      }
      const d=Math.sqrt(nearest)
      let alt=256
      for(const q of cuts)alt=min(alt,(x-q.x)**2+(z-q.z)**2)
      const wash=Math.sqrt(alt)
      const dunes=smooth(13,44,d)*smooth(.9,2,basin(x,z))*smooth(6,16,wash)
      const height=elevation(x,z)+dunes*(1.9+noise(x*.027,z*.014)*3.2+noise(x*.065,z*.045)*.55)
      let occ=1
      for(const b of bases){
        const edge=Math.sqrt(((x-b.x)/b.w)**2+((z-b.z)/b.d)**2)
        occ=min(occ,.46+.54*smooth(.98,1.34+14/min(b.w,b.d),edge))
      }
      ao.push(occ)
      points.push(x,height,z);detail.push(d,wash)
      const a=i+j*(n+1)
      if(i*j>0)indices.push(a-n-2,a-1,a,a-n-2,a,a-n-1)
    }
    // A dense border must interpolate exactly along the coarse neighbour.
    // Shared knots stay in place, preventing daylight through mismatched edges.
    function stitch(offset,stride,neighbor){
      const step=n/neighbor
      if(step<=1)return
      for(let i=1;i<n;i++){
        const rem=i%step
        if(!rem)continue
        const a=offset+(i-rem)*stride,b=a+step*stride,k=offset+i*stride
        const t=rem/step
        points[3*k+1]=points[3*a+1]*(1-t)+points[3*b+1]*t
        for(let j=0;j<2;j++)detail[2*k+j]=detail[2*a+j]*(1-t)+detail[2*b+j]*t
      }
    }
    stitch(0,1,divisions(ax,az-100))
    stitch(n*(n+1),1,divisions(ax,az+100))
    stitch(0,n+1,divisions(ax-100,az))
    stitch(n,n+1,divisions(ax+100,az))
    const mesh=new T.Mesh(raw(points,indices,detail),mat)
    mesh.geometry.setAttribute('occlusion',new T.Float32BufferAttribute(ao,1))
    // Use the exact same edge knots at both LODs. A perimeter fan keeps the
    // high-density jump tiles watertight against their coarse neighbours.
    const sparse=[],stride=n===96?6:n===32?4:2
    for(let i=0;i<n;i+=stride)for(let j=0;j<n;j+=stride){
      const tl=j*(n+1)+i,bl=tl+(n+1)*stride,br=bl+stride,tr=tl+stride
      if(i&&j&&i<n-stride&&j<n-stride){sparse.push(tl,bl,br,tl,br,tr);continue}
      const center=tl+stride*(n+2)/2
      const fan=(from,to,sub)=>{
        const step=(to-from)/sub
        for(let k=0;k<sub;k++)sparse.push(center,from+step*k,from+step*(k+1))
      }
      fan(tl,bl,i===0?stride:1);fan(bl,br,j===n-stride?stride:1)
      fan(br,tr,i===n-stride?stride:1);fan(tr,tl,j===0?stride:1)
    }
    mesh.geometry.setIndex(indices.concat(sparse))
    mesh.userData={cx,cz,dense:indices.length,sparse:sparse.length}
    mesh.receiveShadow=true;group.add(mesh)
  }
}
// Eroded stepped cross sections with vertical fluting and irregular cap ledges.
function butte(x,z,rx,rz,H,seed,distant,foot){
  const pos=[],idx=[],data=[],N=distant?12:26
  const rot=dice(-.6,.6)
  const sections=[[-.12,1.31],[.05,1.22],[.17,1.06],[.24,.94],[.27,.91],
    [.28,.85],[.36,.797],[.375,.881],[.41,.854],[.43,.78],[.55,.719],[.568,.805],[.594,.795],
    [.61,.65],[.63,.65],[.65,.60],[.78,.595],[.85,.56],[.86,.59],[.89,.576],[.90,.535],[.972,.531],[1,.49],[1.003,.39]]
  const low=[sections[0],sections[2],sections[4],sections[7],sections[11],sections[15],sections[18],sections[22],sections[23]]
  const rows=distant?low:sections
  const base=elevation(x,z)-2
  // Warp only above the foot ring used by the road colliders.
  const rake=.11*sin(seed*.7),crown=.16*cos(seed*.43)
  for(let j=0;j<rows.length;j++){
    const [u,r]=rows[j]
    for(let i=0;i<N;i++){
      const a=i*tau/N,s=sin(a),c=cos(a)
      const ridge=noise(s*2.7+seed,c*2.7)
      const flute=noise(c*6.7+seed,s*6.7)
      const upper=smooth(.15,.94,u)
      const fissure=smooth(.45,.73,noise(c*4.4+seed,s*4.4+u*.44))
      const face=1+upper*(crown-.22*fissure+.123*sin(a*3+seed))
      const rr=face*r*(1+ridge*.16-.086*smooth(.3,.59,flute)*smooth(.12,.28,u)+flute*.091+noise(seed+c*3+u,s*3+u)*.093)+dice(-.019,.019)
      const b=rx*rr*Math.sign(c)*abs(c)**.69, f=rz*rr*Math.sign(s)*abs(s)**.71
      pos.push(x+b*cos(rot)+f*sin(rot)+u*rx*.064,base+H*(u+upper*(c*rake+.076*sin(2*a+seed)-.08*fissure)+.019*ridge+.016*noise(seed+s,c+u)+.028*c),z-b*sin(rot)+f*cos(rot))
      if(foot&&j===1)foot.push([pos.at(-3),pos.at(-1)])
      data.push((.87+.18*ridge+.12*flute)*((rows[j-1]?.[1]||0)<r?.68:1)*(.73+.34*smooth(.0,.48,u)),0)
      const A=j*N+i,B=j*N+(i+1)%N
      if(j)idx.push(A-N,A,B,B,B-N,A-N)
    }
  }
  const n=(rows.length-1)*N
  for(let i=1;i<N-1;i++)idx.push(n,n+i+1,n+i)
  return raw(pos,idx,data)
}
function buildMesas(group,material,footprints){
  const sets=new Map()
  function formation(x,z,w,d,h,far=false){
    const ring=[]
    if(!far)footprints.push({x,z,w,d,h,ring})
    const tag=Math.floor(x/151)+'/'+Math.floor(z/151)
    if(!sets.has(tag))sets.set(tag,[])
    const list=sets.get(tag)
    list.push(butte(x,z,w,d,h,rand()*700,far,ring))
    if(!far)for(let i=0;i<4;i++){
      const a=rand()*tau,k=dice(.43,.88)
      const tx=x+cos(a)*w*k,tz=z+sin(a)*d*k
      list.push(butte(tx,tz,w*dice(.23,.45),d*dice(.23,.53),h*dice(.44,1.04),rand()*500,i>0))
    }
  }
  for(const [x,z,r,d,h] of [
    [-116,-43,54,51,59],[-73,-113,36,37,48],[-112,-134,49,46,74],
    [-151,-10,71,55,50],[-80,34,32,31,42],[-64,-205,24,36,47],[-107,-261,46,63,103],
    [82,-115,43,32,56],[156,-85,63,42,96],[83,-195,31,41,77],[36,-385,62,41,70],
    [-207,-212,77,69,117],[-284,-132,123,75,92],[170,110,85,56,86],
    [212,7,67,61,73],[271,-131,44,38,78],[293,148,34,37,64],[525,80,74,88,92]
  ])formation(x,z,r,d,h)
  for(let i=0;i<76;i++){
    const s=i%2===0?1:-1,d=dice(285,length-100),r=dice(11,42),q=sample(d,s*(r*1.35+dice(23,54)))
    if(abs(project(q.x,q.z).side)>r*1.55+12&&basin(q.x,q.z)>4&&branches.every(([a,b])=>{for(let k=a;k<b;k+=10){const p=sample(k,cutAt(k));if(hypot(q.x-p.x,q.z-p.z)<r*1.62+9)return false}return true}))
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


function spines(){
  const p=[],indices=[]
  for(let i=0;i<8;i++)for(let j=1;j<=15;j++){
    const a=PI*i/4,d=.223-.0041*j,x=d*cos(a),z=d*sin(a),y=j*.184+.046*(i%2)
    const n=p.length/3
    for(const dir of [-1,1]){
      p.push(x,y-.018,z,x-.014*sin(a),y+.015,z+.014*cos(a),x+.069*cos(a),y+dir*.052,z+.069*sin(a))
    }
    indices.push(n,n+1,n+2,n+3,n+4,n+5)
  }
  return new Batch().add(raw(p,indices),0xffcf77).build()
}
function succulent(b,x,y,z,h){
  const pos=[],idx=[]
  for(let i=0;i<=6;i++)for(let j=0;j<24;j++){
    const a=j*PI/12,r=(.066-i*.0037)*(j%3?.81:1.04)*h*(i===6?.79:1)
    pos.push(x+cos(a)*r,y+i*h/6,z+sin(a)*r)
    const v=i*24+j,w=i*24+(j+1)%24
    if(i)idx.push(v-24,v,w,w,w-24,v-24)
  }
  b.add(raw(pos,idx),0x6a8031)
  b.add(new T.SphereGeometry(.042*h,9,5),0x879a3f,x,y+h,z)
}
function silhouette(type){
  const b=new Batch()
  if(type<4){
    b.add(new T.DodecahedronGeometry(.96,0),[0xaf5533,0xec9450,0x793d2a,0xd2703a][type])
  }else if(type<6){
    b.tube(0x677632,[0,-.17,0],[0,2.98,0],.192,.134,undefined,6)
    for(const s of [-1,1]){
      const y=s===1?1.4:.75
      b.tube(0x637332,[0,y,0],[s*.55,y+.15,0],.144,.125,undefined,5)
      b.tube(0x73853c,[s*.52,y+.12,0],[s*.57,y+.99+(type-4)*.45,0],.126,.094,undefined,5)
    }
  }else{
    for(let i=0;i<8;i++){
      const a=i*2.39
      b.add(raw([-.12,0,.03,.12,0,-.03,cos(a)*.72,.59+.28*sin(3*a),sin(a)*.72],[0,1,2]),i%2?0xd39b43:0x817c32)
    }
  }
  return b.build()
}
function scatter(group,footprints,field){
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const foliage=mat.clone(),needle=spines()
  foliage.userData.translucent=.54
  const clusters=[],tmp=new T.Object3D()
  const shapes=[]
  for(let i=0;i<4;i++){
    const g=new T.DodecahedronGeometry(1,i>1?1:0)
    const p=g.attributes.position
    for(let k=0;k<p.count;k++){
      const factor=.95+.26*noise(p.getX(k)*2+i,p.getY(k)*2+p.getZ(k))
      const y=p.getY(k),z=p.getZ(k)
      const erosion=1-.18*Math.exp(-32*(y-.13-z*.18)**2)
      p.setXYZ(k,(p.getX(k)*erosion+y*.25)*factor,Math.min(.73+z*.098,y*factor),z*factor*erosion)
    }
    g.computeVertexNormals()
    const b=new Batch()
    b.add(g,[0xaf5533,0xec9450,0x793d2a,0xd2703a][i])
    const tint=g.attributes.color
    for(let k=0;k<tint.count;k++){
      const v=.65+.35*smooth(-.3,.65,p.getY(k))+.08*sin(21*p.getY(k)+p.getZ(k))
      tint.setXYZ(k,tint.getX(k)*v,tint.getY(k)*v,tint.getZ(k)*v)
    }
    shapes.push(b.build())
  }
  for(let n=0;n<2;n++){
    const b=new Batch()
    succulent(b,0,-.19,0,3.14)
    for(const s of [-1,1]){
      const y=s===1?1.4:.75
      b.tube(0x637332,[0,y,0],[s*.344,y+.057,0],.148,.13)
      b.tube(0x708137,[s*.319,y+.046,0],[s*.52,y+.19,0],.134,.124)
      b.tube(0x73853c,[s*.52,y+.12,0],[s*.57,y+.95+n*.45,0],.122,.096)
      for(let i=0;i<5;i++){
        const dx=.113*cos(i*tau/5),dz=.112*sin(i*tau/5)
        b.tube(0x879a42,[s*.52+dx,y+.15,dz],[s*.57+dx*.84,y+.93+n*.45,dz*.84],.011,.009,undefined,3)
      }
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
    for(let i=0;i<15;i++){
      const a=i*2.39,h=dice(.43,1.15),s=dice(.12,.97)
      b.tube([0xc89331,0x8f832d,0x838344][n], [cos(a)*s*.17,0,sin(a)*s*.17],
        [cos(a)*s,h*(1-s*.49),sin(a)*s],.042,.003,undefined,3)
      for(let j=0;j<3;j++){
        const u=.42+.19*j,v=a+(j%2?.61:-.61)
        const x=cos(a)*s*u,z=sin(a)*s*u,y=u*h*(1-s*.49)
        const dx=cos(v)*.23,dz=sin(v)*.23
        const g=raw([x,y,z, x+dx*.47-dz*.28,y+.086,z+dz*.47+dx*.28, x+dx*.47+dz*.26,y+.106,z+dz*.47-dx*.26, x+dx,y+.19,z+dz],[0,1,2,2,1,3])
        b.add(g,[0xf4b444,0x93983e,0x638445][(n+j)%3])
      }
    }
    shapes.push(b.build())
  }
  const cells=new Map()
  function plant(type,x,z,size,sy,rot=rand()*tau){
    const tag=type
    if(!cells.has(tag))cells.set(tag,{type,items:[]})
    if(type<4&&size>.91)obstacle(x,z,size*.81,sy*.8)
    tmp.position.set(x,elevation(x,z)-.027-size*.06,z)
    tmp.scale.set(size,sy,size*dice(.72,1.29));tmp.rotation.set(0,rot,0);tmp.updateMatrix()
    const matrix=tmp.matrix.clone()
    if(type===4||type===5)matrix.cactus=field.add(x,z,sy)
    cells.get(tag).items.push(matrix)
  }
  for(let i=0;i<4400;i++){
    const d=rand()*length,s=rand()<.5?1:-1,r=rand()
    const offset=r<.47?dice(9.4,28):r<.84?dice(11,42):dice(2,14)
    const p=sample(d,s*offset),x=p.x,z=p.z
    if(basin(x,z)<1.17||shortcut(x,z))continue
    let size=dice(.048,.22)
    if(r<.13&&offset>14){
      size=rand()<.4?dice(.93,2.3):dice(.3,1.4)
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
  // Match the irregular foot of the sandstone instead of a single broad cylinder.
  const rockRandom=rng(529)
  for(const {ring,x,z,h} of footprints)for(let k=0;k<ring.length;k++){
    const [a,b]=ring[k],[c,d]=ring[(k+1)%ring.length]
    const N=Math.ceil(hypot(a-c,b-d)/3.3)
    for(let j=0;j<N;j++){
      const u=a+(c-a)*j/N,v=b+(d-b)*j/N,s=hypot(u-x,v-z)
      const parent=project(u,v)
      if(abs(parent.side)>50||abs(parent.side)<13||shortcut(u,v))continue
      obstacle(u-(u-x)/s,v-(v-z)/s,1.66,h*.32)
      const amount=rockRandom()<.32?5:1
      for(let m=0;m<amount;m++){
        const t=1+(1+rockRandom()*7)/s,X=x+(u-x)*t,Z=z+(v-z)*t
        const dist=abs(project(X,Z).side)
        if(dist<12||basin(X,Z)<1.07||shortcut(X,Z))continue
        const r=.27+rockRandom()**3*2.35,Y=elevation(X,Z)+smooth(13,44,dist)*(1.9+noise(X*.027,Z*.014)*3.2+noise(X*.065,Z*.045)*.55)
        const type=(4*rockRandom())|0
        tmp.position.set(X,Y-.07*r,Z)
        tmp.scale.set(r,r*(.58+.52*rockRandom()),r*.84);tmp.rotation.set(.16,rockRandom()*tau,0);tmp.updateMatrix()
        cells.get(type).items.push(tmp.matrix.clone())
        if(r>.74)obstacle(X,Z,r*.83,r*.82)
      }
    }
  }
  for(const {type,items} of cells.values()){
    if(type===4||type===5){
      const f=new T.InstancedMesh(needle,mat,items.length)
      f.frustumCulled=false;f.userData={type,items,fine:true}
      clusters.push(f);group.add(f)
    }
    for(const far of type<2?[undefined]:[true,false]){
      const m=new T.InstancedMesh(far?silhouette(type):shapes[type],type<4?mat:foliage,items.length)
      m.frustumCulled=false
      m.instanceMatrix.setUsage(T.DynamicDrawUsage)
      m.userData={type,items,far};m.receiveShadow=false;clusters.push(m);group.add(m)
    }
  }
  const oxide=corroded()
  for(const d of [169,641,1555,1840]){
    const rusty=new Batch()
    const p=sample(d,-19),x=p.x,z=p.z,y=elevation(x,z)
    rusty.tube(0x422c26,[x,y+4.77,z],[x,y+5.01,z],3.05,3.05,undefined,24)
    rusty.tube(0x61362a,[x+1,y+1,z],[x+1,y+6,z],.18,.18)
    rusty.tube(0x643321,[x+1,y+1,z],[x+3.1,y+1,z],.18,.18)
    obstacle(x+1,z,.23,5)
    for(const s of [-1,1])rusty.tube(0x382922,[x-.56+s*.31,y-.16,z+3.07],[x-.56+s*.31,y+6,z+3.07],.044)
    for(let k=0;k<16;k++)rusty.box(0x604231,x-.56,y+.32*k+.18,z+3.07,.69,.058,.068)
    for(let k=0;k<16;k++){
      const a=k*tau/16
      rusty.tube(0x503225,[x+cos(a)*2.97,y+5,z+sin(a)*2.97],[x+cos(a)*2.97,y+5.91,z+sin(a)*2.97],.035,.035,undefined,5)
    }
    rusty.add(new T.TorusGeometry(2.97,.047,5,32),0x5d3523,x,y+5.9,z,undefined,PI/2)
    for(let i=-1;i<=1;i+=2){
      for(let j=-1;j<=1;j+=2){
        obstacle(x+i*2.7,z+j*2.7,.32,6)
        rusty.box(0x956e50,x+i*2.7,y+.11,z+j*2.7,.715,.762,.715)
        rusty.tube(0x63382a,[x+i*2.65,y+.3,z+j*2.68],[x+i*1.72,y+5.1,z-j*1.77],.069)
        rusty.tube(0x523125,[x+i*2.8,y-.5,z+j*2.8],[x+i*1.6,y+6,z+j*1.6],.18)
        rusty.tube(0x72402b,[x+i*2.8,y+.3,z+j*2.8],[x-i*1.6,y+5.4,z+j*1.6],.08)
      }
    }
    rusty.tube(0x94432b,[x,y+5,z],[x,y+9,z],2.65,2.65,undefined,24)
    rusty.tube(0x572f25,[x,y+9,z],[x,y+10,z],2.8,.12,undefined,24)
    for(let j=0;j<4;j++)rusty.tube(0x402c25,[x,y+5.2+j*1.2,z],[x,y+5.32+j*1.2,z],2.7,2.7,undefined,24)
    rusty.mesh(group,oxide).userData.ultraTower={x,y,z}
  }
  const palms=new Batch(),palmSpecs=[]
  for(let i=0;i<18;i++){
    const a=rand()*tau,x=381+cos(a)*48,z=-8+sin(a)*30
    if(abs(project(x,z).side)<12)continue
    obstacle(x,z,.26,6)
    const h=dice(4,8)
    const y=elevation(x,z)-.48,lean=dice(-1.3,1.3)
    const spec={x,y,z,h,lean,fronds:[]};palmSpecs.push(spec)
    for(let k=0;k<8;k++){
      const t=k/8,b=(k+1)/8
      palms.tube(k%2===0?0x754528:0x986039,[x+.75*t*t,y+t*h,z+lean*t],[x+.75*b*b,y+b*h,z+lean*b],.23-.08*t,.24-.08*t,undefined,7)
    }
    for(let j=0;j<16;j++){
      const a=j*2.39+lean,dx=cos(a),dz=sin(a),r=dice(2.42,3.8)
      const lift=dice(-1.,1.4)
      spec.fronds.push({a,r,lift})
      const pos=[],idx=[]
      for(let k=0;k<=9;k++){
        const t=k/9,w=(.036+.22*sin(PI*t)**.65)*(k%2?1:.76),u=x+.75+dx*t*r,v=z+lean+dz*t*r,top=y+h+lift*t+sin(PI*t)*1.17
        pos.push(u-dz*w,top-.24,v+dx*w,u,top,v,u+dz*w,top-.24,v-dx*w)
        const m=k*3
        if(k)idx.push(m-3,m-2,m,m,m-2,m+1,m+1,m-2,m+2,m+2,m-2,m-1)
      }
      for(let k=1;k<9;k++)for(const s of [-1,1]){
        const i=k*9+3,q=pos.length/3,w=.62*sin(k*PI/9)**.53
        const x=pos[i],y=pos[i+1],z=pos[i+2]
        pos.push(x,y,z, x-dz*s*w*.52+dx*.31,y-.16,z+dx*s*w*.52+dz*.31, x+dx*.28,y-.043,z+dz*.28,
          x-dz*s*w+dx*.58,y-.52-.12*sin(k*7),z+dx*s*w+dz*.58)
        idx.push(q,q+1,q+2,q+1,q+3,q+2)
      }
      palms.add(raw(pos,idx),[0x5c7328,0x849b30,0x355923,0x987825][j%4])
    }
  }
  palms.mesh(group,foliage).userData.ultraPalms=palmSpecs
  return clusters
}
function corroded(){
  const m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.71,metalness:.245})
  m.onBeforeCompile=s=>{
    s.fragmentShader='uniform sampler2D strata;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 uv0=vec2(basinPoint.x+.73*basinPoint.z,basinPoint.y+.21*basinPoint.x);
      vec3 rust=texture2D(strata,uv0*vec2(.34,.096)).rgb;
      float wear=smoothstep(.57,.74,rust.g*.57+rust.b*.43);
      diffuseColor.rgb=mix(diffuseColor.rgb*(.71+.53*rust.r),vec3(.245,.063,.029),wear*.80);
    `)
  }
  return m
}
function markers(group){
  const m=corroded()
  const b=new Batch(),flags=[]
  const sign=decal('sign')
  for(let i=0;i<gates.length;i++)for(const s of [-1,1]){
    const p=sample(i*length/gates.length,s*11.8),{x,z}=p,y=elevation(x,z)
    if(!shortcut(x,z))obstacle(x,z,.24,5.8)
    b.tube(0x3e2d24,[x,y-.45,z],[x,y+5.8,z],.155,.109)
    b.tube(0x643422,[x,y-.25,z],[x,y+.79,z],.293,.21)
    for(const v of [.78,1.31,5.49])b.tube(0xae744a,[x,y+v,z],[x,y+v+.109,z],.178)
    for(const h of [1.32,5.58])b.box(0x513328,x,y+h,z,1.712,.121,.156,0,undefined,0,-p.theta)
    flags.push(quad(group,sign,1.42,4.2,x,y+3.46,z,-p.theta))
  }
  for(let d=0;d<length;d+=22){
    const t=sample(d),ahead=sample(d+27)
    for(const s of [-1,1]){
      const {x,z,theta}=sample(d,11*s),y=elevation(x,z)
      if(basin(x,z)>.88&&!shortcut(x,z))obstacle(x,z,.112,1.52)
      b.box(0x482c1b,x,y+.51,z,.166,1.48,.166)
      b.box(0x75412b,x,y+.12,z,.256,.533,.254)
      b.box(0xffdfb4,x,y+1.12,z,.18,.25,.18);b.box(0xf44410,x,y+1.39,z,.19,.28,.19)
      if(s*sin(ahead.theta-t.theta)<-.25){
        for(const u of [-.9,.9]){
          const a=x+cos(theta)*u,bz=z+sin(theta)*u
          b.box(0x735040,a,y+.739,bz,.157,2.1,.156,0,undefined,0,-theta)
          if(!shortcut(a,bz))obstacle(a,bz,.12,2.16)
        }
        b.box(0xd19a55,x+.053*sin(theta),y+1.75,z-.053*cos(theta),2.52,1.43,.134,0,undefined,0,-theta)
        b.box(0x211d1e,x,y+1.75,z,2.35,1.29,.16,0,undefined,0,-theta)
        for(let l=-1;l<=1;l++)for(const a of [-1,1]){
          const u=l*.672
          b.box(0xffc53b,x+u*cos(theta)-.092*sin(theta),y+1.75+a*.212,z+u*sin(theta)+.092*cos(theta),.255,.659,.073,0,undefined,0,-theta,-s*a*.67)
        }
      }
    }
  }
  for(const [a,e] of branches)for(let d=a+42;d<e-33;d+=13){
    for(const s of [-1,1]){
      const p=sample(d,cutAt(d)+s*5.26),y=elevation(p.x,p.z)
      if(abs(project(p.x,p.z).side)>10)obstacle(p.x,p.z,.14,1.8)
      b.box(0x282522,p.x,y+.67,p.z,.148,1.67,.148)
      b.box(0x02c4ad,p.x,y+1.58,p.z,.28,.8,.28)
      b.box(0xc5fff9,p.x,y+1.72,p.z,.29,.12,.29)
    }
  }
  for(const s of [-1,1]){
    const p=sample(0,s*11.8)
    b.tube(0x472e29,[p.x,4.72,p.z],[p.x-s*2.02,6.18,p.z-.14],.111)
    b.tube(0x462e22,[p.x,-.4,p.z],[p.x,7.44,p.z],.178)
  }
  for(const h of [5.59,7.43])b.box(0x472723,0,h,-.153,24.22,.176,.198,0,undefined,0,-gates[0].theta)
  b.mesh(group,m).userData.ultraMarkers=true
  const start=decal('start')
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
    const [d,l,H]=[[15,8.35,3.8],[24,10.44,2.4],[13,-10.65,2.1],[12,-12,1.67],[38,-3,1.9],[25,3,1.45],[44,12,2.53],[57,-11,2.35],[23,-7.7,1.4],[38,-12.5,2.3],[15,9.3,1.45]][i]
    const [x,z]=at(d,l),y=elevation(x,z)-.12
    succulent(b,x,y,z,H)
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
    if(abs(l)>4&&d>3)r*=8.8
    const rock=new T.DodecahedronGeometry(r,0)
    rock.scale(1.61,.62,1)
    b.add(rock,[0x8c3d1f,0x52241a,0xc57836,0xa54a29][i%4],x,y-.024,z,undefined,.23,gen()*6,.188)
    if(i%4===0&&abs(l)>3.4)for(let k=0;k<15;k++){
      const a=gen()*6.28
      b.tube(k%2?0xb38336:0x73532b,[x,y-.03,z],[x+cos(a)*.35,y+gen()*.51,z+sin(a)*.35],.031,.003,undefined,3)
    }
  }
  const foliage=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  foliage.userData.translucent=.21
  b.mesh(g,foliage)
}

// A tilted natural sandstone span at the first canyon entrance.
function arch(group,mat){
  const pos=[],data=[],idx=[],N=25,M=44
  const hash=rng(3871)
  const {x,z,theta}=sample(440)
  const y=elevation(x,z)
  for(let j=0;j<=M;j++){
    const d=j/M*54-27
    const base=16.5-.023*d*d+.95*sin(d*.34)+1.2*cos(d*.19)
    for(let i=0;i<N;i++){
      const a=i/N*tau
      const r=1+noise(d*.108,cos(a)*2+sin(a))*.18+hash()*.055
      const v=d+.613*noise(sin(a),d*.32)
      const u=r*sin(a)*(3.45+.13*abs(d))+cos(d*.17)+.84*sin(.37*d+cos(a))
      const h=y+base+cos(a)*r*(3.28+abs(d)*.151)
      pos.push(x+v*cos(theta)-u*sin(theta),h,z+v*sin(theta)+u*cos(theta))
      data.push(.69+.19*cos(a)+hash()*.124,0)
      const A=j*N+i,B=j*N+(i+1)%N
      if(j)idx.push(A-N,B-N,B,A-N,B,A)
    }
  }
  const pieces=[raw(pos,idx,data)]
  for(const s of [-1,1]){
    const p=sample(440,24*s)
    pieces.push(butte(p.x,p.z,10,9,s===1?28:24,84+s,false))
    pieces.push(butte(p.x+5,p.z+3*s,5,7,s===1?19:31,101+s,false))
    obstacle(p.x,p.z,8.5,26)
    obstacle(p.x+5,p.z+3*s,5.51,20)
  }
  const span=new T.Mesh(mergeGeometries(pieces),mat)
  group.add(span)
}
