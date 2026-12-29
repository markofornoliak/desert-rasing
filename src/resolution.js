export function ultraRatio(width,height,dpr){
  return Math.min(dpr,3840/Math.max(width,height),2160/Math.min(width,height))
}

export function pixelRatio(level,w,h,dpr){
  if(level===3)return ultraRatio(w,h,dpr)
  return Math.min(dpr,[1,1.35,1.68][level],Math.sqrt([500000,940000,1700000][level]/(w*h)))
}

// Use the quick end of visible RAF intervals. A single short interval after
// a late callback is not evidence of a faster display. Avoid mistaking
// consistently missed vsyncs during rendering for a new display mode.
export function refreshBudget(intervals){
  const valid=intervals.filter(t=>t>=4&&t<38).sort((a,b)=>a-b)
  if(valid.length<6)return 1000/60
  const fast=valid[Math.floor(valid.length*.2)]
  const hz=[240,165,144,120,100,90,75,60,50,48,40,30].find(hz=>fast<1080/hz)
  return 1000/(hz||30)
}

export function adaptiveQuality(maxLevel=2){
  let slow=0,fast=0,warm=1,hold=0
  return {
    reset(){slow=fast=hold=0;warm=1},
    sample(level,scale,m,budget){
      if(m.hidden||m.frames<5||!m.ms)return {level,scale}
      if(warm){warm--;return {level,scale}}
      const gpu=m.gpuSamples>=2?m.gpu:null
      const heavy=m.ms>budget*1.23||m.p95>budget*1.89||m.missedRatio>.18
      const spare=!heavy&&m.ms<budget*1.08&&m.p95<budget*1.34&&m.cpu<budget*.76&&
        (gpu===null||gpu<budget*.8)
      hold=Math.max(0,hold-1)
      slow=heavy?slow+1:0
      fast=spare&&!hold?fast+1:0
      if(slow>=2){
        slow=0;hold=6
        const cpuBound=m.cpu>budget*.92&&gpu!==null&&gpu<budget*.72
        const floor=level?.74:.6
        if(scale>floor+.001&&(!cpuBound||level===0)){
          scale=Math.max(floor,scale-(m.ms>budget*1.9?.13:.075))
        }else if(level>0)level--
      }else if(fast>=9){
        fast=0
        if(scale<.999)scale=Math.min(1,scale+.05)
        else if(level<maxLevel)level++
      }
      return {level,scale}
    }
  }
}

// Ultra always keeps the selected material and geometry set.
export function resolutionController(){
  let slow=0,fast=0
  return function adjust(scale,stats,budget=1000/60){
    if(stats.frames<5||stats.hidden)return scale
    slow=stats.ms>budget*1.25||stats.p95>budget*2.15?slow+1:0
    fast=stats.ms<budget*1.07&&stats.p95<budget*1.39?fast+1:0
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
