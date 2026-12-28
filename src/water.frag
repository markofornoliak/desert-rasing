uniform sampler2D mirror,strata,playa;
#include <basin_light>
uniform sampler2D field;
uniform float time,live;
varying vec3 p;
varying vec4 at;
void main(){
  vec2 q=p.xz;
  float depth=1.-length((q-vec2(381.,-8.))/vec2(44.,26.));
  vec2 wave=texture2D(strata,q*.114+time*vec2(.03,.05)).gb+texture2D(strata,q*.06-time*.027).gb-1.;
  vec4 wake=texture2D(field,(q-vec2(381.,-8.))/vec2(96.,60.)+.5);
  vec2 slope=(wake.rg*255.-128.)/256.+wave*.086;
  vec3 n=normalize(vec3(slope.x,1.,slope.y));
  float foam=wake.b*smoothstep(.24,.69,texture2D(strata,q*.53+wave*.16).r);
  vec3 eye=normalize(cameraPosition-p);
  float fresnel=.02037+.97963*pow(1.-clamp(dot(n,eye),0.,1.),5.);
  vec3 sky=skyFlux*vec3(.94,1.88,2.38);
  if(live>.5){
    sky=texture2D(mirror,at.xy/at.w*.5+.5+n.xz*.08).rgb;
    float clear=smoothstep(.02,.2,depth);
    fresnel=mix(fresnel,1.,clear*.21);
  }
  vec3 refracted=refract(-eye,n,.751);
  float clay=texture2D(playa,(q+refracted.xz*depth*.51+wave*.23)*.116).b;
  vec3 under=mix(vec3(.53,.29,.118)*clay,vec3(.019,.244,.202),smoothstep(0.,.42,depth));
  float absorption=.26+.15*smoothstep(0.,.32,depth);
  float alpha=mix(absorption,1.,fresnel);
  float spec=pow(max(0.,dot(n,normalize(sunlight+eye))),86.);
  gl_FragColor=vec4(desertAir(mix(under,sky,fresnel/alpha)+spec*sunFlux*2.7,p),smoothstep(0.,.058,depth)*alpha);
  gl_FragColor=mix(gl_FragColor,vec4(.48,.25,.109,1.),foam*.84);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
