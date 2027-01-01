// Hero #07 only. Static construction is generated once; every moving part
// uses the existing steer, stroke, squat and spin state (never alters Race).
import * as T from 'three'
import {Batch,raw} from './mesh.js'
import {contacts,tireOffset} from './race.js'

const pi=Math.PI,paint=[.47,.24,0],metal=[.65,.32,0],alloy=[.91,.192,0],rubber=[.03,.86,0]
const steel=0x8e867b,chrome=0xefe9d7,iron=0x4c4947,black=0x171719
const mix=(a,b,t)=>a+(b-a)*t
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))

// Bounded cubic interpolation of the existing corner-cut sections. Refine
// only where the physical chord error exceeds the tier's tolerance. A
// monotone limiter retains the original cross-section envelope.
export function adaptiveRows(rows,tier=0){
  const cut=[rows[0]]
  for(let i=1;i<rows.length;i++)for(const t of [.19,.81])cut.push(rows[i-1].map((v,k)=>mix(v,rows[i][k],t)))
  cut.push(rows.at(-1))
  const error=[.007,.0035,.0018][tier],output=[cut[0]]
  for(let i=0;i<cut.length-1;i++){
    const a=cut[i],b=cut[i+1],before=cut[Math.max(0,i-1)],after=cut[Math.min(cut.length-1,i+2)]
    const h=b[0]-a[0]
    const point=t=>a.map((v,k)=>{
      if(k===0)return mix(v,b[k],t)
      const delta=b[k]-v
      if(Math.abs(delta)<1e-10)return v
      const d0=(b[k]-before[k])*h/(b[0]-before[0]),d1=(after[k]-v)*h/(after[0]-a[0])
      const limit=d=>Math.sign(d)===Math.sign(delta)?Math.sign(delta)*Math.min(Math.abs(d),3*Math.abs(delta)):0
      const t2=t*t,t3=t2*t
      return clamp((2*t3-3*t2+1)*v+(t3-2*t2+t)*limit(d0)+(-2*t3+3*t2)*b[k]+(t3-t2)*limit(d1),Math.min(v,b[k]),Math.max(v,b[k]))
    })
    function refine(t0,p0,t1,p1,depth){
      const t=(t0+t1)*.5,p=point(t)
      const e=Math.max(...p.slice(1).map((v,k)=>Math.abs(v-(p0[k+1]+p1[k+1])*.5)))
      if(e>error&&depth<3){refine(t0,p0,t,p,depth+1);refine(t,p,t1,p1,depth+1)}
      else output.push(p1)
    }
    refine(0,a,1,b,0)
  }
  return output
}
// Angle-weighted normals on the continuous panel shell avoid the long,
// narrow quads dominating short bevels. Caps have their own face vertices.
export function weightedNormals(g){
  const p=g.attributes.position,a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),u=new T.Vector3(),v=new T.Vector3(),n=new T.Vector3(),sum=new Float64Array(p.count*3)
  function corner(i,j,k,w){
    u.fromBufferAttribute(p,j).sub(a.fromBufferAttribute(p,i));v.fromBufferAttribute(p,k).sub(a)
    const crossLength=Math.hypot(u.y*v.z-u.z*v.y,u.z*v.x-u.x*v.z,u.x*v.y-u.y*v.x)
    const angle=Math.atan2(crossLength,u.dot(v))*w
    sum[i*3]+=n.x*angle;sum[i*3+1]+=n.y*angle;sum[i*3+2]+=n.z*angle
  }
  for(let j=0;j<g.index.count;j+=3){
    const i=g.index.getX(j),k=g.index.getX(j+1),l=g.index.getX(j+2)
    a.fromBufferAttribute(p,i);b.fromBufferAttribute(p,k);c.fromBufferAttribute(p,l)
    n.crossVectors(b.sub(a),c.sub(a));const area=n.length()
    if(area<1e-10)continue
    n.divideScalar(area);const weight=Math.sqrt(area)
    corner(i,k,l,weight);corner(k,l,i,weight);corner(l,i,k,weight)
  }
  const out=new Float32Array(p.count*3)
  for(let i=0;i<p.count;i++){n.fromArray(sum,i*3);if(n.lengthSq()>1e-14)n.normalize();else n.fromBufferAttribute(g.attributes.normal,i);n.toArray(out,i*3)}
  g.setAttribute('normal',new T.BufferAttribute(out,3));return g
}
export function heroShell(rows,tier){
  rows=adaptiveRows(rows,tier)
  const pos=[],idx=[];let n
  for(const [z,w,b,t,r=.08] of rows){
    const R=Math.min(r,(t-b)*.47)
    const ring=[[-w+R,b],[w-R,b],[w-R*.24,b+R*.24],[w,b+R],[w,t-R],[w-R*.26,t-R*.22],[w-R,t],[w*.66,t+.023],[0,t+.031],[-w*.66,t+.023],[-w+R,t],[-w+R*.26,t-R*.22],[-w,t-R],[-w,b+R],[-w+R*.24,b+R*.24]]
    for(let i=0;i<ring.length;i++){const a=ring[i],q=ring[(i+1)%ring.length];for(const f of [.13,.87])pos.push(mix(a[0],q[0],f),mix(a[1],q[1],f),z)}
    n=ring.length*2
  }
  for(let j=0;j<rows.length-1;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n;idx.push(a,b,b+n,a,b+n,a+n)}
  // Split end caps from shoulder normals. The profile and silhouette remain
  // the existing section; no enlargement or change to physics.
  const last=n*(rows.length-1)
  for(const [start,reverse] of [[0,true],[last,false]]){
    const cap=pos.length/3
    for(let i=0;i<n;i++)pos.push(...pos.slice((start+i)*3,(start+i+1)*3))
    for(let i=1;i<n-1;i++)idx.push(cap,cap+(reverse?i+1:i),cap+(reverse?i:i+1))
  }
  return weightedNormals(raw(pos,idx))
}
// A real folded constant-cross-section component; each panel has its own
// hard edge normal. Used for louver blades and rear grille fins.
function prism(profile,length,axis){
  const pos=[],idx=[],points=profile.map(([u,v])=>axis==='x'?[0,u,v]:axis==='y'?[u,0,v]:[u,v,0])
  const p=(j,s)=>{let q=[...points[j]];q[axis==='x'?0:axis==='y'?1:2]=s*length*.5;return q}
  const face=(a,b,c,d)=>{let i=pos.length/3;pos.push(...a,...b,...c,...d);idx.push(i,i+1,i+2,i,i+2,i+3)}
  for(let j=0;j<points.length;j++){let k=(j+1)%points.length;face(p(j,-1),p(k,-1),p(k,1),p(j,1))}
  const sideCount=idx.length,caps=T.ShapeUtils.triangulateShape(profile.map(([u,v])=>new T.Vector2(u,v)),[])
  for(const s of [-1,1]){const i=pos.length/3;for(let j=0;j<points.length;j++)pos.push(...p(j,s));for(const [a,b,c] of caps)idx.push(i+a,i+(s<0?c:b),i+(s<0?b:c))}
  const g=raw(pos,idx)
  // Faces are convex; verify outward winding on first side relative to center.
  g.computeBoundingBox();const center=g.boundingBox.getCenter(new T.Vector3()),a=new T.Vector3(),b=new T.Vector3()
  a.fromBufferAttribute(g.attributes.position,0).add(new T.Vector3().fromBufferAttribute(g.attributes.position,1)).add(new T.Vector3().fromBufferAttribute(g.attributes.position,2)).multiplyScalar(1/3).sub(center)
  b.fromBufferAttribute(g.attributes.normal,0)
  if(a.dot(b)<0)for(let i=0;i<sideCount;i+=3)[idx[i+1],idx[i+2]]=[idx[i+2],idx[i+1]]
  const c=new T.Vector3(),u=new T.Vector3(),v=new T.Vector3(),component=axis==='x'?'x':axis==='y'?'y':'z'
  for(let i=sideCount;i<idx.length;i+=3){
    a.fromArray(pos,idx[i]*3);b.fromArray(pos,idx[i+1]*3);c.fromArray(pos,idx[i+2]*3)
    u.subVectors(b,a);v.subVectors(c,a);u.cross(v)
    if(u[component]*a[component]<0)[idx[i+1],idx[i+2]]=[idx[i+2],idx[i+1]]
  }
  g.setIndex(idx);g.computeVertexNormals();return g
}
export function heroLouver(b,y,z,w,tier){
  // The wide dark blade has a turned lower lip and a separate satin edge;
  // no stacked boxes on the glass. Both profiles stay within the old slat.
  const wing=prism([[-.015,-.072],[.010,-.072],[.018,-.054],[.018,.056],[.012,.072],[-.016,.072],[-.020,.046]],w,'x').rotateX(.085)
  b.add(wing,0x25272a,0,y,z,metal)
  const edge=prism([[-.009,-.014],[.009,-.014],[.012,.004],[.006,.016],[-.008,.016]],w+.002,'x').rotateX(.085)
  b.add(edge,tier===0?0xc0b9a7:0xbdb6a9,0,y+.016,z+.068,[.78,.40,0])
}
// The sill is a single rolled steel section with a narrow non-coplanar
// stainless return. It replaces three overlapping rocker treatments on 07.
export function heroRocker(b,s,tier){
  const profile=[[-.05,-.041],[.031,-.052],[.050,-.037],[.050,.032],[.034,.051],[-.045,.051],[-.050,.035]].map(([x,y])=>[s*x,y])
  b.add(prism(profile,1.66,'z'),0x292a2b,s*1.08,.55,0,metal)
  b.box(steel,s*1.135,.579,0,.014,.026,1.55,0,[.72,.44,0])
  if(tier>0)for(const z of [-.69,.69])b.box(iron,s*1.142,.552,z,.015,.037,.060,0,metal)
}
export function heroBumper(b,tier){
  // Molded chrome face with a return above/below the dark original belt.
  // The maximum height and depth are the same as the earlier bumper.
  const profile=[[-.092,-.069],[-.077,-.089],[.066,-.089],[.092,-.064],[.091,.058],[.069,.082],[.030,.085],[.005,.074],[-.039,.085],[-.071,.078],[-.092,.054]]
  b.add(prism(profile,2.129,'x'),chrome,0,.68,2.398,[.86,.30,0])
}
export function heroGrilleFin(b,C,x,y,z,tier){
  const shape=prism([[-.013,-.019],[.005,-.019],[.014,-.006],[.011,.020],[-.010,.020]],.244,'y')
  b.add(shape,C,x,y,z,paint)

}
const bolt=(b,x,y,z,r=.013,dir=1)=>b.tube(steel,[x,y,z],[x,y,z+dir*.014],r,r*.87,alloy,6)
// Hero body details are in the same indexed batch and existing paint/dent
// shader as the original body. Keep number, original grille and pipes open.
export function heroDetails(b,C,tier,pipes,compact=false){
  const high=tier>0,ultra=tier===2
  // Layered rear grille surround, visible from chase. Preserve number plate.
  if(!ultra)for(const y of [.786,1.052])b.box(steel,0,y,2.447,1.155,.023,.023,high?.004:0,alloy)
  for(const s of [-1,1]){
    if(!ultra){b.box(black,s*.576,.921,2.416,.028,.245,.031,0,rubber);b.box(steel,s*.573,.919,2.447,.018,.247,.025,.004,metal)}
    // Stamped bumper mounting recesses below the lamp; no new outline.
    if(!ultra)b.box(iron,s*.41,.685,2.486,.166,.095,.020,high?.008:0,metal)
    if(!compact)for(const dx of [-.055,.055])bolt(b,s*.41+dx,.685,2.499,.016)
    b.box(0x302728,s*.83,.676,2.481,.088,.054,.022,.005,rubber)
    // Upper lamp housing clips and visible rear panel edge.
    if(!ultra&&!compact)for(const a of [0,pi/2,pi,pi*1.5]){
      const x=s*.797+.188*Math.cos(a),y=.931+.188*Math.sin(a)
      bolt(b,x,y,2.430,.009)
    }
    if(!high){
      b.tube(black,[s*.929,1.169,-1.055],[s*.929,1.169,.89],.009,.009,rubber,8)
      b.box(steel,s*1.106,1.053,.473,.020,.040,.188,.005,alloy)
    }
    if(high){
      b.box(black,s*1.107,1.022,.477,.015,.022,.172,0,rubber)
      b.box(steel,s*.94,1.19,-1.083,.062,.032,.107,.005,metal)
      for(const z of [-.8,.72])b.box(steel,s*1.042,.475,z,.096,.045,.128,.004,metal)
    }
    if(ultra){
      // Small support brackets, underbody rail and exhaust heat-seal bolts.
      for(const z of [-1.23,1.23])b.box(steel,s*.60,.405,z,.20,.045,.19,.006,metal)
      b.box(iron,s*.49,.417,1.13,.14,.08,.41,.012,metal)
    }
  }
  // The compact screen-space mesh retains every visible macro panel,
  // lamp, sill, hub and existing driver silhouette. Only the small extra
  // cockpit and fastener surfaces are omitted far from the camera.
  if(compact)return
  // Instrument pod and three-spoke wheel on the existing driver side.
  // Console sits behind the dashboard, inside glazing/cage and below roof.
  b.box(black,.56,1.228,-.753,.35,.103,.124,high?.014:0,rubber,-.12)
  for(const [x,r] of [[.49,.045],[.62,.055]]){
    b.tube(steel,[x,1.267,-.678],[x,1.267,-.656],r,r,metal,high?16:10)
    b.tube(0x18202b,[x,1.267,-.655],[x,1.267,-.651],r*.87,r*.87,rubber,high?16:10)
    b.box(0xe4cc9d,x+.012,1.268,-.647,.004,.036,.004,0,metal,0,0,-.7)
    if(high)for(let k=0;k<6;k++){let a=pi*.2+k*pi*.30;b.box(0xe0d4ae,x+r*.68*Math.cos(a),1.267+r*.68*Math.sin(a),-.647,.003,.009,.003,0,metal,0,0,a-pi/2)}
  }
  b.tube(steel,[.56,1.266,-.695],[.56,1.266,-.624],.034,.041,metal,10)
  for(const a of [pi*.12,pi*.82,pi*1.50])b.tube(steel,[.56+.023*Math.cos(a),1.266+.023*Math.sin(a)*Math.cos(.36),-.639-.023*Math.sin(a)*Math.sin(.36)],[.56+.136*Math.cos(a),1.266+.136*Math.sin(a)*Math.cos(.36),-.639-.136*Math.sin(a)*Math.sin(.36)],.018,.012,metal,6)
  b.box(black,.56,1.266,-.615,.072,.054,.027,high?.008:0,rubber)
  b.box(black,0,1.223,-.32,.19,.11,.44,high?.022:0,rubber)
  b.tube(steel,[0,1.26,-.23],[.02,1.375,-.26],.012,.012,metal,8)
  b.add(new T.SphereGeometry(.032,10,6),black,.02,1.38,-.26,rubber)
  // Passenger head restraint and harness fasteners, no driver duplication.
  b.box(black,-.455,1.53,.17,.22,.174,.095,high?.024:0,rubber)
  for(const x of [.455,.665]){
    b.box(steel,x,1.24,-.39,.048,.036,.023,.004,metal)
    if(high)b.box(0xf0c7a2,x,1.247,-.373,.030,.013,.006,0,metal)
  }
  if(high){
    for(const x of [-.63,-.28])b.box(0x383538,x,1.29,.11,.073,.29,.12,.021,rubber)
    for(const s of [-1,1])b.box(steel,s*.65,1.225,-.87,.14,.028,.06,.005,metal)
  }
  if(ultra)for(const {x,y,z} of pipes){
    // Clamp below existing tip, clear of the shared exhaust origin.
    b.add(new T.TorusGeometry(.117,.012,5,16).rotateX(0),steel,x,y,z-.19,metal)
    bolt(b,x,y+.125,z-.196,.011)
  }
}

