#include <common>
#include <packing>
#include <shadowmap_pars_fragment>
varying vec3 world,nrm;
varying vec2 path;
uniform sampler2D strata,playa;
uniform vec3 sunlight;
uniform float time;
uniform float quality;
float shadows(){
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
    DirectionalLightShadow sd=directionalLightShadows[0];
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
  float glare=pow(max(0.,dot(-v,sunlight)),5.);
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
    n=normalize(n+(tex.bgr-.5)*vec3(.42,.65,.38));
    light=.055+max(0.,dot(n,sunlight))*1.44;
  #else
    vec2 p=world.xz;
    vec3 landscape=texture2D(strata,p*.009).rgb;
    vec3 patches=texture2D(strata,p*.041+landscape.gr*.08).rgb;
    float track=1.-smoothstep(8.,13.,path.x+patches.b*2.-landscape.g);
    float wash=1.-smoothstep(3.,7.,path.y+patches.b*2.);
    track=max(track,wash*.8);
    float close=1.-smoothstep(17.,62.,d);
    vec2 tile=p*.116+(patches.rg-.5)*.117;
    vec3 clay=texture2D(playa,tile).rgb;
    if(quality>1.5 && d<15.)clay=texture2D(playa,tile+v.xz*(clay.b-.5)*.0024).rgb;
    vec3 grain=texture2D(strata,p*.52).rgb;
    float cracks=clamp(.24+1.6*patches.g-.43*landscape.r,0.,1.)*close;
    float chips=texture2D(strata,p*1.94).b;
    vec2 tilt=(clay.rg-.5)*cracks*1.24+(grain.gb-.5)*.23+(patches.bg-.5)*.12;
    float ripples=sin(p.x*7.+landscape.g*26.+patches.b*4.+p.y*.95)*close*(1.-track);
    n=normalize(n+vec3(tilt.x+ripples*.046,0.,tilt.y));
    pigment=mix(vec3(.735,.24,.062),vec3(.535,.124,.033),landscape.g*.66+track*.44);
    pigment=mix(pigment,vec3(.965,.431,.135),.22*patches.b+.23*patches.g+.065*ripples);
    float ruts=abs(fract((path.x+patches.r*.35)*.48)-.5);
    float tire=(1.-smoothstep(.028,.12,ruts))*(1.-smoothstep(4.,8.,path.x))*track;
    float wet=1.-smoothstep(.85,1.58,length((p-vec2(381.,-8.))/vec2(48.,29.)));
    ao=(.735+.33*patches.r+.16*grain.g+.129*(chips-.5))*
       (1.+(clay.b-.55)*cracks*1.53)*(.98-.11*tire)*(1.-wet*.49);
    float sh=shadows();
    vec2 gap=p-vec2(180.3,-332.1);
    float arch=(1.-smoothstep(4.,12.,abs(gap.x-gap.y*.272-2.)))*(1.-smoothstep(17.,31.,abs(gap.y)));
    sh*=1.-arch*.69;
    light=max(0.,dot(n,sunlight))*2.1*sh;
    float rough=mix(.065,.35,grain.g)+wet*.69;
    spec=rough*pow(max(0.,dot(n,normalize(sunlight+v))),10.+rough*31.)*sh;
  #endif
  vec3 ambient=mix(vec3(.20,.091,.092),vec3(.447,.371,.36),clamp(.34+.68*n.y,0.,1.));
  vec3 col=pigment*ao*(ambient+vec3(1.6,.985,.61)*light)+spec*vec3(1.8,1.05,.51);
  float haze=(1.-exp(-d*(.00228+.0015*glare)))*exp(-max(world.y,0.)*.0062);
  vec3 air=mix(vec3(1.0,.38,.175),vec3(1.82,.81,.285),glare);
  col=mix(col,air,min(.993,haze+smoothstep(510.,790.,d)*.6));
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
