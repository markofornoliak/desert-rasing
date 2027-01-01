import * as T from 'three'
import {Batch,raw} from '../mesh.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {PI,cos,sin,abs,sample,elevation,length,gates} from '../course.js'
const rust=0x5b3827,bolt=0xa97b4f,steel=0x6d503e
function tower({x,y,z}){
  const b=new Batch()
  // Tank bottom, rolled roof seam, structural feet and gusseted cross-braces.
  for(const v of [5.06,8.94])b.add(new T.TorusGeometry(2.67,.075,6,40).rotateX(-PI/2),rust,x,y+v,z)
  for(const s of [-1,1])for(const t of [-1,1]){
    const X=x+s*2.7,Z=z+t*2.7
    b.box(steel,X,y+.48,Z,.58,.113,.58,.017)
    for(const a of [-1,1])for(const c of [-1,1])b.tube(bolt,[X+.21*a,y+.51,Z+.21*c],[X+.21*a,y+.59,Z+.21*c],.042,.042,undefined,6)
    b.box(rust,x+s*1.73,y+5.025,z+t*1.73,.42,.18,.42,.02)
    b.tube(steel,[X,y+.55,Z],[x+s*1.89,y+4.92,z-t*1.89],.083,.083,undefined,6)
    b.tube(steel,[X,y+.55,Z],[x-s*1.89,y+4.92,z+t*1.89],.073,.073,undefined,6)
  }
  for(const k of [0,1,2,3,4,5,6,7]){
    const a=k*PI/4
    b.box(bolt,x+2.66*cos(a),y+8.94,z+2.66*sin(a),.19,.13,.09,.015,undefined,0,-a)
  }
  // Visible riser flanges sit at the original pipe's two joins.
  for(const v of [1.32,4.78])b.tube(steel,[x+1,y+v,z],[x+1,y+v+.14,z],.27,.27,undefined,12)
  return b.build()
}
function markers(){
  const b=new Batch()
  for(let d=0;d<length;d+=22){
    const t=sample(d),ahead=sample(d+27)
    for(const s of [-1,1]){
      const {x,z,theta}=sample(d,11*s),y=elevation(x,z)
      // Collar stays within the existing wider post foot; cap wraps the
      // orange reflective block without widening the roadside profile.
      b.box(steel,x,y+.287,z,.214,.09,.211)
      b.box(0x9e4220,x,y+1.528,z,.186,.06,.186)
      if(s*sin(ahead.theta-t.theta)<-.25){
        for(const u of [-.9,.9]){
          const X=x+cos(theta)*u,Z=z+sin(theta)*u
          b.box(rust,X,y+.25,Z,.22,.11,.21)
          b.box(steel,X+.075*sin(theta),y+1.39,Z-.075*cos(theta),.19,.34,.11,.016,undefined,0,-theta)
          for(const h of [1.33,1.52])b.tube(bolt,[X+.081*sin(theta),y+h,Z-.081*cos(theta)],[X+.128*sin(theta),y+h,Z-.128*cos(theta)],.045,.045,undefined,6)
        }
        // Three-dimensional folded back frame, behind the existing arrow.
        for(const h of [1.17,2.32])b.box(rust,x+.145*sin(theta),y+h,z-.145*cos(theta),2.29,.075,.09,.01,undefined,0,-theta)
      }
    }
  }
  // Add diagonal gussets behind the actual start banner, between its
  // existing beams; no added object hangs lower over the driving lane.
  const theta=gates[0].theta,c=cos(theta),s=sin(theta)
  const at=(u,h)=>[u*c+.11*s,h,u*s-.11*c]
  for(let u=-11.5;u<11;u+=2.3){
    b.tube(steel,at(u,5.68),at(u+2.3,7.34),.067,.067,undefined,6)
    b.tube(rust,at(u+2.3,5.68),at(u,7.34),.053,.053,undefined,6)
  }
  return b.build()
}
function palms(specs){
  const b=new Batch()
  for(const {x,y,z,h,lean,fronds} of specs){
    const trunk=t=>[x+.75*t*t,y+t*h,z+lean*t]
    for(let i=0;i<16;i++){
      const t=i/16,u=(i+1)/16,r=.23-.08*t
      b.tube(i%2?0x986039:0x754528,trunk(t),trunk(u),r*.98,r*.93,undefined,9)
      b.tube(0x8c6342,trunk(t),trunk(t+.014),r*1.13,r*.99,undefined,9)
    }
    fronds.forEach(({a,r,lift},j)=>{
      const dx=cos(a),dz=sin(a),shade=[0x5c7328,0x849b30,0x355923,0x987825][j%4]
      const at=t=>[x+.75+dx*t*r,y+h+lift*t+sin(PI*t)*1.17,z+lean+dz*t*r]
      const spine=[],faces=[]
      for(let k=0;k<=8;k++){
        const [X,Y,Z]=at(k/8),w=.045*(1-k/9)
        spine.push(X-dz*w,Y,Z+dx*w,X+dz*w,Y,Z-dx*w,X,Y+w,Z)
        if(k)for(let c=0;c<3;c++){const a=(k-1)*3+c,v=(k-1)*3+(c+1)%3;faces.push(a,v,v+3,a,v+3,a+3)}
      }
      b.add(raw(spine,faces),0x76804a)
      // Each leaflet is a curved, creased blade with independent tip.
      // Keep the old frond's extent and baseline number of crowns.
      const pos=[],idx=[]
      for(let k=1;k<=10;k++)for(const s of [-1,1]){
        const t=k/11,width=.68*sin(PI*t)**.54,base=at(t)
        const n=pos.length/3
        for(let l=0;l<=2;l++){
          const v=l/2,reach=s*width*v,along=.49*v,bend=.38*v*v
          const X=base[0]-dz*reach+dx*along,Y=base[1]-.08*v-bend,Z=base[2]+dx*reach+dz*along
          const W=.10*sin(PI*v)**.65
          pos.push(X-dx*W,Y-.043,Z-dz*W,X,Y,Z,X+dx*W,Y-.035,Z+dz*W)
          const m=n+l*3
          if(l)idx.push(m-3,m-2,m,m,m-2,m+1,m-2,m-1,m+1,m+1,m-1,m+2)
        }
      }
      b.add(raw(pos,idx),shade)
    })
  }
  return b.build()
}
// Keep every original triangle and every new triangle; use the actual
// frustum of each render pass (including the mirror and shadow map) to
// reject unrelated static chunks. No new distance limit or visibility rule.
export function patchGeometry(geo,size=64){
  const patches=new Map(),index=geo.index.array,p=geo.attributes.position
  for(let i=0;i<index.length;i+=3){
    const a=index[i],b=index[i+1],c=index[i+2]
    const x=Math.floor((p.getX(a)+p.getX(b)+p.getX(c))/(3*size)),z=Math.floor((p.getZ(a)+p.getZ(b)+p.getZ(c))/(3*size))
    const key=x+'/'+z
    if(!patches.has(key))patches.set(key,[])
    patches.get(key).push(a,b,c)
  }
  return [...patches.values()].map(tris=>{
    const g=new T.BufferGeometry(),remap=new Map(),vertices=[],indices=[]
    for(const i of tris){
      if(!remap.has(i)){remap.set(i,vertices.length);vertices.push(i)}
      indices.push(remap.get(i))
    }
    for(const [key,a] of Object.entries(geo.attributes)){
      const buffer=new a.array.constructor(vertices.length*a.itemSize)
      for(let i=0;i<vertices.length;i++)for(let j=0;j<a.itemSize;j++)buffer[i*a.itemSize+j]=a.array[vertices[i]*a.itemSize+j]
      g.setAttribute(key,new T.BufferAttribute(buffer,a.itemSize,a.normalized))
    }
    g.setIndex(indices);g.computeBoundingSphere()
    return g
  })
}
// Replace only tagged original batches; everything new is attached/disposed
// in the Ultra installation's resource lifetime.
export function refineProps(world,geometry,resources,undo){
  for(const mesh of [...world.props.children]){
    const {ultraTower,ultraMarkers,ultraPalms}=mesh.userData
    if(ultraTower){
      const detail=tower(ultraTower),combined=mergeGeometries([mesh.geometry,detail])
      detail.dispose();if(!combined)throw Error('Ultra tower attributes differ')
      geometry(mesh,combined);continue
    }
    const detail=ultraPalms?.length?palms(ultraPalms):ultraMarkers?markers():null
    if(!detail)continue
    const combined=ultraMarkers?mergeGeometries([mesh.geometry,detail]):detail
    if(!combined)throw Error('Ultra prop attributes differ')
    if(combined!==detail)detail.dispose()
    const patches=patchGeometry(combined)
    combined.dispose()
    const group=new T.Group();group.name='Ultra static prop cells'
    const old=mesh.visible;mesh.visible=false
    world.props.add(group)
    undo.push(()=>{group.removeFromParent();mesh.visible=old})
    for(const geo of patches){
      const part=new T.Mesh(geo,mesh.material)
      part.castShadow=mesh.castShadow;part.receiveShadow=mesh.receiveShadow
      part.renderOrder=mesh.renderOrder;group.add(part);resources.add(geo)
    }
  }
}
