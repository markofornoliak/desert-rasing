import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
export const V=(...a)=>new T.Vector3(...a)
export const color=x=>new T.Color(x)
// Decode bundled images directly. This avoids canvas-to-texture transfer on
// Safari and keeps the plate, pennant and gate lettering identical across OSes.
const maps={}
export async function loadDecals(){
  const {default:assets}=await import('./decals.json')
  document.documentElement.style.setProperty('--grain','url('+assets.grain+')')
  const loader=new T.TextureLoader()
  await Promise.all(Object.entries(assets).map(async([name,src])=>{
    if(name==='grain')return
    const map=await loader.loadAsync(src)
    map.colorSpace=T.SRGBColorSpace
    map.anisotropy=4
    maps[name]=map
  }))
}
export const decal=name=>maps[name]
export function quad(group,map,w,h,x,y,z,ry=0,rx=0){
  const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,alphaTest:.02,depthWrite:false,side:T.DoubleSide}))
  // A single flat card has no overlapping front and rear surfaces.
  m.material.forceSinglePass=true
  m.position.set(x,y,z);m.rotation.set(rx,ry,0,'YXZ');group.add(m)
  return m
}
// The maximum signed distance of a flat ellipse from a frustum plane is
// the distance of its center plus the support radius along that plane normal.
export function seesPond(frustum,center,rx,rz){
  for(const plane of frustum.planes){
    const d=plane.distanceToPoint(center)+.025
    if(d>=0)continue
    const a=rx*plane.normal.x,b=rz*plane.normal.z
    if(d*d>a*a+b*b)return false
  }
  return true
}
export function raw(pos,index,detail){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  if(detail)g.setAttribute('detail',new T.Float32BufferAttribute(detail,2))
  g.setIndex(index);g.computeVertexNormals()
  return g
}
// Pack static shapes into one draw. Per-vertex finish stores metal, roughness and emission.
const rounded={}
export class Batch{
  parts=[]
  add(geo,col,x=0,y=0,z=0,finish=[.05,.72,0],rx=0,ry=0,rz=0){
    // Preserve shared vertices in the final batch. RoundedBoxGeometry expands a
    // regular box topology. Reuse its exact face-local indices after beveling.
    geo.deleteAttribute('uv')
    if(!geo.index&&geo.type==='RoundedBoxGeometry'){
      const segments=geo.parameters.segments*2+1
      const ref=rounded[segments]??=new T.BoxGeometry(1,1,1,segments,segments,segments)
      if(ref.index.count!==geo.attributes.position.count)throw Error('Bevel topology changed')
      for(const name of ['position','normal']){
        const attr=geo.attributes[name],xyz=new T.BufferAttribute(new Float32Array(ref.attributes.position.count*3),3)
        for(let i=0;i<attr.count;i++)xyz.copyAt(ref.index.getX(i),attr,i)
        geo.setAttribute(name,xyz)
      }
      geo.setIndex(ref.index)
    }
    if(!geo.index)geo.setIndex(Array.from({length:geo.attributes.position.count},(_,i)=>i))
    const n=geo.attributes.position.count,C=color(col)
    const rgb=new Float32Array(n*3),pbr=new Float32Array(n*3)
    for(let i=0;i<n;i++){C.toArray(rgb,i*3);pbr.set(finish,i*3)}
    geo.setAttribute('color',new T.BufferAttribute(rgb,3))
    geo.setAttribute('finish',new T.BufferAttribute(pbr,3))
    if(rx||ry||rz)geo.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz,'YXZ')))
    if(x||y||z)geo.translate(x,y,z)
    this.parts.push(geo)
    return this
  }
  box(col,x,y,z,w,h,d,r=0,finish,rx,ry,rz){
    return this.add(r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),col,x,y,z,finish,rx,ry,rz)
  }
  tube(col,a,b,r1,r2=r1,finish,seg=10){
    const from=V(...a),to=V(...b),dir=to.clone().sub(from),mid=from.lerp(to,.5)
    let geo=new T.CylinderGeometry(r2,r1,dir.length(),seg)
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),dir.normalize()))
    return this.add(geo,col,mid.x,mid.y,mid.z,finish)
  }
  build(){
    const geo=mergeGeometries(this.parts)
    this.parts=[]
    return geo
  }
  mesh(group,material,shadow=true){
    const m=new T.Mesh(this.build(),material)
    m.castShadow=shadow;m.receiveShadow=true;group.add(m)
    return m
  }
}
