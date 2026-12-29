import * as T from 'three'
import {V,raw,color,Batch,decal,quad} from './mesh.js'
import {sin,cos,PI,clamp,mix,abs,rng,elevation} from './course.js'
import {tailpipes} from './exhaust.js'
import {contacts,tireOffset} from './race.js'

const alloy=[.91,.158,0],metal=[.65,.32,0],paint=[.47,.24,0],glass=[.57,.108,0],rubber=[.03,.86,0]
const chrome=0xefe9d7,iron=0x4c4947,black=0x161415,seal=0x101419,cream=0xffedc4,red=0xe81c08
const flank=[.47,.24,-1] // Inset the rocker stripes into the body finish.
const lamp=[.24,.19,1.28]
function shell(rows){
  // Corner cutting retains the end caps while smoothing the shoulder line.
  const blend=(a,b,t)=>a.map((v,k)=>mix(v,b[k],t))
  const smooth=[rows[0]]
  for(let i=1;i<rows.length;i++){
    const a=rows[i-1],b=rows[i]
    smooth.push(blend(a,b,.19),blend(a,b,.81))
  }
  rows=[...smooth,rows.at(-1)]
  const pos=[],idx=[]
  let n
  for(const [z,w,b,t,r=.08] of rows){
    const R=Math.min(r,(t-b)*.47)
    const ring=[[-w+R,b],[w-R,b],[w-R*.24,b+R*.24],[w,b+R],[w,t-R],[w-R*.26,t-R*.22],[w-R,t],[w*.66,t+.023],[0,t+.031],[-w*.66,t+.023],[-w+R,t],[-w+R*.26,t-R*.22],[-w,t-R],[-w,b+R],[-w+R*.24,b+R*.24]]
    for(let i=0;i<ring.length;i++){
      const a=ring[i],b=ring[(i+1)%ring.length]
      pos.push(...blend(a,b,.13),z,...blend(a,b,.87),z)
    }
    n=ring.length*2
  }
  for(let j=0;j<rows.length-1;j++)for(let i=0;i<n;i++){
    const a=j*n+i,b=j*n+(i+1)%n
    idx.push(a,b,b+n,a,b+n,a+n)
  }
  const last=n*(rows.length-1)
  for(let i=1;i<n-1;i++)idx.push(0,i+1,i,last,last+i,last+i+1)
  return raw(pos,idx)
}
function customFinish(map,hero){
  const m=hero?new T.MeshPhysicalMaterial({vertexColors:true,clearcoat:.32,clearcoatRoughness:.18}):new T.MeshStandardMaterial({vertexColors:true})
  const data={dents:{value:null},mud:{value:0},wetness:{value:0},wear:{value:0},brake:{value:0},grit:{value:map},door:{value:decal("num")},numbered:{value:+hero}}
  m.onBeforeCompile=(s,renderer,finish)=>{
    Object.assign(s.uniforms,data)
    s.vertexShader=`
      attribute vec3 finish;
      varying vec3 vFinish, localP;
      uniform vec4 dents[4];
    `+s.vertexShader.replace('#include <beginnormal_vertex>',`
      #include <beginnormal_vertex>
      vec3 crush=vec3(0.);
      for(int i=0;i<4;i++){
        vec4 mark=dents[i];
        if(mark.w>0.){
          vec3 delta=position-mark.xyz;
          vec3 axis=i<2?vec3(sign(mark.x),0.,0.):vec3(0.,0.,sign(mark.z));
          vec3 slope=delta*vec3(1.38,3.8,1.38);
          float weight=max(0.,1.-dot(delta,slope));
          // Limit intrusion around rigid light fittings and the grille.
          float trim=i>=2?1.-.84*(1.-smoothstep(.115,.245,abs(position.y-.92))):1.;
          float depth=.18*mark.w*weight*trim;
          crush+=axis*depth*weight;
          objectNormal-=4.*depth*slope*dot(axis,objectNormal);
        }
      }
    `).replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vFinish=finish;localP=position;transformed-=crush;
    `)
    s.fragmentShader='#include <jet_light>\nuniform vec4 dents[4];varying vec3 vFinish, localP;uniform float wear,brake,mud,wetness;uniform sampler2D grit,door;uniform float numbered;\n'+s.fragmentShader
      .replace('#include <roughnessmap_fragment>',`
        if(vFinish.z<-.5){
          float y=localP.y;
          float fw=max(.0005,fwidth(y)*.60);
          vec4 lines=smoothstep(vec4(-fw),vec4(fw),y-vec4(.64,.704,.73,.756));
          float edge=1.-smoothstep(.765,.79,abs(localP.z));
          float side=edge*step(.96,abs(localP.x));
          float coverage=dot(lines,vec4(1.,-1.,1.,-1.));
          vec2 uv=vec2(.5+(-localP.z-.051)*sign(localP.x)/.812,.5+(localP.y-.933)/.451);
          vec4 ink=texture2D(door,uv);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.853,.57),coverage*side);
          diffuseColor.rgb=mix(diffuseColor.rgb,ink.rgb,numbered*side*ink.a);
        }
        vec2 uv0=vec2(localP.x+localP.z*.859,localP.y+localP.x*.42);
        vec3 fleck=texture2D(grit,uv0*.71).rgb;
        vec2 streak=vec2(uv0.x*.83,uv0.y*3.1+localP.z*.64);
        float scar=texture2D(grit,streak).b;
        float paintZone=step(.4,vFinish.x)*(1.-step(.55,vFinish.x));
        ${finish?.coating??`float chip=(vFinish.z<-.5?.18:.79)*paintZone*smoothstep(.699,.815,fleck.r*.55+scar*.45+.177*max(0.,1.35-localP.y));
        float dust=clamp((1.36-localP.y)*(.151+wear)*(.45+fleck.g)+.064*fleck.b,0.,.72);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.132,.043,.018),chip);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.163,.061),dust*step(vFinish.z,.1));
        float roughnessFactor=clamp(vFinish.y+dust*.42+chip*.35+.058*(fleck.b-.5),.08,1.);
        float kick=exp(-abs(abs(localP.z-.28)-1.47)*2.);
        float splatter=mud*paintZone*smoothstep(.41,.69,fleck.g*.62+scar*.38+.21*kick)
            *(1.-smoothstep(.62,1.14+fleck.r*.36,localP.y));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.132,.044,.014)*(.57+fleck.b),splatter);
        roughnessFactor=mix(roughnessFactor,.24,splatter);`}
        // The film spreads above the clay flecks. Lower roughness gives
        // narrow moving reflections on the paint and damp mud alike.
        float film=wetness*paintZone*(.28+.72*(1.-smoothstep(.63,1.71,localP.y)));
        diffuseColor.rgb*=1.-.19*film;
        roughnessFactor=mix(roughnessFactor,.08+.056*fleck.g,film);
        float bruise=0.;
        for(int i=0;i<4;i++){
          vec3 offset=(localP-dents[i].xyz)*vec3(.98,2.4,.98);
          bruise=max(bruise,dents[i].w*max(0.,1.-dot(offset,offset)));
        }
        if(bruise>0.&&vFinish.z<=0.){
          float along=localP.x-.82*localP.z;
          float scrape=localP.y+.088*along+.026*fleck.g;
          float gouge=abs(fract(scrape*11.+.22*sin(scrape*27.+along))-.5);
          float scratch=(1.-smoothstep(.02,.13,gouge))*smoothstep(.42,.64,fleck.r);
          scratch+=smoothstep(.61,.79,scar)*.67;
          vec3 metal=mix(vec3(.073,.035,.02),vec3(.97,.82,.62),smoothstep(.05,.12,gouge));
          diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.52*bruise),metal,clamp(bruise*3.1*scratch,0.,1.));
          roughnessFactor=mix(roughnessFactor,.73,bruise);
        }
        ${finish?.lamps??`totalEmissiveRadiance+=max(vFinish.z,0.)*diffuseColor.rgb*(1.+brake*step(diffuseColor.g,.13)*3.6);`}
      `)
      .replace('#include <opaque_fragment>',`
        ${finish?'':`float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),4.);
        outgoingLight+=rim*paintZone*vec3(.19,.178,.135)*(1.-dust);`}
        // Soft skylight under the louvers keeps the teal paint readable in shade.
        outgoingLight+=numbered*paintZone*diffuseColor.rgb*vec3(.11,.24,.255)*(1.-dust);
        outgoingLight+=smoothstep(.04,.40,vFinish.x)*jetLight(basinPoint,inverseTransformDirection(normal,viewMatrix));
        #include <opaque_fragment>`)
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=vFinish.x*(1.-dust*.7);')
  }
  m.userData.data=data
  return m
}

