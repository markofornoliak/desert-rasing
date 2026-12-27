import * as T from 'three'
import {createNoise2D} from 'simplex-noise'
import {raw} from '../mesh.js'
import {rng,smooth} from '../course.js'

const noise=createNoise2D(rng(371))
// Work on the actual course meshes. Sharing the new midpoint on both
// faces avoids opening cracks between the shadow and visible geometry.
function divide(mesh){
  const pos=Array.from(mesh.attributes.position.array)
  const detail=Array.from(mesh.attributes.detail.array)
  const triangles=[],edges=new Map(),index=mesh.index.array
  const stride=pos.length/3
  function split(a,b){
    const key=Math.min(a,b)*stride+Math.max(a,b)
    if(edges.has(key))return edges.get(key)
    const v=pos.length/3
    for(let i=0;i<3;i++)pos.push((pos[a*3+i]+pos[b*3+i])*.5)
    for(let i=0;i<2;i++)detail.push((detail[a*2+i]+detail[b*2+i])*.5)
    edges.set(key,v)
    return v
  }
  for(let i=0;i<index.length;i+=3){
    const a=index[i],b=index[i+1],c=index[i+2]
    const ab=split(a,b),bc=split(b,c),ca=split(c,a)
    triangles.push(a,ab,ca,ab,b,bc,ca,bc,c,ab,bc,ca)
  }
  return raw(pos,triangles,detail)
}

export function erode(mesh){
  mesh.computeBoundingSphere()
  const center=mesh.boundingSphere.center
  // Leave the distant ring coarse and keep the high frequency detail
  // concentrated on the receding walls of the canyon and the arch.
  const far=Math.hypot(center.x-209,center.z)>510
  const result=far?mesh.clone():divide(mesh)
  const {position:p,normal,detail}=result.attributes
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const bed=y+.016*z+1.6*noise(.021*x,.021*z)
    const scale=.29+.71*smooth(0,20,y)
    const section=noise(.073*x+.004*y,.073*z)
    const joint=Math.abs(noise(.21*x,.19*z+.012*y))
    const flute=1-smooth(.02,.23,joint)
    const shelf=noise(.24*bed,.019*z+.014*x)
    const flake=noise(.39*x+.21*y,.36*z+.27*y)
    const cut=scale*(1.64*section-1.09*flute+.68*shelf+.34*flake)
    p.setXYZ(i,x+normal.getX(i)*cut,y+scale*(.24*flake+.43*section),z+normal.getZ(i)*cut)
    detail.setX(i,detail.getX(i)*(.94+.13*shelf-.21*flute))
  }
  result.computeVertexNormals()
  return result
}

// Rounded fracture planes and sheared bedding, at successively finer
// tessellation for larger stones. Use object coordinates to keep seams shut.
export function boulder(type,far){
  const g=new T.IcosahedronGeometry(1,far?1:[1,1,4,5][type])
  const p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const r=1+.22*noise(x*1.6+type,z*1.8+y*.74)+.061*noise(x*7+y*5,z*7)
    const ledge=.81+.12*z-.21*x+.047*noise(4*x,3*z)
    const chip=.12*Math.exp(-52*(y+.17*x-.19*z)**2)
    p.setXYZ(i,x*(r-chip)+y*.22,Math.min(ledge,y*r),z*(r-chip))
  }
  g.computeVertexNormals()
  return g
}
