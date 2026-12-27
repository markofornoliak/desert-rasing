import * as T from 'three'

// Shared by the chassis mesh and the effect. All tips face local +Z.
export function tailpipes(id){
  const pair=(x,y,z)=>[-x,x].map(u=>new T.Vector3(u,y,z))
  if(id<2)return [...pair(.475,.42,2.532),...pair(.697,.42,2.532)]
  return id===3?pair(.41,.637,2.399):pair(.56,.404,2.46)
}

export function exhaust(scene,{global,frustum},models,spawn,fragmentShader){
  const {jetLights,jetCount}=global
  const geo=new T.BoxGeometry(.32,.32,1).translate(0,0,.5)
  const capacity=jetLights.value.length
  const state=new T.InstancedBufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('burn',state)
  // Add radiance to RGB. Reserve 1 - destination alpha for a depth-tested
  // heat mask in the existing HDR target, avoiding a separate distortion pass.
  const mat=new T.ShaderMaterial({
    uniforms:global,transparent:true,depthWrite:false,blending:T.CustomBlending,
    blendSrc:T.OneFactor,blendDst:T.OneFactor,
    blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneMinusSrcAlphaFactor,
    vertexShader:`
      attribute vec3 burn;
      varying vec3 local,eyeRay,jet;
      uniform float quality;
      void main(){
        jet=burn;
        local=position;
        local.z*=jet.x+(quality>0. ? .65 : 0.);
        vec4 p=instanceMatrix*vec4(local,1.);
        eyeRay=(p.xyz-cameraPosition)*mat3(instanceMatrix);
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,fragmentShader
  })
  const mesh=new T.InstancedMesh(geo,mat,capacity)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled=false;mesh.renderOrder=4;mesh.visible=false
  scene.add(mesh)
  const bounds=new T.Sphere(new T.Vector3(),4.3)
  const transform=new T.Matrix4(),point=new T.Vector3(),lit=new Set()
  return {reset(){lit.clear()},update(cars,time,menu){
    let n=0
    for(const c of cars){
      const {root,body,pipes}=models[c.id]
      bounds.center.copy(root.position)
      if(menu||!root.visible||c.finish||c.ghost&&!c.flame||!frustum.intersectsSphere(bounds)){
        lit.delete(c)
        continue
      }
      const smoke=!c.flame&&lit.delete(c)
      if(!c.flame&&!smoke)continue
      if(c.flame)lit.add(c)
      body.updateWorldMatrix(true,false)
      for(let j=0;j<pipes.length;j++){
        const tip=pipes[j]
        if(smoke){
          point.copy(tip);point.z+=.115
          point.applyMatrix4(body.matrixWorld)
          const speed=c.v*.85-1.6
          spawn(3,point.x,point.y,point.z,Math.sin(c.yaw)*speed,.67,-Math.cos(c.yaw)*speed,.24,.38,.26)
          continue
        }
        const seed=c.id*4+j+1,hz=20+(seed*3.71)%10
        const pulse=Math.sin(time*hz*2*Math.PI+seed*2.4)
        const length=(.25+.1*pulse)*c.flame
        transform.makeTranslation(tip).premultiply(body.matrixWorld)
        mesh.setMatrixAt(n,transform)
        state.setXYZ(n,length,c.flame,seed)
        point.set(0,0,length*.48).applyMatrix4(transform)
        jetLights.value[n++].set(point.x,point.y,point.z,c.flame*(1+.21*pulse))
      }
    }
    mesh.count=jetCount.value=n
    mesh.visible=n>0
    if(n)mesh.instanceMatrix.needsUpdate=state.needsUpdate=true
  }}
}
