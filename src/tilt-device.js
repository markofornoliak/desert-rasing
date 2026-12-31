import {orientationAngle,tiltSignal,tiltStale} from './tilt.js'

// Browser adapter: permission is requested synchronously from a trusted gesture.
// No sensor subscription or timeout survives pause/background/mode deselection.
export function tiltDevice(onState){
  const signal=tiltSignal()
  let phase='idle',message='Tilt: enable in Settings',permission=false,rejected=false,running=false,preview=false,timer=null,epoch=0,started=0,calibrationStarted=0
  const now=()=>performance.now()
  const screenAngle=()=>{
    return orientationAngle(window.orientation,window.screen?.orientation?.angle)
  }
  function state(next,text){
    if(phase===next&&message===text)return
    phase=next;message=text;onState()
  }
  function unsubscribe(){
    running=false
    window.removeEventListener('deviceorientation',sample)
    if(timer!==null){clearInterval(timer);timer=null}
    signal.suspend()
  }
  function fallback(reason){
    epoch++;unsubscribe();signal.center()
    state('fallback',reason+' — arrows active')
  }
  function orientation(){
    if(!running)return
    if(signal.orient(screenAngle())){
      calibrationStarted=now()
      state('centering','Hold phone steady to center')
    }
  }
  function reorient(){
    signal.orient(screenAngle());signal.center()
    if(running){calibrationStarted=now();state('centering','Hold phone steady to center')}
  }
  function sample(event){
    if(!running||document.hidden)return
    orientation()
    const time=now()
    if(!signal.sample(event.beta,event.gamma,screenAngle(),time)){fallback('Invalid motion data');return}
    if(signal.calibrated){
      if(preview){unsubscribe();state('centered','Tilt centered — start or resume')}
      else state('ready','')
    }else state('centering','Hold phone steady to center')
  }
  function watch(){
    if(!running)return
    if(document.hidden){suspend();return}
    const time=now(),last=signal.last
    if(time-(last??started)>tiltStale){fallback('No fresh motion data');return}
    if(!signal.calibrated&&time-calibrationStarted>4000)fallback('Centering timed out')
  }
  function begin({center=false,preview:onlyCenter=false}={}){
    unsubscribe()
    if(document.hidden)return
    preview=onlyCenter
    signal.orient(screenAngle())
    if(center)signal.center()
    if(signal.angle===null){fallback('Screen angle unavailable');return}
    started=calibrationStarted=now()
    running=true
    state(signal.calibrated?'waiting':'centering',signal.calibrated?'Waiting for motion data':'Hold phone steady to center')
    window.addEventListener('deviceorientation',sample,{passive:true})
    timer=setInterval(watch,100)
  }
  function suspend(){
    epoch++;unsubscribe()
    if(phase!=='idle'&&phase!=='fallback')state('paused','Tilt paused — Center or Resume')
  }
  function activate(event,opts={}){
    if(!window.isSecureContext){fallback('Tilt needs HTTPS');return}
    const api=window.DeviceOrientationEvent
    if(typeof api!=='function'){fallback('Motion API unavailable');return}
    if(document.hidden)return
    if(permission){begin(opts);return}
    if(rejected&&!opts.preview){fallback('Motion access denied; tap Center to retry');return}
    if(!event?.isTrusted||navigator.userActivation?.isActive===false){
      fallback('Tap Tilt or Center to enable');return
    }
    const token=++epoch
    unsubscribe()
    if(typeof api.requestPermission!=='function'){
      permission=true;begin(opts);return
    }
    state('requesting','Allow motion access')
    let request
    // Do NOT defer this invocation to a timer, frame or Promise callback.
    try{request=api.requestPermission()}catch{rejected=true;fallback('Motion access unavailable');return}
    Promise.resolve(request).then(result=>{
      if(token!==epoch||document.hidden)return
      if(result!=='granted'){rejected=true;fallback('Motion access denied');return}
      permission=true;rejected=false;begin(opts)
    },()=>{if(token===epoch){rejected=true;fallback('Motion access denied')}})
  }
  function stop(){
    epoch++;unsubscribe();signal.reset()
    state('idle','Tilt: enable in Settings')
  }
  return {activate,suspend,stop,orientation,reorient,
    get ready(){return running&&phase==='ready'},
    get status(){return {phase,message,active:running}},
    get turn(){return running&&phase==='ready'?signal.read(now()):0}
  }
}
