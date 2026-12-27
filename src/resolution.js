// Treat portrait symmetrically. A very wide screen must fit both the
// pixel budget and the long edge of a UHD render target.
export function ultraRatio(width,height,dpr){
  return Math.min(dpr,3840/Math.max(width,height),2160/Math.min(width,height))
}

// Do not change the preset selected by the player. A sustained slow
// interval reduces render resolution, a longer quiet interval restores it.
export function resolutionController(){
  let slow=0,fast=0
  return function adjust(scale,stats){
    if(stats.frames<8)return scale
    slow=stats.ms>22||stats.p95>39?slow+1:0
    fast=stats.ms<17.5&&stats.p95<23?fast+1:0
    if(slow>=2){
      slow=0
      return Math.max(.5,scale-.1)
    }
    if(fast>=6){
      fast=0
      return Math.min(1,scale+.05)
    }
    return scale
  }
}
