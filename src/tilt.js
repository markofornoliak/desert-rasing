// DeviceOrientation uses device-fixed axes, independent of screen rotation.
// W3C Z-X'-Y'' rotation matrix: world-up in device coordinates is
// (-cos(beta)*sin(gamma), sin(beta), cos(beta)*cos(gamma)).
// A downward screen-right edge is positive; screen angle is drawn rotation
// (opposite the physical rotation). In the two landscapes the signs invert.
const rad=Math.PI/180,deg=180/Math.PI
const clamp=(v,a=-1,b=1)=>Math.max(a,Math.min(v,b))
export const tiltDead=2.5,tiltLock=28,tiltStale=650
export const tiltCenterMs=250,tiltSteady=3,tiltTau=35
export const slideEngage=24,slideRelease=10
export function normalizeScreen(angle){
  if(typeof angle!=='number'||!Number.isFinite(angle))return null
  const n=((angle%360)+360)%360
  return n%90===0?n:null
}
// Apple documents window.orientation as +90 for a physical left rotation.
// Prefer that signed mapping when present: some iOS Screen Orientation API
// versions disagree on landscape angle (WebKit bug 254863).
export function orientationAngle(legacy,modern){
  const a=normalizeScreen(legacy)
  return a===null?normalizeScreen(modern):a
}
export function screenRoll(beta,gamma,angle){
  angle=normalizeScreen(angle)
  if(angle===null||typeof beta!=='number'||typeof gamma!=='number'||!Number.isFinite(beta)||!Number.isFinite(gamma)||Math.abs(beta)>180||Math.abs(gamma)>90)return null
  const b=beta*rad,g=gamma*rad,a=angle*rad
  return Math.asin(clamp(Math.cos(a)*Math.cos(b)*Math.sin(g)+Math.sin(a)*Math.sin(b)))*deg
}
export function normalizedTilt(delta){
  if(!Number.isFinite(delta))return 0
  return Math.sign(delta)*clamp((Math.abs(delta)-tiltDead)/(tiltLock-tiltDead),0,1)||0
}
export function pedalSlide(startY,y,was){
  if(!Number.isFinite(startY)||!Number.isFinite(y))return false
  const up=startY-y
  return was?up>slideRelease:up>=slideEngage
}
// A slide on brake selects drift, NOT reverse. Only forward speed above the
// existing drift threshold enables a drift. Return below the release threshold
// restores the original brake/reverse command.
export function slideCommands({gasSlide,brakeSlide,forward}){
  return {nitro:!!gasSlide,drift:!!brakeSlide&&forward>7,brake:!brakeSlide}
}
export function tiltSignal(){
  let angle=null,neutral=null,last=null,turn=0,window=null
  function resetCalibration(){neutral=null;last=null;turn=0;window=null}
  function orient(next){
    const normalized=normalizeScreen(next)
    if(normalized!==angle){angle=normalized;resetCalibration();return true}
    return false
  }
  return {
    get angle(){return angle},get neutral(){return neutral},get last(){return last},
    get calibrated(){return neutral!==null},
    orient,
    center:resetCalibration,
    // Preserve calibrated neutral across an ordinary pause; never preserve input.
    suspend(){last=null;turn=0;window=null},
    reset(){angle=null;resetCalibration()},
    read(now){return last!==null&&now-last<=tiltStale?turn:0},
    sample(beta,gamma,screen,now){
      orient(screen)
      const roll=screenRoll(beta,gamma,angle)
      if(roll===null||!Number.isFinite(now)){resetCalibration();return false}
      const previous=last;last=now
      if(neutral===null){
        if(!window||now<window.start||Math.max(window.high,roll)-Math.min(window.low,roll)>tiltSteady)
          window={start:now,low:roll,high:roll,sum:roll,count:1}
        else {window.low=Math.min(window.low,roll);window.high=Math.max(window.high,roll);window.sum+=roll;window.count++}
        if(window.count>=5&&now-window.start>=tiltCenterMs){neutral=window.sum/window.count;window=null}
        turn=0;return true
      }
      const target=normalizedTilt(roll-neutral)
      const dt=previous===null?16:clamp(now-previous,0,100)
      // No new steering filter in Race; this short sensor-only filter removes
      // angular noise. Exact neutral snaps to zero inside the dead zone.
      turn=target===0?0:turn+(target-turn)*(1-Math.exp(-dt/tiltTau))
      return true
    }
  }
}
