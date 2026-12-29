#include <common>
#include <packing>
#include <shadowmap_pars_fragment>
varying vec3 world,nrm;
varying vec2 path;
#ifndef CLIFF
varying float baseAO;
#include <jet_light>
#endif
uniform sampler2D strata,playa;
#include <basin_light>
uniform float time;
uniform float quality;
float shadows(){
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
    DirectionalLightShadow sd=directionalLightShadows[0];
    if(quality<.5){
      // Low interpolates four depth comparisons over a single texel.
      vec3 p=vDirectionalShadowCoord[0].xyz/vDirectionalShadowCoord[0].w;
      if(any(greaterThan(abs(p-.5),vec3(.5))))return 1.;
      vec2 texel=1./sd.shadowMapSize;
      vec2 f=fract(p.xy*sd.shadowMapSize-.5);
      vec2 uv=p.xy-f*texel;
      float z=p.z+sd.shadowBias;
      float a=mix(texture2DCompare(directionalShadowMap[0],uv,z),
                  texture2DCompare(directionalShadowMap[0],uv+vec2(texel.x,0.),z),f.x);
      float b=mix(texture2DCompare(directionalShadowMap[0],uv+vec2(0.,texel.y),z),
                  texture2DCompare(directionalShadowMap[0],uv+texel,z),f.x);
      return mix(1.,mix(a,b,f.y),sd.shadowIntensity);
    }
    return getShadow(directionalShadowMap[0],sd.shadowMapSize,sd.shadowIntensity,sd.shadowBias,sd.shadowRadius,vDirectionalShadowCoord[0]);
  #else
    return 1.;
  #endif
}
void main(){
  vec3 v=cameraPosition-world;
  float d=length(v);
  v/=max(.01,d);
  vec3 n=normalize(nrm);
  float light=1.,spec=0.,ao=1.;
  vec3 pigment;
  #ifdef CLIFF
    vec3 p=world;
    vec3 w=pow(abs(n),vec3(3.));
    w/=dot(w,vec3(1.));
    float flow=texture2D(strata,p.xz*.011).r;
    p.y+=flow*2.+sin(p.x*.009+p.z*.013)*2.4;
    vec3 tex=texture2D(strata,p.zy*vec2(.036,.024)).rgb*w.x+
      texture2D(strata,p.xz*.042).rgb*w.y+texture2D(strata,p.xy*vec2(.036,.024)).rgb*w.z;
    vec3 layer=texture2D(strata,vec2(p.y*.058,flow*.06+tex.b*.017)).rgb;
    float band=smoothstep(.22,.7,layer.r*.8+layer.g*.25);
    float seam=smoothstep(.24,.38,layer.b*.7+tex.b*.33);
    pigment=mix(vec3(.241,.045,.018),vec3(.907,.29,.089),band*.8+tex.r*.22);
    pigment=mix(pigment,vec3(.98,.54,.24),.32*smoothstep(.73,.88,layer.g)+max(0.,n.y)*.24);
    ao=path.x*(.72+seam*.28)*(.52+tex.g*.87)*(.8+.34*tex.b);
    if(quality>.5){
      // A height gradient on the actual triangle avoids seams at triplanar joins.
      float incision=abs(fract(.093*(p.x+p.z*.724)+.19*flow+tex.r*.167+tex.b*.026)-.5);
      float crack=(1.-smoothstep(.005,.017+fwidth(incision),incision))*smoothstep(.26,.65,tex.g);
      float recess=(1.-seam)*.57+crack;
      float height=.82*layer.r+.28*tex.r+.25*tex.g+.085*tex.b-.145*recess;
      vec3 dx=dFdx(world),dy=dFdy(world),s=cross(dy,n),t=cross(n,dx);
      float det=dot(dx,s);
      vec3 grad=(s*dFdx(height)+t*dFdy(height))*sign(det)/max(1e-6,abs(det));
      float relief=(1.-smoothstep(66.,284.,d))*.78;
      n=normalize(n-grad*relief/max(1.,length(grad)*.85));
      ao*=1.-recess*.52*relief;
    }else n=normalize(n+(tex.bgr-.5)*vec3(.42,.65,.38));
    light=.055+max(0.,dot(n,sunlight))*1.44*cliffLight(world+n*.46);
  #else
    vec2 p=world.xz;
    vec3 landscape=texture2D(strata,p*.009).rgb;
    vec3 patches=texture2D(strata,p*.041+landscape.gr*.08).rgb;
    float track=1.-smoothstep(8.,13.,path.x+patches.b*2.-landscape.g);
    float wash=1.-smoothstep(3.,7.,path.y+patches.b*2.);
    track=max(track,wash*.8);
    float close=1.-smoothstep(22.,78.,d);
    vec2 tile=p*.116+(patches.rg-.5)*.121+(landscape.rg-.5)*.447;
    vec3 clay=texture2D(playa,tile).rgb;
    if(quality>1.5)clay=texture2D(playa,tile+v.xz*(clay.b-.5)*.0024*(1.-smoothstep(10.,21.,d))).rgb;
    if(quality>.5){
      // Independent, rotated bedding with the normals brought back to world XZ.
      const mat2 turn=mat2(.8,.6,-.6,.8);
      vec3 other=texture2D(playa,turn*p*.0813+landscape.br*.48+patches.gr*.11).rgb;
      other.rg=transpose(turn)*(other.rg-.5)+.5;
      clay=mix(clay,other,smoothstep(.367,.647,patches.r*.59+landscape.b*.41));
    }
    vec3 grain=texture2D(strata,p*.52).rgb;
    float cracks=clamp(.24+1.6*patches.g-.43*landscape.r,0.,1.)*close;
    float chips=texture2D(strata,p*1.94).b;
    vec2 tilt=(clay.rg-.5)*cracks*1.24+(grain.gb-.5)*.23+(patches.bg-.5)*.12;
    float dune=smoothstep(.26,.64,landscape.r*.64+patches.g*.36)*(1.-track);
    float phase=p.x*5.1+p.y*1.83+landscape.g*22.+patches.b*3.;
    float ripples=(sin(phase)+.27*sin(phase*2.15+landscape.b*6.))*close*dune;
    cracks*=1.-dune*.83;
    n=normalize(n+vec3(tilt.x+ripples*.046,0.,tilt.y));
    pigment=mix(vec3(.735,.24,.062),vec3(.535,.124,.033),landscape.g*.66+track*.44);
    pigment=mix(pigment,vec3(.965,.431,.135),.22*patches.b+.23*patches.g+.071*ripples+.25*dune);
    float ruts=abs(fract((path.x+patches.r*.35)*.48)-.5);
    float tire=(1.-smoothstep(.028,.12+(grain.b-.5)*.098,ruts))*(1.-smoothstep(4.,8.,path.x))*track;
    float wet=1.-smoothstep(.89,1.34,length((p-vec2(381.,-8.))/vec2(48.,29.))+(patches.b-.5)*.20);
    ao=baseAO*(.735+.33*patches.r+.16*grain.g+.129*(chips-.5))*
       (1.+(clay.b-.55)*cracks*1.53)*(1.-.14*tire+.048*track*grain.r)*(1.-wet*.49);
    float sh=shadows();
    vec2 gap=p-vec2(180.3,-332.1);
    float arch=(1.-smoothstep(4.,12.,abs(gap.x-gap.y*.272-2.)))*(1.-smoothstep(17.,31.,abs(gap.y)));
    sh*=rockPixel>0.?cliffLight(world):1.-arch*.69;
    light=max(0.,dot(n,sunlight))*2.1*sh;
    float rough=clamp(mix(.86,.206,wet)+(grain.g-.5)*.18+(patches.r-.5)*.15+.09*tire,.13,1.);
    float gloss=1.-rough;
    spec=gloss*pow(max(0.,dot(n,normalize(sunlight+v))),8.+gloss*gloss*116.)*sh;
    spec+=wet*.19*gloss*pow(1.-clamp(dot(n,v),0.,1.),4.);
  #endif
  vec3 col=pigment*ao*(ambientAt(n)*vec3(.96,.92,.89)+sunFlux*(light*1.29))+spec*sunFlux*1.43;
  #ifndef CLIFF
  col+=jetLight(world,n);
  #endif
  gl_FragColor=vec4(desertAir(col,world),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
