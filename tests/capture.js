import jpeg from 'jpeg-js'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

// Sample the actual drawing buffer once, in the same task as the draw. Keep
// readback out of timing windows. WebGL rows start at the lower left.
export async function captureBuffer(js,path){
  const scene=await js(`
    const c=document.querySelector('#view'),gl=c.getContext('webgl2')
    window.qa.frame(0)
    const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight
    const rgba=new Uint8Array(w*h*4)
    if(w&&h)gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,rgba)
    const chunks=[]
    for(let i=0;i<rgba.length;i+=12288)
      chunks.push(btoa(String.fromCharCode(...rgba.subarray(i,i+12288))))
    const target=document.querySelector(document.body.dataset.mode==='menu'?'#start':'#pause')
    const r=target.getBoundingClientRect()
    const hit=target.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
    return {image:chunks.join(''),width:w,height:h,hit,lost:gl.isContextLost()}
  `)
  const {image,width,height,hit,lost}=scene
  console.log('Drawing buffer',path,width,height,'button hit',hit,'lost',lost)
  assert.ok(width&&height&&!lost,'A valid WebGL buffer is required')
  const rgba=Buffer.from(image,'base64'),data=Buffer.alloc(rgba.length)
  assert.equal(rgba.length,width*height*4)
  const stride=width*4,colors=new Set()
  for(let j=0;j<height;j++){
    rgba.copy(data,(height-j-1)*stride,j*stride,(j+1)*stride)
    if(j%29===0)for(let k=0;k<stride;k+=148){
      const offset=j*stride+k
      colors.add((rgba[offset]>>4)*256+(rgba[offset+1]>>4)*16+(rgba[offset+2]>>4))
    }
  }
  writeFileSync(path,jpeg.encode({width,height,data},94).data)
  console.log('Distinct 12-bit samples',colors.size)
  assert.ok(hit&&colors.size>12,'Expected visible controls and varied rendered pixels')
}
