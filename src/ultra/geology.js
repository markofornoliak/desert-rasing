import * as T from 'three'
import {createNoise2D} from 'simplex-noise'
import {raw} from '../mesh.js'
import {rng,smooth,elevation} from '../course.js'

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
    const scale=far?.29+.71*smooth(0,20,y):smooth(1.2,17,y-elevation(x,z))
    const section=noise(.073*x+.004*y,.073*z)
    const joint=Math.abs(noise(.21*x,.19*z+.012*y))
    const flute=1-smooth(.02,.23,joint)
    const shelf=noise(.24*bed,.019*z+.014*x)
    const flake=noise(.39*x+.21*y,.36*z+.27*y)
    // Oblique strata alternate a shallow projecting lip with an
    // undercut. Continuous across shared edges; the original foot and
    // road collision ring are untouched. Large joints taper into the rock.
    const bedding=bed*.27+.43*noise(x*.047,z*.051)
    const phase=bedding-Math.floor(bedding)
    const ledge=smooth(.08,.31,phase)*(1-smooth(.57,.74,phase))
    const under=smooth(.72,.86,phase)*(1-smooth(.91,1,phase))
    const cut=scale*(far?1.64*section-1.09*flute+.68*shelf+.34*flake:
      1.55*section-1.25*flute+.64*shelf+.31*flake+(.78+1.12*smooth(-.55,.65,section))*ledge-1.10*under-.28)
    p.setXYZ(i,x+normal.getX(i)*cut,y+scale*(.24*flake+.43*section),z+normal.getZ(i)*cut)
    detail.setX(i,detail.getX(i)*(.94+.13*shelf-.21*flute+(far?0:-.16*under+.08*ledge)))
  }
  result.computeVertexNormals()
  return result
}

// Rounded fracture planes and sheared bedding, at successively finer
// tessellation for larger stones. Use object coordinates to keep seams shut.
export function boulder(type,far){
  if(type<2){
    const g=new T.IcosahedronGeometry(1,1)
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
  // Large roadside blocks: individual sloping sedimentary shelves. The
  // same outer extent, compact convex foot and truncated top as before.
  // Use explicit layer rings instead of repeatedly subdividing a sphere.
  const sides=far?7:type===2?14:18,p=[],idx=[]
  const profile=[[-.88,.47],[-.67,.88],[-.28,.985],[-.21,.89],[-.15,1],
    [.24,.91],[.32,.81],[.39,.89],[.72,.71],[.82,.38]]
  const rows=far?[0,1,2,4,7,9].map(i=>profile[i]):profile
  for(let j=0;j<rows.length;j++){
    const [y,r]=rows[j]
    for(let i=0;i<sides;i++){
      const a=i*Math.PI*2/sides,x=Math.cos(a),z=Math.sin(a)
      const shape=1+.18*noise(x*2.7+type,z*2.1)+.09*noise(x*5.7,z*5.7+type)
      const chip=.075*noise(x*8+type,z*8+y*1.6)
      p.push(x*(r*shape+chip)+.17*y,y+.12*z-.17*x+.044*noise(x*3+y*1.5,z*3),z*(r*shape+chip))
      if(j){const k=(j-1)*sides+i,l=(j-1)*sides+(i+1)%sides
        idx.push(k,k+sides,l+sides,k,l+sides,l)}
    }
  }
  const last=(rows.length-1)*sides
  for(let i=1;i<sides-1;i++)idx.push(0,i,i+1,last,last+i+1,last+i)
  return raw(p,idx)
}