// Lower presets: shared meshes for 07 only. Rigid housing and knuckle do not
// scale with wheel stroke; the spring stretches between the actual seats.
let springGeo,springMat,gearParts
export function heroSpring(root){
  if(!springGeo){
    const b=new Batch(),pts=[]
    for(let i=0;i<=48;i++){const t=i/48,a=t*pi*14;pts.push(new T.Vector3(.08*Math.cos(a),.053+.354*t,.08*Math.sin(a)))}
    b.add(new T.TubeGeometry(new T.CatmullRomCurve3(pts),48,.014,5,false),0xe08b28,0,0,0,metal)
    b.tube(chrome,[0,0,0],[0,.46,0],.027,.027,alloy,8)
    for(const y of [.028,.415])b.tube(iron,[0,y,0],[0,y+.024,0],.092,.092,metal,10)
    springGeo=b.build();springMat=new T.MeshStandardMaterial({vertexColors:true,metalness:.55,roughness:.36})
  }
  const p=new T.InstancedMesh(springGeo,springMat,4);p.instanceMatrix.setUsage(T.DynamicDrawUsage);p.boundingSphere=new T.Sphere(new T.Vector3(0,.8,0),3.2);root.add(p);return p
}
function baseParts(){
  if(gearParts)return gearParts
  const arm=new Batch(),hub=new Batch(),shell=new Batch()
  arm.tube(0x66615b,[0,0,0],[0,.85,0],.036,.025,metal,8)
  arm.tube(chrome,[0,.78,0],[0,1,0],.022,.022,alloy,8)
  for(const y of [.035,.965])arm.tube(iron,[0,y-.045,0],[0,y+.045,0],.053,.053,metal,8)
  hub.tube(iron,[-.215,-.085,0],[-.215,.099,0],.061,.055,metal,8)
  hub.tube(steel,[-.215,0,0],[.075,0,0],.065,.047,metal,8)
  for(const z of [-.12,.12])hub.tube(steel,[-.215,.035,0],[-.215,.035,z],.04,.034,metal,8)
  hub.box(iron,-.027,.215,0,.384,.028,.064,0,metal)
  hub.tube(iron,[-.215,.078,0],[-.215,.206,0],.032,.023,metal,8)
  for(const x of [.109,.171])hub.box(0xc46b28,x,.175,0,.029,.065,.115,0,metal)
  hub.box(0xd18743,.140,.211,0,.088,.033,.116,.005,metal)
  shell.tube(iron,[0,.016,0],[0,.163,0],.047,.047,metal,10)
  shell.tube(steel,[0,.147,0],[0,.184,0],.052,.035,metal,10)
  for(const y of [.04,.073,.106])shell.tube(steel,[0,y,0],[0,y+.012,0],.052,.052,metal,8)
  return gearParts={arms:arm.build(),knuckles:hub.build(),housing:shell.build(),material:new T.MeshStandardMaterial({vertexColors:true,metalness:.59,roughness:.34})}
}
export function heroRunningGear(root,spring){
  const parts=baseParts(),group=new T.Group();group.name='07 road running gear';root.add(group)
  const make=(g,count,name)=>{const p=new T.InstancedMesh(g,parts.material,count);p.name=name;p.instanceMatrix.setUsage(T.DynamicDrawUsage);p.boundingSphere=new T.Sphere(new T.Vector3(0,.8,0),3.2);group.add(p);p.receiveShadow=true;p.renderOrder=-1;return p}
  const arms=make(parts.arms,24,'07 road links'),hub=make(parts.knuckles,4,'07 road knuckles'),housing=make(parts.housing,4,'07 rigid damper housing')
  const a=new T.Vector3(),b=new T.Vector3(),v=new T.Vector3(),offset=new T.Vector3(),pitch=new T.Vector3(1,0,0),axis=new T.Vector3(0,1,0),o=new T.Object3D()
  function rod(part,i,start,end,nominal=1,radial=1,rigid=false){v.subVectors(end,start);o.position.copy(start);o.scale.set(radial,rigid?1:v.length()/nominal,radial);o.quaternion.setFromUnitVectors(axis,v.normalize());o.updateMatrix();part.setMatrixAt(i,o.matrix)}
  const last=new Float64Array(6).fill(NaN)
  return {group,show(on){group.visible=on;spring.visible=on},update(c,bodyPitch){
    if(!group.visible)return
    // Parked and pause frames reuse the already uploaded static pose. Real
    // suspension or steer changes invalidate it, without scanning geometry.
    if(last[0]===bodyPitch&&last[1]===c.steer&&last[2]===c.wheel[0]&&last[3]===c.wheel[1]&&last[4]===c.wheel[2]&&last[5]===c.wheel[3])return
    last[0]=bodyPitch;last[1]=c.steer
    for(let i=0;i<4;i++)last[i+2]=c.wheel[i]
    for(let i=0;i<4;i++){
      const [side,z]=contacts[i],wheelY=.585+c.wheel[i],yaw=i<2?-c.steer*.421:0
      o.position.set(side*tireOffset,wheelY,z);o.scale.set(1,1,1);o.rotation.set(0,yaw+(side<0?pi:0),0);o.updateMatrix();hub.setMatrixAt(i,o.matrix)
      for(let j=0;j<6;j++){
        const upper=j===2||j===3,az=j===4?-.24:j===5?0:(j%2?1:-1)*.34
        a.set(side*(j===5?.22:upper?.53:.39),j===5?.56:upper?.68:j===4?.61:.433,z+az).applyAxisAngle(pitch,bodyPitch)
        offset.set(-side*.215,upper?.099:j===4?.035:j===5?0:-.085,j===4?.12:0).applyAxisAngle(axis,yaw)
        b.set(side*tireOffset+offset.x,wheelY+offset.y,z+offset.z)
        rod(arms,i*6+j,a,b,1,j===5?1.22:1)
      }
      a.set(side*.39,.433,z).applyAxisAngle(pitch,bodyPitch)
      offset.set(-side*.215,-.085,0).applyAxisAngle(axis,yaw)
      b.set(side*tireOffset+offset.x,wheelY+offset.y,z+offset.z);a.lerp(b,.89)
      b.set(side*.744,.917,z).applyAxisAngle(pitch,bodyPitch)
      rod(spring,i,a,b,.46);rod(housing,i,a,b,1,1,true)
    }
    arms.instanceMatrix.needsUpdate=hub.instanceMatrix.needsUpdate=housing.instanceMatrix.needsUpdate=spring.instanceMatrix.needsUpdate=true
  }}
}
