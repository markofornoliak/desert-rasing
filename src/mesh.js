import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
export const V=(...a)=>new T.Vector3(...a)
export const color=x=>new T.Color(x)
export function canvasMap(w,h,draw){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  draw(c.getContext('2d'),w,h)
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}
export function quad(group,map,w,h,x,y,z,ry=0,rx=0){
  const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,alphaTest:.02,depthWrite:false,side:T.DoubleSide}))
  m.position.set(x,y,z);m.rotation.set(rx,ry,0,'YXZ');group.add(m)
  return m
}
export function raw(pos,index,detail){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  if(detail)g.setAttribute('detail',new T.Float32BufferAttribute(detail,2))
  g.setIndex(index);g.computeVertexNormals()
  return g
}
// Pack static shapes into one draw. Per-vertex finish stores metal, roughness and emission.
export class Batch{
  parts=[]
  add(geo,col,x=0,y=0,z=0,finish=[.05,.72,0],rx=0,ry=0,rz=0){
    if(geo.index)geo=geo.toNonIndexed()
    geo.deleteAttribute('uv')
    const n=geo.attributes.position.count,C=color(col)
    const rgb=new Float32Array(n*3),pbr=new Float32Array(n*3)
    for(let i=0;i<n;i++){C.toArray(rgb,i*3);pbr.set(finish,i*3)}
    geo.setAttribute('color',new T.BufferAttribute(rgb,3))
    geo.setAttribute('finish',new T.BufferAttribute(pbr,3))
    if(rx||ry||rz)geo.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz,'YXZ')))
    geo.translate(x,y,z);this.parts.push(geo)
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
