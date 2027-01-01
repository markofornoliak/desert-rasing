import * as T from 'three'
import {Batch,raw,V} from '../mesh.js'
import {rng,PI,sin,cos,elevation,length,basin,sample,branchDistance} from '../course.js'
import {illuminate} from './light.js'
import {boulder} from './geology.js'

function cactus(b,type){
  function stem(points,radius){
    const path=new T.CatmullRomCurve3(points)
    const rows=points.length*2+2,segments=32
    const frames=path.computeFrenetFrames(rows,false)
    const p=[],indices=[]
    for(let i=0;i<=rows;i++){
      const t=i/rows,center=path.getPointAt(t)
      for(let j=0;j<segments;j++){
        const a=2*PI*j/segments
        const r=radius*(1-.18*t)*(j%2?.81:1)*(i===rows?.44:i===rows-1?.86:1)
        const v=center.clone().addScaledVector(frames.normals[i],r*cos(a)).addScaledVector(frames.binormals[i],r*sin(a))
        p.push(v.x,v.y,v.z)
        const k=i*segments+j,l=i*segments+(j+1)%segments
        if(i)indices.push(k-segments,l-segments,k,k,l-segments,l)
      }
    }
    const last=rows*segments
    for(let j=1;j<segments-1;j++)indices.push(last,last+j,last+j+1)
    // Four staggered clusters per ring, attached to the raised ribs.
    // The asymmetric triangular tufts have parallax without hair-sized
    // lines or separate draws. No needle can extend the physical stem.
    const nodes=[],faces=[]
    for(let i=2;i<rows-1;i+=3)for(let k=0;k<8;k++){
      const j=(4*k+(i%4?2:0))%segments,a=j*2*PI/segments
      const center=path.getPointAt(i/rows)
      const v=new T.Vector3().fromArray(p,(i*segments+j)*3)
      const radial=v.clone().sub(center).normalize(),side=frames.tangents[i].clone().cross(radial).normalize()
      const o=nodes.length/3,h=radius*.095
      for(const q of [v.clone().addScaledVector(side,-h),v.clone().addScaledVector(side,h),v.clone().addScaledVector(frames.tangents[i],h*1.5),v.clone().addScaledVector(radial,h*1.7)])nodes.push(...q.toArray())
      faces.push(o,o+1,o+3,o+1,o+2,o+3,o+2,o,o+3,o,o+2,o+1)
    }
    if(nodes.length)b.add(raw(nodes,faces),0xa39864)
    const g=raw(p,indices)
    b.add(g,type===4?0x70773e:0x516239)
    const c=g.attributes.color
    for(let i=0;i<c.count;i++){
      const f=(i%2?.63:1.04)*(.8+.34*i/c.count)
      c.setXYZ(i,c.getX(i)*f,c.getY(i)*f,c.getZ(i)*f)
    }
  }
  stem([V(0,-.22,0),V(.027,.95,.021),V(-.02,2,0),V(.05,3.16,.021)],.2)
  const arms=type===4?[[1.31,.2,.96],[.82,3,1.02],[1.68,4.6,.53]]:[[1.07,2.4,1.57]]
  for(const [y,a,h] of arms){
    const at=(d,k)=>V(d*cos(a),k+y,d*sin(a))
    stem([at(.09,0),at(.38,.04),at(.54,.18),at(.58,h*.63),at(.6,h)],.128)
  }
}

function shrub(b,type){
  const rand=rng(type*319)
  const dry=type===6
  for(let i=0;i<(dry?54:15);i++){
    const a=rand()*PI*2,r=rand()**.59
    const h=(.63+rand()*.65)*(1-r*.52)
    const x=cos(a)*r,z=sin(a)*r
    const twig=(t,w=0)=>[x*t*t-w*sin(a),h*t-.21*r*t*t*t,z*t*t+w*cos(a)]
    const tint=dry?[0xd1a968,0xa37039,0x92703f]:type===7?[0x838348,0xa59c59,0x776a38]:[0x718057,0x8c9762,0xb2aa66]
    for(let k=0;k<4;k++){
      const t=k*.25,u=t+.25,v=twig(t),w=twig(u)
      const width=dry?.015:.021
      if(dry){
        // Three-sided branch cross-section stays readable at glancing
        // angles; share one solid stem instead of a camera-flat strip.
        if(k===0){
          const p=[],indices=[]
          const sections=i%3===0?2:1
          for(let j=0;j<=sections;j++){
            const l=j/sections,pt=twig(l),rad=width*(1-l*.93)
            p.push(...twig(l,rad),...twig(l,-rad),pt[0]+rad*cos(a),pt[1],pt[2]+rad*sin(a))
            if(j)for(let v=0;v<3;v++){const A=(j-1)*3+v,B=(j-1)*3+(v+1)%3;indices.push(A,B,B+3,A,B+3,A+3)}
          }
          b.add(raw(p,indices),tint[i%3])
          const q=twig(.50),end=twig(.84,(i%2?-1:1)*.15)
          b.add(raw([q[0]-.009,q[1],q[2],q[0]+.009,q[1],q[2],...end,q[0],q[1]-.009,q[2],q[0],q[1]+.009,q[2],...end],[0,1,2,3,4,5]),tint[(i+1)%3])
        }
      }else b.add(raw([...twig(t,width*(1-t)),...twig(t,-width*(1-t)),...twig(u,width*(1-u)),...twig(u,-width*(1-u))],[0,1,2,1,3,2]),tint[i%3])
      if(dry||k===0)continue
      for(const sign of [-1,1]){
        const end=twig(u+.085,sign*(.09+.18*rand()))
        b.tube(0x73563b,v,end,.009,.002,undefined,3)
        for(let l=0;l<4;l++){
          const base=end.map((x,j)=>x+(w[j]-x)*rand()*.44)
          const [X,Y,Z]=base,angle=a+l*2.39
          const dx=.095*cos(angle),dz=.095*sin(angle)
          b.add(raw([...base,X+dx*.6+dz*.23,Y+.07,Z+dz*.6-dx*.23,X+dx*.6-dz*.23,Y+.06,Z+dz*.6+dx*.23,X+dx,Y+.11,Z+dz],[0,1,2,2,1,3]),tint[l%3])
        }
      }
    }
  }
}