function wheel(detailed){
  const b=new Batch(),n=detailed?40:18
  // Lathed sidewalls and shoulders.
  const profile=[[0,.25],[.185,.25],[.226,.298],[.241,.38],[.22,.487],[.173,.55],[-.173,.55],[-.22,.487],[-.241,.38],[-.226,.298],[-.185,.25],[0,.25]]
  const tire=new T.LatheGeometry(profile.reverse().map(([y,x])=>new T.Vector2(x,y)),n)
  b.add(tire,0x211e1c,0,0,0,rubber,0,0,PI/2)
  function axle(c,r,l,x,f=metal){b.tube(c,[x-l,0,0],[x+l,0,0],r,r,f,n)}
  axle(black,.292,.195,0,rubber)
  for(const s of [-1,1]){
    axle(0xb28958,.282,.015,s*.196)
    axle(0x231e1f,.244,.016,s*.201)
    axle(0x80766a,.203,.005,s*.215,alloy)
    if(detailed){
      b.add(new T.TorusGeometry(.23,.009,5,n),chrome,s*.218,0,0,alloy,0,PI/2)
      for(let j=0;j<16;j++){
        const a=(j+.5)*PI/8
        b.tube(black,[s*.22,.18*cos(a),.18*sin(a)],[s*.222,.18*cos(a),.18*sin(a)],.011,.011,rubber,5)
      }
    }
    axle(iron,.118,.053,s*.221)
    axle(0x29201e,.079,.03,s*.258)
    for(let i=0;i<(detailed?8:5);i++){
      const a=i*PI*2/(detailed?8:5)
      b.box(iron,s*.237,.166*cos(a),.166*sin(a),.042,.152,.047,0,metal,a)
      if(detailed){
        b.tube(chrome,[s*.25,.097*cos(a),.097*sin(a)],[s*.289,.097*cos(a),.097*sin(a)],.015,.014,alloy,6)
        for(let j=0;j<3;j++){
          const v=a+j*PI/12
          b.box(cream,s*.222,.267*cos(v),.267*sin(v),.012,.013,.014,0,alloy,v)
        }
      }
    }
    if(detailed){
      for(const r of [.32,.45,.474])b.add(new T.TorusGeometry(r,.008,4,n),0x302725,s*(r>.44?.227:.238),0,0,rubber,0,PI/2)
    }
  }
  for(let i=0;i<(detailed?32:18);i++){
    const a=i*PI*2/(detailed?32:18)
    for(const s of [-1,1]){
      const t=a+s*.024
      b.box(i%3?0x292624:0x252120,s*.122,.551*cos(t),.551*sin(t),.218,.072,detailed?.073:.123,0,rubber,t)
      if(detailed)b.box(0x302a26,.217*s,.507*cos(t),.507*sin(t),.046,.102,.056,0,rubber,t)
    }
  }
  return b.build()
}
// The lower spring perch moves with the hub. Its upper end stays on the chassis.
function dampers(root){
  const b=new Batch(),helix=[]
  for(let i=0;i<=56;i++){
    const t=i/56,a=t*PI*14
    helix.push(V(.082*cos(a),.06+.345*t,.082*sin(a)))
  }
  b.add(new T.TubeGeometry(new T.CatmullRomCurve3(helix),56,.015,5,false),0xff8b18,0,0,0,metal)
  b.tube(chrome,[0,0,0],[0,.46,0],.033,.036,alloy,9)
  for(const y of [.04,.41])b.tube(iron,[0,y,0],[0,y+.031,0],.098,.098,metal,12)
  const springs=new T.InstancedMesh(b.build(),new T.MeshStandardMaterial({vertexColors:true,metalness:.59,roughness:.27}),4)
  springs.frustumCulled=false
  springs.instanceMatrix.setUsage(T.DynamicDrawUsage)
  root.add(springs)
  return springs
}
function chassis(b,pipes,hero){
  b.box(iron,0,.564,0,1.55,.32,4,.09,metal)
  b.box(black,0,.49,0,1.12,.2,3.8,0,rubber)
  for(const s of [-1,1]){
    for(const z of [-1.47,1.47]){
      if(s>0)b.tube(black,[-1.2,.56,z],[1.2,.56,z],.081,.081,metal)
      for(const v of [-1,1])b.tube(iron,[s*.39,.433,z+v*.365],[s*1.019,.431,z],.051,.045,metal,7)
      b.tube(chrome,[s*.41,.623,z-.212],[s*.971,.73,z],.041,.033,alloy,7)
      if(!hero)b.tube(0xff7121,[s*.895,.438,z],[s*.752,.953,z],.068,.071,metal)
    }
    b.tube(iron,[s*.99,.47,-.83],[s*.99,.47,.86],.059,.059,metal)
  }
  for(const {x,y,z} of pipes){
    b.tube(chrome,[x,y,1.44],[x,y,z-.012],.108,.113,alloy,18)
    b.tube(black,[x,y,z-.018],[x,y,z],.095,.095,rubber,18)
  }
}
function arches(b,C,id){
  for(const s of [-1,1])for(const z of [-1.47,1.47]){
    const a=new T.TorusGeometry(.684,.08,6,20,PI)
    a.rotateY(PI/2)
    b.add(a,black,s*1.092,.571,z,rubber)
    const outer=new T.TorusGeometry(.701,.063,6,20,PI)
    outer.rotateY(PI/2)
    b.add(outer,C,s*1.143,.60,z,paint)
    if(!id)for(let i=0;i<9;i++){
      const t=(i+1)*PI/10
      const y=.60+.701*sin(t),u=z+.701*cos(t)
      b.tube(iron,[s*1.186,y,u],[s*1.211,y,u],.017,.017,alloy,6)
    }
  }
}
// Tinted front shell. Only the nearest pane writes colour, never depth.
const windows=new T.MeshStandardMaterial({color:0x5b92a2,roughness:.115,metalness:.37,transparent:true,opacity:.397,depthWrite:false,envMapIntensity:1.55})
function glaze(group,geo){
  const window=new T.Mesh(geo,windows)
  window.receiveShadow=true
  group.add(window)
}
function cabin(b,x,y,z,id){
  const helmet=[0xff9926,0xc0e2ed,0xffdb94,0xeee7d9,0xc4432b,0xffb232][id]
  const ball=(c,w,h,l,a,e,f,m)=>{
    const g=new T.SphereGeometry(1,14,9)
    b.add(g.scale(w,h,l),c,x+a,y+e,z+f,m)
  }
  b.box(0x282624,x,y-.22,z+.175,.411,.54,.138,.062,rubber,-.15)
  b.box(0x171719,x,y+.002,z+.199,.218,.211,.085,.038,rubber)
  ball(0x20232b,.23,.228,.151,0,-.268,0,rubber)
  ball(helmet,.157,.171,.171,0,0,0,[.4,.225,.21])
  // Three concentric helmet panels wrap the tinted visor up to the pivots.
  const band=(shade,rise,extent,radius,finish)=>{
    const g=new T.SphereGeometry(1,18,4,PI-.06,PI+.12,rise,extent)
    g.scale(radius,radius*1.086,radius*1.16)
    b.add(g,shade,x,y,z,finish)
  }
  band(0x261d1e,1.08,.847,.162,rubber)
  band(0x14293c,1.145,.72,.166,glass)
  band(0xdac597,1.156,.042,.168,alloy)
  band(0x783c21,2.067,.099,.163,rubber)
  b.add(new T.TorusGeometry(.117,.012,5,14),0x241e1b,x,y-.115,z,rubber,PI/2)
  for(const s of [-1,1]){
    b.tube(0x2a2928,[s*.153+x,y-.018,z+.007],[s*.17+x,y-.018,z+.007],.041,.039,rubber,12)
    b.tube(chrome,[s*.17+x,y-.018,z+.007],[s*.175+x,y-.018,z+.007],.016,.016,alloy,8)
    b.tube(0x242225,[s*.145+x,y-.071,z+.039],[s*.143+x,y-.084,z-.056],.009,.008,rubber,6)
  }
  b.add(new T.TorusGeometry(.144,.017,5,16),black,x,y-.161,z-.347,rubber,-.36)
  b.box(0x252327,0,y-.255,z-.484,id===3?1.26:1.445,.171,.203,.037,rubber)
  for(const s of [-1,1]){
    b.tube(0xff5020,[x+s*.099,y-.122,z-.049],[x+s*.092,y-.345,z-.16],.028,.034,rubber,5)
    b.tube(0x24222a,[x+s*.169,y-.192,z],[x+s*.217,y-.278,z-.177],.065,.047,rubber,6)
    b.tube(0x353639,[x+s*.217,y-.278,z-.177],[x+s*.139,y-.128,z-.34],.052,.038,rubber,6)
    ball(helmet,.041,.046,.054,s*.14,-.125,-.349,rubber)
  }
}

