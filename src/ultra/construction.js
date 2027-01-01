import * as T from 'three'
import {Batch,raw} from '../mesh.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const metal=[.67,.43,0],chrome=[.86,.26,0],paint=[.47,.26,0],rubber=[.03,.82,0]
const steel=0x8c8275,dark=0x302a27,black=0x151719,silver=0xd6c9b5
const pi=Math.PI
// A formed, closed channel section. The turned-in lip and shadowed return
// have real thickness; no decals, coplanar faces or extra material draws.
function sweep(b,col,path,profile,finish){
  const n=profile.length,p=[],idx=[]
  for(let i=0;i<path.length;i++){
    const [x,y,z,ux,uy,uz]=path[i]
    for(const [a,d] of profile)p.push(x+ux*a,y+uy*a+d,z+uz*a)
    if(i)for(let j=0;j<n;j++){
      const a=(i-1)*n+j,k=(i-1)*n+(j+1)%n
      idx.push(a,k,k+n,a,k+n,a+n)
    }
  }
  for(let j=1;j<n-1;j++)idx.push(0,j+1,j,p.length/3-n,p.length/3-n+j,p.length/3-n+j+1)
  b.add(raw(p,idx),col,0,0,0,finish)
}
// Bevelled rollover around the existing flared wheel arch. The inner
// radius is never smaller than the original liner; the outer lip follows
// the same 0.701 radius and leaves the molded bolt heads exposed.
function flange(b,C,s,z,id){
  const p=[],idx=[],rows=[[.646,1.176],[.653,1.198],[.672,1.21],[.685,1.207],[.692,1.192],[.675,1.177]]
  const n=32
  for(let j=0;j<=n;j++){
    const a=pi*j/n
    for(const [r,x] of rows)p.push(s*x,.60+r*Math.sin(a),z+r*Math.cos(a))
    if(j)for(let k=0;k<rows.length;k++){
      const a=(j-1)*rows.length+k,c=(j-1)*rows.length+(k+1)%rows.length
      idx.push(a,c,c+rows.length,a,c+rows.length,a+rows.length)
    }
  }
  for(let i=1;i<rows.length-1;i++)idx.push(0,i+1,i,n*rows.length,n*rows.length+i,n*rows.length+i+1)
  if(s<0)for(let i=0;i<idx.length;i+=3)[idx[i+1],idx[i+2]]=[idx[i+2],idx[i+1]]
  const g=raw(p,idx)
  // Outer face must point away from the chassis.
  const norm=g.attributes.normal
  if(norm.getX(2)*s<0){for(let i=0;i<idx.length;i+=3)[idx[i+1],idx[i+2]]=[idx[i+2],idx[i+1]];g.setIndex(idx);g.computeVertexNormals()}
  b.add(g,C,0,0,0,paint)
}
function bolt(b,x,y,z,axis=[0,0,1],r=.024){
  const p=[x,y,z],q=p.map((v,i)=>v+axis[i]*.026)
  b.tube(steel,p,q,r,r*.86,chrome,6)
}
function rail(b,col,points,r,finish=metal){
  const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)),false,'centripetal')
  b.add(new T.TubeGeometry(path,(points.length-1)*4,r,6,false),col,0,0,0,finish)
}
function brackets(b,side,y,z,w=.44){
  b.box(dark,side*w,y,z-.065,.19,.16,.29,.012,metal)
  b.box(steel,side*w,y-.01,z+.05,.16,.10,.045,.009,metal)
  bolt(b,side*w,y-.01,z+.073,[0,0,1],.026)
}
function seat(b,x,y,z,width=.41){
  // Visible upholstery shoulders and head restraint shell, seated against
  // the existing seatback instead of an extra driver or opaque windshield.
  for(const s of [-1,1]){
    rail(b,black,[[x+s*width*.43,y-.30,z+.08],[x+s*width*.48,y-.12,z+.075],[x+s*width*.38,y+.055,z+.08]],.047,rubber)
    b.box(dark,x+s*.125,y-.07,z+.118,.062,.105,.055,.012,rubber)
  }
  b.box(steel,x,y-.085,z+.144,.17,.041,.018,.006,metal)
}
// Keep the four- and two-pipe jet apertures entirely open. Added brackets
// attach outside the pipe radii and inside the previous bumper envelope.
export function construction(id,C){
  const b=new Batch()
  if([0,1,4,5].includes(id))for(const s of [-1,1])for(const z of [-1.47,1.47])flange(b,C,s,z,id)
  if(id<2){
    seat(b,.56,1.427,-.292)
    seat(b,-.455,1.39,-.08)
    for(const s of [-1,1]){
      brackets(b,s,.564,2.4,.91)
      // Flared rocker end and its inset reinforcement return.
      if(id!==0){b.box(dark,s*1.092,.547,.02,.094,.102,1.26,.018,metal)
      b.box(steel,s*1.145,.555,.015,.021,.034,1.23,.006,chrome)}
      // Mirror housing is already mirrored; provide a cast base and gusset.
      b.box(black,s*1.018,1.23,-.723,.12,.065,.132,.011,rubber)
      b.tube(steel,[s*1.025,1.24,-.726],[s*1.137,1.295,-.718],.024,.033,metal,8)
    }
    if(id===0){
      // Three formed support channels span below the ten original louvers.
      // Their capped ends and side returns read from the chase view.
      for(const x of [-.744,0,.744]){
        const path=[[x,1.701,.545,1,0,0],[x,1.58,.88,1,0,0],[x,1.428,1.30,1,0,0],[x,1.279,1.715,1,0,0]]
        sweep(b,dark,path,[[-.024,-.027],[.024,-.027],[.024,.013],[.012,.025],[-.012,.025],[-.024,.013]],metal)
      }
      for(const s of [-1,1]){
        // Pressed shoulder flange wraps lamp pocket; no overlay on lamp lens.
        rail(b,C,[[s*1.095,1.138,2.20],[s*1.047,1.104,2.36],[s*1.005,1.015,2.405],[s*1.003,.831,2.411]],.032,paint)
        b.box(black,s*.431,.68,2.491,.163,.117,.037,.012,rubber)
      }
      b.box(steel,0,.565,2.412,.52,.082,.14,.012,metal)
      // Deep, separate surround rather than a flat painted grille face.
      for(const y of [.789,1.056])b.box(steel,0,y,2.443,1.17,.029,.045,.009,chrome)
      for(const s of [-1,1])b.box(C,s*.568,.924,2.438,.031,.231,.046,.006,paint)
    }else{
      // Vega's long dark glass is bounded by a stepped stainless surround,
      // with a broad formed deck edge and two separate rear vent pockets.
      for(const s of [-1,1]){
        rail(b,silver,[[s*.775,1.674,.53],[s*.793,1.536,.91],[s*.805,1.367,1.35],[s*.821,1.231,1.71]],.027,chrome)
        b.box(black,s*.54,1.241,1.92,.47,.027,.175,.012,rubber,-.04)
        for(let i=0;i<3;i++)b.box(steel,s*.54,1.263,1.862+i*.055,.43,.019,.023,.004,metal,-.04)
        b.box(black,s*.80,.684,2.482,.18,.11,.041,.013,rubber)
      }
      b.box(silver,0,1.282,2.292,1.55,.041,.10,.014,chrome,-.12)
      b.box(dark,0,.944,2.437,.245,.144,.032,.016,metal)
      for(const y of [.839,1.056])b.box(steel,0,y,2.439,1.76,.033,.055,.009,chrome)
      for(const x of [-.163,.163])b.box(steel,x,.946,2.447,.024,.185,.045,.007,metal)
    }
  }else if(id===2){
    seat(b,.266,1.438,-.127)
    // A generous rear air outlet casting follows the sloped deck and
    // encloses the existing louvers instead of covering their openings.
    for(const s of [-1,1]){
      rail(b,silver,[[s*.33,1.405,1.805],[s*.349,1.355,1.862],[s*.349,1.256,1.906],[s*.31,1.218,1.925]],.026,chrome)
      rail(b,steel,[[s*.75,1.255,1.25],[s*.66,1.18,1.59],[s*.493,1.105,1.91]],.026,chrome)
      brackets(b,s,.625,2.18,.59)
      b.box(black,s*.52,.765,2.24,.20,.10,.030,.013,rubber)
    }
    b.box(steel,0,1.405,1.809,.62,.045,.074,.012,metal,.36)
    b.box(steel,0,1.216,1.915,.62,.044,.069,.012,metal,.36)
    // A stamped centre panel between the original rear lamps; the raised
    // chrome release is seated into the separate formed bodywork.
    b.box(C,0,.987,2.095,.68,.197,.07,.026,paint)
    b.box(dark,0,1.007,2.133,.239,.062,.025,.012,rubber)
    b.box(silver,0,1.013,2.147,.19,.026,.014,.006,chrome)
    // Formed door hinge and seal where the waist joins the curved glazing.
    for(const s of [-1,1]){
      // Separate curved inlet louvers conform to the body ellipsoid.
      for(let j=0;j<3;j++){
        const z=.65+j*.135,y=1.175
        const x=s*(.904*Math.sqrt(1-((z-.271)/1.782)**2-((y-1.065)/.721)**2)+.018)
        b.box(dark,x,y,z,.025,.105,.092,.012,rubber,0,-s*.37)
        b.box(C,x+s*.016,y+.021,z-.012,.029,.068,.067,.012,paint,0,-s*.37)
      }
      b.box(steel,s*.917,1.125,-.33,.034,.09,.13,.013,chrome)
      b.tube(dark,[s*.929,1.08,-.33],[s*.929,1.17,-.33],.025,.025,metal,8)
    }
  }else if(id===3){
    seat(b,.329,1.49,-.13,.53)
    seat(b,-.329,1.49,-.13,.53)
    // The cage's rear nodes now meet a visible triangulated crossmember,
    // a bolted radiator carrier and a protective lower chassis plate.
    for(const s of [-1,1]){
      b.tube(steel,[s*.753,1.785,.615],[s*.61,1.083,1.553],.043,.043,metal,8)
      b.tube(dark,[s*.61,1.083,1.553],[s*.96,.86,1.832],.048,.043,metal,8)
      b.box(steel,s*.61,1.08,1.553,.134,.127,.1,.015,metal)
      // A fabricated triangular node gusset, with actual thickness.
      const p=[s*.75,1.755,.64,s*.75,1.47,.65,s*.75,1.60,.91,
        s*.718,1.755,.64,s*.718,1.47,.65,s*.718,1.60,.91]
      const tri=[0,1,2,3,5,4,0,3,4,0,4,1,1,4,5,1,5,2,2,5,3,2,3,0]
      if(s<0)for(let i=0;i<tri.length;i+=3)[tri[i+1],tri[i+2]]=[tri[i+2],tri[i+1]]
      b.add(raw(p,tri),steel,0,0,0,metal)
      b.box(dark,s*.77,.997,-.16,.025,.335,1.65,.022,rubber)
      b.box(C,s*.788,1.027,-.17,.034,.223,1.52,.025,paint)
      bolt(b,s*.61,1.08,1.608)
      b.box(dark,s*.48,.875,1.999,.15,.46,.085,.014,metal)
      for(const y of [.70,1.05])bolt(b,s*.48,y,2.05)
      brackets(b,s,.465,2.275,.78)
    }
    b.box(steel,0,1.103,1.988,1.03,.08,.105,.021,metal)
    // Radiator face is a physical bank of fins separated from the
    // protective outer grille, not a featureless shiny rectangle.
    for(let i=0;i<6;i++)b.box(steel,0,.69+i*.071,1.979,.74,.018,.075,.003,metal)
    b.box(dark,0,.53,2.13,1.03,.125,.23,.022,metal)
    b.box(steel,0,.53,2.255,.87,.084,.025,.009,metal)
  }else if(id===4){
    seat(b,.421,1.634,-.695)
    // Positive-lock door latches, raised ladder end brackets, strapped
    // cargo buckles and a wheel carrier with triangulated arms.
    for(const s of [-1,1]){
      for(const y of [1.01,2.28]){
        b.box(steel,s*.943,y,2.502,.139,.075,.026,.012,metal)
        bolt(b,s*.974,y,2.519,[0,0,1],.023)
      }
      b.tube(steel,[s*.37,1.01,2.49],[s*.22,1.245,2.535],.047,.042,metal,8)
      b.box(dark,s*.40,1.015,2.516,.15,.11,.067,.012,metal)
      for(const z of [.72,1.65]){
        b.box(silver,s*.963,2.731,z,.045,.139,.127,.014,chrome)
        b.box(black,s*.99,2.731,z,.018,.085,.076,.008,rubber)
        b.box(steel,s*.99,2.731,z,.022,.021,.09,.004,metal)
      }
      brackets(b,s,.538,2.315,.86)
      // The broad utility side panel gets a folded seam and two pressed
      // reinforcements, following its existing side and cargo dimensions.
      rail(b,C,[[s*1.092,2.35,-.12],[s*1.102,2.38,.05],[s*1.102,2.38,1.99],[s*1.092,2.34,2.25]],.029,paint)
      rail(b,C,[[s*1.092,1.70,-.16],[s*1.102,1.74,.06],[s*1.102,1.74,2.05],[s*1.092,1.70,2.26]],.027,paint)
      b.box(steel,s*1.10,2.04,2.22,.025,.64,.055,.008,metal)
      b.box(C,s*.497,2.277,2.488,.84,.042,.032,.012,paint)
    }
    for(const y of [.69,2.56])b.box(steel,-.729,y,2.526,.49,.11,.13,.018,metal)
    b.box(steel,.69,1.63,2.666,.329,.10,.056,.014,metal)
  }else{
    seat(b,.421,1.634,-.695)
    // Pressed interior rib returns and tie-downs remain inside the open
    // pickup bed. The rear tailgate has its own perimeter and lower hinges.
    for(const s of [-1,1]){
      for(const z of [.52,1.02,1.52,2.02]){
        b.box(steel,s*.885,1.328,z,.035,.224,.069,.013,metal)
        b.add(new T.TorusGeometry(.045,.012,6,12),dark,s*.86,1.407,z,metal,0,pi/2)
      }
      b.box(steel,s*.72,1.075,2.391,.24,.086,.036,.014,metal)
      b.tube(dark,[s*.62,1.076,2.414],[s*.81,1.076,2.414],.031,.031,metal,10)
      brackets(b,s,.545,2.31,.86)
      b.box(black,s*.64,.607,2.407,.20,.10,.031,.011,rubber)
      // Existing bed side becomes a stamped panel with a formed upper
      // edge and an inset seam, preserving cab/bed separation.
      rail(b,C,[[s*1.017,1.37,.35],[s*1.031,1.39,.51],[s*1.031,1.39,2.02],[s*1.017,1.36,2.17]],.028,paint)
      b.box(black,s*1.025,1.305,1.25,.019,.045,1.66,.007,rubber)
    }
    b.box(steel,0,1.171,2.368,1.51,.045,.041,.009,metal)
    b.box(steel,0,1.402,2.356,1.2,.032,.037,.008,metal)
    rail(b,dark,[[-.53,1.46,1.41],[-.36,1.65,1.41],[0,1.677,1.41],[.36,1.65,1.41],[.53,1.46,1.41]],.026,rubber)
  }
  return b.build()
}
export function formedExterior(id,C,body){
  const details=construction(id,C)
  const result=mergeGeometries([body,details])
  details.dispose();body.dispose()
  if(!result)throw new Error('Ultra body construction attributes differ')
  return result
}