export function plant(type){
  const b=new Batch()
  if(type<6)cactus(b,type)
  else shrub(b,type)
  return b.build()
}

export function leaves(global){
  const m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.79})
  m.onBeforeCompile=s=>{
    illuminate(s,global)
    s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec2 seed=fract(instanceMatrix[3].xz*vec2(.619,.371));
      transformed.xz+=transformed.y*(seed-.5)*.136;
      transformed.y*=.79+.41*seed.x;
      vColor.rgb*=mix(vec3(.69,.78,.74),vec3(1.53,1.17,.92),seed.y);`)
    s.fragmentShader=s.fragmentShader.replace('#include <aomap_fragment>',`
      reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(.31,.18,.061)
        *max(0.,-dot(normal,mat3(viewMatrix)*sunlight))*canyon(basinPoint);`)
  }
  return m
}

// The title scene uses a different, smaller set of outcrops and scrub.
export function foreground(parent,stone,foliage,resources){
  const rand=rng(784),t=new T.Object3D()
  for(let type=0;type<9;type++){
    const count=type<4?84:type<6?5:26
    const g=type<4?boulder(type,true):plant(type)
    const m=new T.InstancedMesh(g,type<4?stone:foliage,count)
    for(let i=0;i<count;i++){
      const d=rand()*40-4
      const l=(rand()<.5?-1:1)*((type<4?2:4.7)+rand()*(d*.62+5))
      const x=l*cos(.737)-d*sin(.737),z=30-d*cos(.737)-l*sin(.737)
      const r=type<4?.034+rand()**5*(Math.abs(l)>5?.63:.09):type<6?.42+rand()*.8:.14+rand()*.68
      t.position.set(x,elevation(x,z)-.06*r,z)
      t.rotation.y=rand()*PI*2
      t.scale.set(r,type<4?r*.64:r,r)
      t.updateMatrix()
      m.setMatrixAt(i,t.matrix)
    }
    m.castShadow=m.receiveShadow=true
    resources.add(g);resources.add(m);parent.add(m)
  }
}

// Small talus fans near the shoulder and around the feet of the arch.
// Sample the rendered tile triangles, including dune elevation, so that
// clumps neither float nor disappear into the slope.
function floor(tiles,x,z){
  const tile=tiles.find(({userData:{cx,cz}})=>Math.abs(x-cx)<50&&Math.abs(z-cz)<50)
  if(!tile)return elevation(x,z)
  const {cx,cz}=tile.userData,p=tile.geometry.attributes.position
  const stride=Math.sqrt(p.count)
  const u=(x-cx+50)*(stride-1)/100,v=(z-cz+50)*(stride-1)/100
  const i=Math.floor(u)+Math.floor(v)*stride,a=u%1,b=v%1
  const mid=p.getY(i),end=p.getY(i+stride+1)
  return a>b?mid*(1-a)+p.getY(i+1)*(a-b)+end*b:
    mid*(1-b)+p.getY(i+stride)*(b-a)+end*a
}

export function talus(world,stone,foliage,resources,undo){
  const rand=rng(495),t=new T.Object3D()
  const fans=[[],[],[]]
  for(let i=0;i<940;i++){
    const d=i<46?425+rand()*33:rand()*length
    const width=i<46?11+rand()*14:10+rand()**1.5*24
    const center=sample(d,(rand()>.5?1:-1)*width)
    if(basin(center.x,center.z)<1.02||branchDistance({side:width,d})<7)continue
    for(let j=0;j<7;j++){
      const x=center.x+(rand()-.5)*5,z=center.z+(rand()-.5)*4
      const bush=j===0&&rand()<.47
      const r=bush?.22+rand()*.63:j?.047+rand()**3*.25:.27+rand()**2*.79
      t.position.set(x,floor(world.ground.children,x,z)-r*.11,z)
      t.rotation.set(.16*rand(),rand()*PI*2,.24*rand())
      t.scale.set(r,bush?r:r*(.31+.52*rand()),r*(.7+rand()*.69))
      t.updateMatrix()
      fans[bush?2:j?0:1].push(t.matrix.clone())
    }
  }
  for(const [i,items] of fans.entries()){
    const type=[0,2,6][i],g=i===2?plant(type):boulder(type,true)
    const m=new T.InstancedMesh(g,i===2?foliage:stone,items.length)
    m.frustumCulled=false;m.receiveShadow=true
    m.userData={items,type,far:false}
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    world.clusters.push(m);world.props.add(m)
    resources.add(g);resources.add(m)
    undo.push(()=>{world.clusters.pop();m.removeFromParent()})
  }
}
