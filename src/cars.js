import * as T from 'three'
import {V,raw,color,Batch,canvasMap,quad} from './mesh.js'
import {sin,cos,PI,clamp,mix,abs,rng,elevation} from './course.js'
import {contacts} from './race.js'

const alloy=[.91,.158,0],metal=[.65,.32,0],paint=[.47,.24,0],glass=[.57,.108,0],rubber=[.03,.86,0]
const chrome=0xefe9d7,iron=0x4c4947,black=0x161415,seal=0x101419,cream=0xffedc4,red=0xe81c08
const lamp=[.24,.19,1.28]
function shell(rows){
  const pos=[],idx=[]
  let n
  for(const [z,w,b,t,r=.08] of rows){
    const R=Math.min(r,(t-b)*.47)
    const ring=[[-w+R,b],[w-R,b],[w-R*.24,b+R*.24],[w,b+R],[w,t-R],[w-R*.26,t-R*.22],[w-R,t],[w*.66,t+.023],[0,t+.031],[-w*.66,t+.023],[-w+R,t],[-w+R*.26,t-R*.22],[-w,t-R],[-w,b+R],[-w+R*.24,b+R*.24]]
    for(const [x,y] of ring)pos.push(x,y,z)
    n=ring.length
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
  const data={wear:{value:0},brake:{value:0},grit:{value:map}}
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,data)
    s.vertexShader='attribute vec3 finish; varying vec3 vFinish, localP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vFinish=finish;localP=position;')
    s.fragmentShader='varying vec3 vFinish, localP;uniform float wear,brake;uniform sampler2D grit;\n'+s.fragmentShader
      .replace('#include <roughnessmap_fragment>',`
        vec2 uv0=vec2(localP.x+localP.z*.859,localP.y+localP.x*.42);
        vec3 fleck=texture2D(grit,uv0*.71).rgb;
        float scar=texture2D(grit,uv0*vec2(.8,8.4)).b;
        float paintZone=step(.4,vFinish.x)*(1.-step(.55,vFinish.x));
        float chip=paintZone*smoothstep(.679,.769,fleck.r*.44+scar*.56+.225*max(0.,1.35-localP.y));
        float dust=clamp((1.36-localP.y)*(.151+wear)*(.45+fleck.g)+.064*fleck.b,0.,.72);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.132,.043,.018),chip);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.163,.061),dust*step(vFinish.z,.1));
        float roughnessFactor=clamp(vFinish.y+dust*.42+chip*.35+.058*(fleck.b-.5),.08,1.);
        totalEmissiveRadiance+=vFinish.z*diffuseColor.rgb*(1.+brake*step(diffuseColor.g,.13)*3.6);
      `)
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
    axle(0x231e1f,.244,.017,s*.203)
    axle(iron,.118,.053,s*.221)
    axle(0x29201e,.079,.03,s*.258)
    for(let i=0;i<(detailed?8:5);i++){
      const a=i*PI*2/(detailed?8:5)
      b.box(iron,s*.223,.166*cos(a),.166*sin(a),.048,.152,.051,0,metal,a)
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
function chassis(b,base,hero){
  b.box(iron,0,.564,0,1.55,.32,4,.09,metal)
  b.box(black,0,.49,0,1.12,.2,3.8,0,rubber)
  for(const s of [-1,1]){
    for(const z of [-1.47,1.47]){
      b.tube(black,[-1.2,.56,z],[1.2,.56,z],.081,.081,metal)
      b.tube(chrome,[s*.46,.43,z],[s*.95,.99,z-.17],.047,.047,alloy)
      b.tube(0xff5d1b,[s*.65,.61,z],[s*.90,.91,z-.13],.073,.073,metal)
      if(hero)for(let k=0;k<8;k++)b.add(new T.TorusGeometry(.098,.014,4,10),0xff8b18,s*(.63+k*.039),.62+k*.044,z-k*.019,metal,0,0,-s*.72)
    }
    b.tube(iron,[s*.99,.47,-.83],[s*.99,.47,.86],.059,.059,metal)
    if(hero||base===1){
      for(const j of [0,1]){
        const x=s*(.475+j*.222)
        b.tube(chrome,[x,.42,1.44],[x,.42,2.52],.108,.113,alloy,18)
        b.tube(black,[x,.42,2.514],[x,.42,2.532],.095,.095,rubber,18)
      }
    }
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
function coupe(b,C,id,group){
  const hero=!id
  // Tapered waist, rolled shoulders and an early fastback roof.
  b.add(shell([[-2.44,.85,.67,.992],[-2.354,1.028,.60,1.121],[-1.94,1.115,.61,1.174],[-1.53,1.136,.59,1.19],[-.88,1.067,.55,1.163],[.12,1.055,.54,1.143],[.72,1.102,.555,1.185],[1.35,1.153,.59,1.236],[1.97,1.105,.61,1.198],[2.28,1.038,.638,1.164],[2.36,.98,.69,1.11]]),C,0,0,0,paint)
  b.add(shell([[-1.106,.905,1.134,1.174],[-.536,.807,1.134,1.591],[-.36,.797,1.134,1.657],[.431,.805,1.147,1.638],[.61,.829,1.149,1.593],[1.673,.929,1.15,1.204]]),0x102231,0,0,0,glass)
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
    for(let i=0;i<2;i++)b.box(cream,s*1.074,.678+i*.069,0,.032,i?.024:.071,1.69,0,paint)
    b.box(iron,s*1.081,.549,0,.101,.103,1.66,.018,metal)
    if(hero){
      b.tube(chrome,[s*.925,1.21,.86],[s*.945,1.211,1.975],.027,.023,alloy)
      b.box(iron,s*1.049,.896,-.684,.039,.517,.011)
    }
  }
  arches(b,C,id)
  // Recessed rear glass with individually angled slats and three rails.
  b.box(seal,0,1.442,1.107,1.552,.065,1.317,.026,glass,.355)
  for(let i=0;i<10;i++){
    const t=i/9
    b.box(id?0x323133:0x22252a,0,1.709-t*.442,.532+t*1.176,1.498+t*.16,.034,.144,.012,metal,.085)
    b.box(id?iron:chrome,0,1.718-t*.442,.604+t*1.176,1.5+t*.16,.016,.018,0,alloy)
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
  const badge=canvasMap(512,244,(c,w,h)=>{
    c.fillStyle='#242123';c.fillRect(0,0,w,h);c.lineWidth=12;c.strokeStyle='#e7d2a3';c.strokeRect(8,8,496,228)
    c.fillStyle='#fbcb78';c.textAlign='center';c.font='bold 34px sans-serif';c.fillText('A R I Z O N A',256,56)
    c.font='900 151px sans-serif';c.fillStyle='#fff2ca';c.fillText('DR 07',256,196)
  })
  quad(group,badge,.492,.235,0,.898,2.472)
  const num=canvasMap(512,344,(c,w,h)=>{
    c.textAlign='center';c.translate(256,0);c.transform(1,0,-.18,1,29,0)
    c.font='900 298px sans-serif';c.fillStyle='#113837';c.fillText('07',0,302)
    c.fillStyle='#fff2cf';c.fillText('07',-10,291)
    c.fillRect(-238,74,60,29);c.fillRect(-241,118,39,22)
  })
  for(const s of [-1,1])quad(group,num,.866,.553,s*1.083,.912,-.051,s*PI/2)
}


function rival(b,C,id){
  const redster=id===2,bug=id===3,van=id===4
  b.box(iron,0,.62,0,1.63,.32,4,.041,metal)
  if(redster){
    const base=new T.SphereGeometry(1,28,15)
    base.scale(.904,.721,1.782)
    b.add(base,C,0,1.065,.271,paint)
    b.box(C,0,.91,-1.67,1.287,.63,1.205,.108,paint)
    b.box(0x151b21,0,1.493,-.429,1.44,.471,.646,.13,glass,.205)
    b.box(black,0,1.306,1.819,.637,.213,.129,0,metal,.36)
    for(let i=0;i<5;i++)b.box(chrome,(i-2)*.107,1.287,1.89,.025,.225,.043,0,alloy,.36)
    b.box(chrome,0,1.116,1.917,1.27,.048,.193,0,metal)
    b.tube(chrome,[-.71,.924,2.1],[.71,.924,2.1],.215,.215,alloy,24)
    for(const s of [-1,1])b.add(new T.TorusGeometry(.221,.031,6,18),iron,s*.46,.924,2.10,metal,0,PI/2)
  }else if(bug){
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
      b.tube(chrome,[s*.396,.63,1.418],[s*.41,.637,2.388],.115,.121,alloy)
      b.tube(black,[s*.41,.637,2.381],[s*.41,.637,2.399],.095,.096)
    }
    for(let i=0;i<5;i++)b.box(black,0,.667+i*.078,1.944,.81,.04,.055)
  }else{
    b.box(C,0,.968,0,2.022,.677,4.582,.106,paint)
    b.box(seal,0,1.539,-.573,1.77,.698,1.595,.117,glass)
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
  const map=canvasMap(512,512,c=>{
    c.translate(256,256);c.fillStyle='#ffedcd'
    for(const text of ['D U N E   S P O R T','R A L L Y   M / T']){
      c.save();c.font='900 30px Barlow, sans-serif';c.textAlign='center'
      c.rotate(-(text.length-1)*.046)
      for(const ch of text){c.fillText(ch,0,-184);c.rotate(.092)}
      c.restore();c.rotate(PI)
    }
    for(let i=0;i<2;i++){
      c.rotate(PI)
      for(let j=0;j<3;j++)c.fillRect(184,-22+j*15,18,8)
    }
  })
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
  const map=canvasMap(384,168,(c,w,h)=>{
    c.fillStyle='#ff5a14';c.fillRect(0,0,w,h)
    c.fillStyle='#ffe7ac'
    for(let i=0;i<4;i++)for(let j=0;j<6;j++)if((i+j)%2===0)c.fillRect(259+i*28,j*28,28,28)
    c.fillStyle='#431f13';c.font='italic 900 127px sans-serif';c.fillText('07',45,132)
  })
  const g=new T.PlaneGeometry(1,1,16,5)
  const m=new T.Mesh(g,new T.MeshBasicMaterial({map,side:T.DoubleSide}))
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
  return shadowTexture??=canvasMap(128,256,(c,w,h)=>{
    c.scale(1,2)
    const g=c.createRadialGradient(64,64,5,64,64,64)
    g.addColorStop(0,'rgba(9,3,1,.95)');g.addColorStop(.59,'rgba(9,3,1,.81)');g.addColorStop(.84,'rgba(15,4,0,.38)');g.addColorStop(1,'rgba(20,6,0,0)')
    c.fillStyle=g;c.fillRect(0,0,w,h)
  })
}
export function vehicle(scene,car,strata){
  const id=car.id,hero=id===0,C=car.t.paint
  const root=new T.Group(),body=new T.Group(),b=new Batch(),m=customFinish(strata,hero)
  root.add(body);scene.add(root)
  chassis(b,id,hero)
  if(id<2)coupe(b,C,id,body)
  else rival(b,C,id)
  const flag=hero?pennant(b,body):null
  const mesh=b.mesh(body,m)
  const tireMat=new T.MeshStandardMaterial({roughness:.66,metalness:.23,vertexColors:true})
  if(hero)raisedLetters(tireMat)
  const tires=new T.InstancedMesh(wheels[hero]??=wheel(hero),tireMat,4)
  tires.receiveShadow=true
  tires.instanceMatrix.setUsage(T.DynamicDrawUsage)
  tires.boundingSphere=new T.Sphere(V(0,.58,0),2.72)
  root.add(tires)
  const w=new T.Object3D()
  const shade=quad(scene,contactMap(),3.83,6.37,0,0,0,0,-PI/2)
  shade.material.polygonOffset=true;shade.material.polygonOffsetFactor=-1
  const distant=new Batch()
  if(!hero){
    distant.box(C,0,.915,0,2.2,.807,4.628,.1)
    distant.box(0x202126,0,1.444,-.159,1.852,id===4?1.85:.699,2.489,.117)
    for(const [x,z] of contacts)distant.tube(black,[x*.918,.58,z],[x*1.39,.58,z],.597,.597,undefined,10)
  }
  const lod=hero?null:distant.mesh(root,tireMat,false)
  return {root,shade,update(c,time,d,level,show=true){
    root.visible=show&&d<254;shade.visible=show&&d<85
    if(!root.visible)return
    const near=hero||d<38+level*14
    if(lod)lod.visible=!near
    body.visible=near
    root.position.set(c.x,c.y,c.z)
    root.rotation.set(c.pitch,-c.yaw,c.roll,'YXZ')
    if(flag)flag(time,abs(c.v))
    if(shade.visible){
      shade.position.set(c.x,elevation(c.x,c.z)+.037,c.z)
      shade.rotation.set(c.pitch-PI/2,-c.yaw,0,'YXZ')
      shade.material.opacity=clamp(1-(c.y-elevation(c.x,c.z))*.42)
    }
    m.userData.data.wear.value=c.dust;m.userData.data.brake.value=c.braking?1:0
    mesh.castShadow=hero||d<16+level*5
    tires.visible=near
    if(near){
      tires.castShadow=level>1&&(hero||d<15)
      for(let i=0;i<4;i++){
        const [x,z]=contacts[i]
        w.position.set(x*1.124,.585+c.wheel[i],z)
        w.rotation.set(c.spin,i<2?-c.steer*.421:0,0,'YXZ')
        w.updateMatrix()
        tires.setMatrixAt(i,w.matrix)
      }
      tires.instanceMatrix.needsUpdate=true
    }
  }}
}