function coupe(b,C,id,group){
  const hero=!id
  // Tapered waist, rolled shoulders and an early fastback roof.
  b.add(shell([[-2.44,.85,.67,.992],[-2.354,1.028,.60,1.121],[-1.94,1.115,.61,1.174],[-1.53,1.136,.59,1.19],[-.88,1.067,.55,1.163],[.12,1.055,.54,1.143],[.72,1.102,.555,1.185],[1.35,1.153,.59,1.236],[1.97,1.105,.61,1.198],[2.28,1.038,.638,1.164],[2.36,.98,.69,1.11]]),C,0,0,0,flank)
  cabin(b,.56,1.427,-.292,id)
  b.box(0x282124,0,1.195,-.04,1.67,.048,1.55,.02,rubber)
  for(const s of [-1,1]){
    b.tube(0x252326,[s*.681,1.171,.322],[-s*.577,1.568,.325],.024,.024,metal,7)
    b.tube(0x211c1b,[s*.739,1.49,.429],[s*.648,1.198,.927],.043,.056,rubber)
    b.tube(0x352c2a,[s*.747,1.156,-.781],[s*.734,1.594,-.534],.031,.025,rubber)
  }
  b.box(black,-.455,1.285,.095,.46,.427,.186,.063,rubber)
  glaze(group,shell([[-1.106,.905,1.134,1.174],[-.536,.807,1.134,1.591],[-.36,.797,1.134,1.657],[.431,.805,1.147,1.638],[.61,.829,1.149,1.593],[1.673,.929,1.15,1.204]]))
  b.add(shell([[-.567,.774,1.578,1.646],[-.36,.828,1.611,1.70],[.49,.834,1.598,1.677],[.666,.79,1.554,1.618]]),C,0,0,0,paint)
  for(const s of [-1,1]){
    const x=s*.808
    b.tube(C,[x,1.607,-.529],[s*.933,1.15,-1.156],.046,.056,paint)
    b.tube(C,[s*.828,1.615,.514],[s*.945,1.159,1.805],.078,.119,paint)
    b.tube(C,[s*.813,1.594,.465],[s*.918,1.148,.92],.053,.145,paint)
    b.tube(iron,[s*.803,1.61,.139],[s*.86,1.156,.128],.032,.04,metal)
    b.tube(chrome,[s*.938,1.179,-1.088],[s*.936,1.179,1.03],.019,.02,alloy)
    b.tube(black,[s*.916,1.189,-.79],[s*1.155,1.311,-.71],.028)
    b.box(C,s*1.194,1.32,-.705,.239,.138,.136,.045,paint)
    b.box(chrome,s*1.196,1.323,-.633,.184,.094,.007,0,alloy)
    b.box(iron,s*1.083,1.051,.473,.034,.045,.244,.011,metal)
    b.box(iron,s*1.081,.549,0,.101,.103,1.66,.018,metal)
    if(hero){
      b.tube(chrome,[s*.925,1.21,.86],[s*.945,1.211,1.975],.027,.023,alloy)
      b.box(iron,s*1.049,.896,-.684,.039,.517,.011)
    }
  }
  arches(b,C,id)
  // Recessed rear glass with individually angled slats and three rails.
  for(let i=0;i<10;i++){
    const t=i/9
    b.box(id?0x323133:0x22252a,0,1.709-t*.442,.532+t*1.176,1.498+t*.16,.034,.144,.012,metal,.085)
    b.box(id?iron:chrome,0,1.718-t*.442,.604+t*1.176,1.5+t*.16,hero?.022:.016,hero?.024:.018,0,alloy)
  }
  for(const x of [-.792,-.264,.264,.792]){
    b.tube(hero?chrome:iron,[x*.95,1.724,.509],[x*1.05,1.261,1.832],.014,.016,alloy,6)
  }
  b.box(black,0,.925,2.342,2.002,.418,.098,.048,metal)
  if(hero){
    b.box(0x0b928c,0,.922,2.401,1.172,.293,.074,.034,paint)
    for(let i=-13;i<=13;i++)b.box(C,i*.041,.922,2.444,.024,.253,.023,.009,paint)
    for(const s of [-1,1]){
      for(const [r,z,c,m] of [[.205,2.426,chrome,alloy],[.18,2.441,0x40262a,metal],[.15,2.454,0xa10a04,lamp],[.114,2.468,0xfb1104,lamp],[.078,2.476,0xff2206,lamp]]){
        b.tube(c,[s*.797,.931,z-.045],[s*.797,.931,z],r,r,m,24)
      }
      b.box(0xff8728,s*.577,.928,2.444,.053,.212,.04,.01,[.3,.21,.4])
    }
    b.box(C,0,1.177,2.225,2.1,.084,.173,.035,paint,-.171)
    b.box(iron,0,1.214,2.295,2.126,.04,.102,.015,metal,-.21)
  }else{
    b.box(red,0,.956,2.403,1.811,.092,.03,0,lamp)
    b.box(black,0,1.311,2.203,2.21,.08,.23,.024,metal)
    for(const s of [-1,1])b.box(iron,s*.695,1.224,2.178,.054,.213,.137)
  }
  for(const s of [-1,1]){
    b.box(chrome,s*.66,.691,2.492,.091,.323,.124,.03,alloy)
    b.box(chrome,s*1.017,.667,2.217,.118,.185,.446,.04,alloy)
    b.add(new T.TorusGeometry(.066,.015,6,16),red,s*.84,.51,2.418,metal)
  }
  b.box(chrome,0,.68,2.398,2.129,.185,.179,.048,alloy)
  b.box(iron,0,.622,2.482,1.109,.021,.015)
  b.box(0x48362c,0,.633,2.487,2.03,.024,.013,0,metal)
  b.box(0xfff0cc,0,.739,2.484,1.99,.016,.013,0,alloy)
  b.box(black,0,.892,-2.433,1.82,.33,.083,.035,metal)
  for(let i=0;i<6;i++)b.box(iron,0,.8+i*.038,-2.484,1.107,.018,.024)
  for(const s of [-1,1])for(const x of [.649,.873]){
    b.tube(chrome,[x*s,.922,-2.398],[x*s,.922,-2.498],.116,.116,alloy,20)
    b.tube(cream,[x*s,.922,-2.496],[x*s,.922,-2.512],.086,.092,[.4,.15,1.5],20)
  }
  b.box(chrome,0,.667,-2.41,1.989,.165,.20,.042,alloy)
  b.box(C,0,1.221,-1.632,.847,.144,.81,.065,paint,-.069)
  b.box(black,0,1.236,-2.031,.699,.068,.025)
  if(hero)livery(group)
}
function livery(group){
  const badge=decal('badge')
  quad(group,badge,.492,.235,0,.898,2.472)
}


