import * as T from 'three'
import {smooth,rng,clamp} from './course.js'

// Animate the original instance in all batches with one shared transform.
// Loose ribs are drawn together. Their analytic paths use the race clock.
export function breakage(group){
  const axis=new T.Vector3(),rot=new T.Matrix4(),fall=new T.Matrix4()
  const chip=new T.Object3D()
  const bits=new T.InstancedMesh(new T.DodecahedronGeometry(1),new T.MeshLambertMaterial({color:0x92ad37}),16*8)
  bits.frustumCulled=false;bits.visible=false
  group.add(bits)
  return {
    bend(obj,hit,time){
      const {plant:p,dx,dz,power}=hit,t=time-hit.time
      const angle=Math.min(1.54,.22*smooth(0,.085,t)+1.32*smooth(.06,.57-.29*power,t))
      const slide=power*Math.min(1,t*1.8)**2*1.75
      const sink=smooth(.68,1.3,t)*p.h*.42
      rot.makeRotationAxis(axis.set(dz,0,-dx),angle)
      fall.copy(obj).setPosition(0,0,0).premultiply(rot)
      // Flex before the stem tears free. The cut end only lifts after
      // the initial bend, avoiding a vertical pop on first contact.
      const bend=(.065+power*.09)*Math.sin(Math.PI*clamp(t/.155))
      fall.elements[4]+=dx*bend*obj.elements[5]
      fall.elements[6]+=dz*bend*obj.elements[5]
      const base=obj.elements[13]+smooth(.06,.17,t)*(p.y+.13-obj.elements[13])
      fall.setPosition(p.x+dx*slide,base-sink+.38*power*Math.sin(Math.min(1,t*2)*Math.PI),p.z+dz*slide)
      return fall
    },
    update(breaks,time){
      let n=0
      for(const [id,hit] of breaks.active){
        const {plant:p,power,dx,dz}=hit,t=time-hit.time
        if(t>=1.3){breaks.active.delete(id);continue}
        const random=rng(493+id)
        for(let i=0;i<4+4*power;i++){
          const side=(random()-.5)*(3+power*9),speed=random()*(3+power*10)
          const h=p.h*(.16+.42*random())+t*(1+random()*power*5-6*t)
          const size=(.07+.12*random())*clamp((1.3-t)*3)
          if(h<0)continue
          chip.position.set(p.x+t*(dx*speed+dz*side),p.y+h,p.z+t*(dz*speed-dx*side))
          chip.rotation.set(i+t*side,i,t*speed)
          chip.scale.set(size*.69,size*(1.4+i%3),size*.74)
          chip.updateMatrix();bits.setMatrixAt(n++,chip.matrix)
        }
      }
      bits.count=n;bits.visible=n>0
      if(n)bits.instanceMatrix.needsUpdate=true
    }
  }
}
