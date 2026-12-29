// CPU submission, animation intervals and optional asynchronous WebGL disjoint queries.
// The GL timer does not force frame readback.
export function monitor(renderer){
  const gl=renderer.getContext()
  const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
  const history=[],gpu=[],pending=[]
  let start=0,query,frames=0,previous=0
  function save(list,x){
    if(list.length===180)list.shift()
    list.push(x)
  }
  return {
    begin(now){
      start=performance.now()
      frames++
      if(ext){
        const disjoint=gl.getParameter(ext.GPU_DISJOINT_EXT)
        while(pending.length&&(disjoint||gl.getQueryParameter(pending[0],gl.QUERY_RESULT_AVAILABLE))){
          const q=pending.shift()
          if(!disjoint)save(gpu,gl.getQueryParameter(q,gl.QUERY_RESULT)*.000001)
          gl.deleteQuery(q)
        }
        if(pending.length<3&&(frames<10||frames%16===0)){
          query=gl.createQuery();gl.beginQuery(ext.TIME_ELAPSED_EXT,query)
        }
      }
      if(previous&&now>previous)save(history,{ms:now-previous,cpu:0})
      previous=now
    },
    end(){
      if(query){gl.endQuery(ext.TIME_ELAPSED_EXT);pending.push(query);query=null}
      const h=history[history.length-1]
      if(h)h.cpu=performance.now()-start
    },
    reset(){
      for(const q of pending)gl.deleteQuery(q)
      pending.length=history.length=gpu.length=0;previous=0;frames=0
    },
    dispose(){for(const q of pending)gl.deleteQuery(q);pending.length=0},
    read(budget=1000/60){
      function pct(arr,p=.5){
        if(!arr.length)return null
        arr.sort((a,b)=>a-b)
        return +arr[Math.floor(arr.length*p)].toFixed(2)
      }
      const ms=history.map(x=>x.ms)
      const elapsed=ms.reduce((a,b)=>a+b,0)
      const missed=ms.reduce((n,x)=>n+Math.max(0,Math.round(x/budget)-1),0)
      return {frames:history.length,ms:pct(ms),p95:pct(ms,.95),p99:pct(ms,.99),
        fps:elapsed?+(1000*ms.length/elapsed).toFixed(2):null,budget,missed,
        missedRatio:missed/Math.max(1,missed+ms.length),cpu:pct(history.map(x=>x.cpu)),gpu:pct(gpu.slice()),
        gpuSamples:gpu.length,heap:performance.memory?.usedJSHeapSize??null,
        draw:{...renderer.info.render},mem:{...renderer.info.memory},pixels:[gl.drawingBufferWidth,gl.drawingBufferHeight]}
    }
  }
}
