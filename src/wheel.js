// One-thumb relative steering. Coordinates are CSS pixels from the fixed hub.
// The accumulated angle itself is clamped, so reversing at lock acts at once.
export const wheelLock=105*Math.PI/180
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b))
export function relativeWheel(){
  let angle=0,anchor=null
  const valid=(x,y,r)=>Math.hypot(x,y)>=r
  const point=(x,y)=>({x,y,a:Math.atan2(y,x)})
  return {
    get angle(){return angle},
    get turn(){return angle/wheelLock},
    clear(){angle=0;anchor=null},
    reanchor(){anchor=null},
    begin(x,y,dead){
      angle=0;anchor=valid(x,y,dead)?point(x,y):null
    },
    move(x,y,dead){
      if(!valid(x,y,dead)){anchor=null;return}
      const next=point(x,y)
      if(anchor){
        // A sparse sample may jump across the unstable hub without landing
        // inside it. Treat that chord as a fresh pickup, never a 180° turn.
        const dx=x-anchor.x,dy=y-anchor.y,len=dx*dx+dy*dy
        const t=len?clamp(-(anchor.x*dx+anchor.y*dy)/len,0,1):0
        if(Math.hypot(anchor.x+t*dx,anchor.y+t*dy)>=dead){
          const d=next.a-anchor.a
          angle=clamp(angle+Math.atan2(Math.sin(d),Math.cos(d)),-wheelLock,wheelLock)
        }
      }
      anchor=next
    }
  }
}