function rival(b,C,id,group){
  const redster=id===2,bug=id===3,van=id===4
  b.box(iron,0,.62,0,1.63,.32,4,.041,metal)
  if(redster){
    const dome=(start,end)=>new T.SphereGeometry(1,28,12,0,PI*2,start,end-start).scale(.904,.721,1.782).translate(0,1.065,.271)
    b.add(dome(1.34,PI),C,0,0,0,paint)
    b.add(dome(0,.676),C,0,0,0,paint)
    glaze(group,dome(.67,1.35))
    cabin(b,.266,1.438,-.127,id)
    for(const s of [-1,1]){
      b.tube(C,[.487*s,1.614,-.264],[s*.715,1.209,-.747],.05)
      b.tube(C,[.515*s,1.617,.635],[s*.762,1.222,1.13],.073)
    }
    b.box(C,0,.91,-1.67,1.287,.63,1.205,.108,paint)
    b.box(black,0,1.306,1.819,.637,.213,.129,0,metal,.36)
    for(let i=0;i<5;i++)b.box(chrome,(i-2)*.107,1.287,1.89,.025,.225,.043,0,alloy,.36)
    b.box(chrome,0,1.116,1.917,1.27,.048,.193,0,metal)
    b.tube(chrome,[-.71,.924,2.1],[.71,.924,2.1],.215,.215,alloy,24)
    for(const s of [-1,1])b.add(new T.TorusGeometry(.221,.031,6,18),iron,s*.46,.924,2.10,metal,0,PI/2)
  }else if(bug){
    cabin(b,.329,1.49,-.13,id)
    for(const s of [-1,1]){
      const points=[[s*.94,.81,-1.8],[s*.74,1.735,-.26],[s*.74,1.835,.615],[s*.96,.86,1.832],[s*.94,.81,-1.8]]
      for(let i=1;i<points.length;i++)b.tube(black,points[i-1],points[i],.072,.072,metal)
      b.tube(black,points[2],[-s*.94,.76,1.23],.047)
      b.box(C,s*.714,.998,-.16,.104,.502,1.9,.023,paint)
      b.box(black,s*.334,1.185,.285,.58,.884,.262,.074,rubber)
      b.tube(iron,[s*.753,1.828,.615],[s*.753,.704,.838],.046)
    }
    b.box(C,0,.893,-1.552,1.687,.262,1.11,.039,paint)
    b.box(black,0,1.794,.609,1.553,.114,.117)
    b.box(iron,0,.805,1.597,1.223,.541,.691,.068,metal)
    for(const s of [-1,1]){
      b.tube(0xb67831,[s*.571,1.076,.495],[s*.542,1.181,1.662],.148,.136,metal,12)
    }
    for(let i=0;i<5;i++)b.box(black,0,.667+i*.078,1.944,.81,.04,.055)
  }else{
    b.box(C,0,.968,0,2.022,.677,4.582,.106,paint)
    cabin(b,.421,1.634,-.695,id)
    glaze(group,shell([[-1.355,.82,1.273,1.88],[-1.198,.871,1.27,1.90],[.164,.875,1.27,1.895],[.202,.86,1.268,1.867]]))
    b.box(C,0,1.937,-.528,1.944,.162,1.63,.048,paint)
    for(const s of [-1,1]){
      b.box(C,s*.922,1.543,-1.31,.127,.876,.156,.036,paint,-.12)
      b.box(C,s*.893,1.591,.189,.132,.737,.149,0,paint)
      b.box(iron,s*.856,1.429,.629,.094,1.179,.122,0,metal,.46)
      b.box(iron,s*.967,1.343,1.338,.12,.166,1.99,0,metal)
    }
    arches(b,C,id)
    if(van){
      b.box(C,0,1.639,1.02,2.19,1.864,2.691,.113,paint)
      for(const s of [-1,1]){
        b.box(black,s*.508,1.975,2.361,.872,.643,.089,.065,glass)
        b.box(iron,s*1.001,2.537,1.1,.123,.427,2.7)
        b.box(iron,0,2.537,1.11+s*1.29,2.155,.427,.088)
      }
      b.tube(black,[0,1.337,2.331],[0,1.337,2.701],.483,.483,rubber,22)
      b.box(red,.69,1.348,2.485,.471,.677,.318,.074,metal)
      b.box(iron,.695,1.358,2.657,.462,.075,.079)
      b.box(iron,.72,1.696,2.53,.237,.07,.111)
      for(const s of [-1,1]){
        b.tube(iron,[s*.88,1.746,2.416],[s*.88,2.23,2.416],.023)
        b.tube(iron,[s*.61,1.746,2.416],[s*.61,2.23,2.416],.02)
        b.box(iron,s*.59,1.705,2.423,.772,.049,.048)
        b.box(iron,s*.59,2.241,2.423,.772,.049,.048)
        b.box(iron,s*1.086,1.312,.892,.036,.14,2.424)
        b.box(red,s*1.086,1.464,.892,.036,.044,2.424)
        b.box(black,s*1.012,1.53,2.329,.082,1.921,.083)
        b.tube(iron,[s*.87,2.83,-.2],[s*.87,2.83,2.45],.047)
        b.box(0x9b4726,s*.57,2.729,1.185,.758,.512,1.61,.042)
        b.box(iron,s*.55,2.776,1.335,.812,.50,.078)
      }
      for(let j=0;j<20;j++){
        const a=j*PI/10
        b.box(0x252326,cos(a)*.476,1.337+sin(a)*.476,2.528,.075,.114,.361,0,rubber,0,0,a)
      }
      b.tube(iron,[0,1.337,2.685],[0,1.337,2.735],.288,.276,metal,18)
      b.tube(chrome,[0,1.337,2.736],[0,1.337,2.77],.116,.114,alloy,8)
      for(const u of [-.916,-.543])b.box(iron,u,1.645,2.547,.035,2.154,.039)
      for(let k=0;k<8;k++)b.box(iron,-.729,.774+k*.256,2.549,.384,.048,.045)
      b.box(iron,0,2.431,2.372,1.929,.094,.12)
      b.box(iron,0,2.525,2.399,.143,.1,.152)
    }else{
      b.box(black,0,1.289,1.375,1.688,.143,1.705)
      b.tube(black,[0,1.333,1.41],[0,1.66,1.41],.603,.603,rubber,22)
      b.box(iron,0,1.324,2.25,2.102,.171,.149)
    }
  }
  if(!redster)for(let i=-2;i<=2;i++){
    const y=van?2.846:bug?1.952:2.16,z=van?1.25:0
    b.tube(iron,[i*.309,y,z+.133],[i*.309,y,z-.132],.131,.131,metal)
    b.tube(cream,[i*.309,y,z-.133],[i*.309,y,z-.144],.102,.099,lamp)
  }
  for(const s of [-1,1])b.box(red,s*.838,.904,van?2.405:2.324,.216,.147,.093,.027,lamp)
  b.box(chrome,0,.604,2.307,2.068,.14,.212,.04,alloy)
}

