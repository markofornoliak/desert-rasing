import * as T from 'three'
import scatterFragment from './scatter.frag?raw'
import lensFragment from './lens.frag?raw'

export function lens({buf,u,msaa}){
  const depth=new T.DepthTexture(2,2)
  const target=new T.WebGLRenderTarget(2,2,{type:buf.texture.type,depthBuffer:false})
  const vp=new T.Matrix4(),previous=new T.Matrix4(),unproject=new T.Matrix4()
  const car=new T.Vector3(),eye=new T.Vector3()
  const uniforms={...u,scatter:{value:target.texture},sceneDepth:{value:depth},car:{value:car},eye:{value:eye},
    previous:{value:previous},unproject:{value:unproject},shutter:{value:0}}
  const pass=fragmentShader=>new T.ShaderMaterial({uniforms,fragmentShader,depthTest:false,depthWrite:false,
    vertexShader:'varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}'})
  const scatter=pass(scatterFragment),finish=pass(lensFragment)
  let last=-1
  buf.dispose()
  buf.depthTexture=depth
  return {scatter,finish,target,
    resize(w,h){
      // The display-space edge filter is always active. Keep a QA-only
      // reference path for measuring HDR multisample and depth resolves.
      const samples=this.forceMSAA&&w*h<=2850000?msaa:0
      if(buf.samples!==samples){buf.dispose();buf.samples=samples}
      target.setSize(Math.ceil(w/4),Math.ceil(h/4))
    },
    update(c,p){
      previous.copy(vp)
      vp.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse)
      unproject.copy(vp).invert()
      eye.copy(c.position)
      car.set(p.x,p.y+.88,p.z)
      const now=u.time.value,delta=now-last
      uniforms.shutter.value=last>=0&&delta>0&&delta<.09?Math.min(.45,.006/delta):0
      last=now
    },
    reset(){last=-1;target.dispose()},
    dispose(){
      buf.dispose();buf.samples=0;buf.depthTexture=null
      depth.dispose();target.dispose();scatter.dispose();finish.dispose()
    }
  }
}