function raisedLetters(material){
  const map=decal('letters')
  material.userData.letters=map
  material.onBeforeCompile=s=>{
    s.uniforms.stencil={value:map}
    s.vertexShader='varying vec3 sidewall;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsidewall=position;')
    s.fragmentShader='varying vec3 sidewall;uniform sampler2D stencil;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 uv1=vec2(-sidewall.z*sign(sidewall.x),sidewall.y)+.5;
      float logo=texture2D(stencil,uv1).a*smoothstep(.204,.226,abs(sidewall.x));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.69,.581,.413),logo*.92);
    `)
  }
}
const wheels={}
let shadowTexture
function pennant(b,root){
  b.tube(black,[-.968,1.052,1.884],[-1.001,2.797,2.011],.021,.009)
  b.tube(iron,[-.968,1.052,1.884],[-.968,1.433,1.921],.051,.032,metal)
  const map=decal('pennant')
  const g=new T.PlaneGeometry(1,1,16,5)
  const m=new T.Mesh(g,new T.MeshBasicMaterial({map,side:T.DoubleSide}))
  m.material.userData.translucent=.32
  root.add(m);m.frustumCulled=false
  return (time,speed)=>{
    const a=g.attributes.position
    for(let i=0;i<a.count;i++){
      const u=1-g.attributes.uv.getX(i),v=g.attributes.uv.getY(i)
      const wave=sin(u*7-time*(5+speed*.067)+v*.42)
      a.setXYZ(i,-1-u*(.724-.196*speed/74),2.446+v*.348+u*(wave*.054+.032),2+u*(.209+speed*.013+.065*wave+.143*u))
    }
    a.needsUpdate=true
  }
}
function contactMap(){
  return shadowTexture??=decal('contact')
}
export function vehicle(scene,car,strata){
  const id=car.id,hero=id===0,C=car.t.paint
  const root=new T.Group(),body=new T.Group(),b=new Batch(),m=customFinish(strata,hero)
  root.add(body);scene.add(root)
  const pipes=tailpipes(id)
  chassis(b,pipes,hero)
  if(id<2)coupe(b,C,id,body)
  else rival(b,C,id,body)
  const flag=hero?pennant(b,body):null
  const mesh=b.mesh(body,m)
  const tireMat=new T.MeshStandardMaterial({roughness:.66,metalness:.23,vertexColors:true})
  if(hero)raisedLetters(tireMat)
  const tires=new T.InstancedMesh(wheels[hero]??=wheel(hero),tireMat,4)
  tires.receiveShadow=true
  tires.instanceMatrix.setUsage(T.DynamicDrawUsage)
  tires.boundingSphere=new T.Sphere(V(0,.58,0),2.72)
  root.add(tires)
  const springs=hero?dampers(root):null
  const w=new T.Object3D()
  const shade=quad(scene,contactMap(),3.83,6.37,0,0,0,0,-PI/2)
  shade.material.polygonOffset=true;shade.material.polygonOffsetFactor=-1
  const distant=new Batch()
  if(hero){
    // Low preset uses one draw in the mirror, including tread and lamps.
    distant.box(C,0,.91,0,2.18,.66,4.76,.11)
    distant.box(black,0,1.42,0,1.72,.44,2.33,.08)
    distant.box(C,0,1.66,0,1.71,.105,1.26)
    distant.box(chrome,0,.67,2.403,2.13,.18,.18)
    for(const s of [-1,1])distant.tube(red,[s*.797,.93,2.37],[s*.797,.93,2.46],.17,.17,metal,12)
    for(const [x,z] of contacts)distant.tube(black,[x*.88,.58,z],[x*1.36,.58,z],.58,.58,rubber,12)
  }else{
    distant.box(C,0,.915,0,id===3?1.55:2.16,id===3?.37:.69,4.53,.1)
    if(id===2)distant.add(new T.SphereGeometry(1,10,6).scale(.903,.725,1.729),C,0,1.05,.26)
    else if(id===3){
      for(const s of [-1,1]){
        distant.tube(black,[s*.88,1,-1.49],[s*.73,1.83,.57],.082)
        distant.tube(black,[s*.73,1.83,.57],[-s*.72,.84,1.42],.078)
      }
      distant.box(iron,0,1.82,.57,1.57,.14,.16)
    }else{
      distant.box(0x202126,0,1.453,-.41,1.78,id===1?.49:.842,id===1?2.36:1.75,.104)
      distant.box(C,0,id===1?1.63:1.94,-.48,1.85,.133,1.42)
      if(id===4){
        distant.box(C,0,1.66,1.02,2.17,1.91,2.7,.1)
        for(const s of [-1,1]){
          distant.box(black,s*.512,1.959,2.384,.86,.625,.067)
          distant.box(iron,s*.882,2.69,1.1,.084,.257,2.62)
          distant.box(0x9b4726,s*.557,2.819,1.09,.73,.407,1.57)
          distant.box(iron,s*.572,2.82,1.18,.755,.45,.086)
        }
        distant.tube(black,[0,1.34,2.38],[0,1.34,2.7],.52,.52,rubber,12)
        distant.tube(iron,[0,1.34,2.69],[0,1.34,2.74],.265,.265,metal,10)
        distant.box(red,.69,1.348,2.485,.471,.677,.318)
        for(const u of [-.916,-.543])distant.box(iron,u,1.645,2.547,.035,2.154,.039)
        for(let k=0;k<8;k++)distant.box(iron,-.729,.774+k*.256,2.549,.384,.048,.045)
      }else if(id===5){
        distant.box(black,0,1.314,1.246,1.7,.125,1.47)
        distant.tube(black,[0,1.33,1.42],[0,1.57,1.42],.59,.59,rubber,12)
        for(let j=-2;j<=2;j++)distant.box(iron,j*.301,2.125,0,.227,.232,.186)
      }else{
        distant.box(black,0,.924,2.283,2,.365,.117)
        distant.box(red,0,.942,2.359,1.76,.115,.041)
        distant.box(black,0,1.313,2.181,2.214,.073,.239)
        distant.box(0x1e1e21,0,1.416,1.121,1.635,.121,1.276,0,metal,.355)
      }
    }
    distant.box(chrome,0,.642,2.371,2.064,.154,.206)
    if(id===2)distant.tube(chrome,[-.69,.921,2.17],[.69,.921,2.17],.228,.228,alloy,10)
    for(const s of [-1,1])distant.box(0xff3512,s*.79,.927,id===4?2.412:2.297,.333,.106,.12)
    for(const [x,z] of contacts)distant.tube(black,[x*.918,.58,z],[x*1.39,.58,z],.597,.597,undefined,10)
  }
  const lod=distant.mesh(root,tireMat,false)
  root.userData.reflect=true
  root.userData.reflectDistant=enabled=>{
    body.visible=tires.visible=!enabled
    if(springs)springs.visible=!enabled
    lod.visible=enabled
  }
  // Draw the opaque car before the ground material. Covered pixels can fail
  // early depth testing instead of running the terrain shader behind it.
  mesh.renderOrder=tires.renderOrder=-2
  return {root,body,pipes,mesh,tires,shade,update(c,time,d,level,show=true){
    root.visible=show&&d<254;shade.visible=show&&d<85
    if(!root.visible)return
    const near=hero||d<[19,30,39,55][level]
    lod.visible=!near
    root.userData.full=near
    body.visible=near
    root.position.set(c.x,c.y,c.z)
    // A small additional suspension stroke, without changing tire contact.
    body.rotation.x=.011*c.squat
    root.rotation.set(c.pitch,-c.yaw,c.roll,'YXZ')
    if(flag)flag(time,abs(c.v))
    if(shade.visible){
      shade.position.set(c.x,elevation(c.x,c.z)+.037,c.z)
      shade.rotation.set(c.pitch-PI/2,-c.yaw,0,'YXZ')
      shade.material.opacity=clamp(1-(c.y-elevation(c.x,c.z))*.42)
    }
    m.userData.data.dents.value=c.dents
    m.userData.data.mud.value=c.mud
    m.userData.data.wetness.value=c.wetness
    m.userData.data.wear.value=c.dust;m.userData.data.brake.value=c.braking?1:0
    mesh.castShadow=hero||d<16+level*5
    tires.visible=near
    if(near){
      tires.castShadow=level>1&&(hero||d<12)
      for(let i=0;i<4;i++){
        const [x,z]=contacts[i]
        if(springs){
          w.position.set(x*.866,.436+c.wheel[i],z)
          w.rotation.set(0,0,x*.30)
          w.scale.y=1-c.wheel[i]/.44;w.updateMatrix()
          springs.setMatrixAt(i,w.matrix)
          w.scale.y=1
        }
        w.position.set(x*tireOffset,.585+c.wheel[i],z)
        w.rotation.set(c.spin,i<2?-c.steer*.421:0,0,'YXZ')
        w.updateMatrix()
        tires.setMatrixAt(i,w.matrix)
      }
      if(springs)springs.instanceMatrix.needsUpdate=true
      tires.instanceMatrix.needsUpdate=true
    }
  }}
}
