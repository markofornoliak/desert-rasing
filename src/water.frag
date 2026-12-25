uniform mat4 ref;
uniform sampler2D mirror,strata,playa;
uniform vec3 sunlight,wake;
uniform float time,live;
varying vec3 p;
varying vec4 at;
void main(){
  vec2 q=p.xz;
  float depth=1.-length((q-vec2(381.,-8.))/vec2(44.,26.));
  vec2 wave=texture2D(strata,q*.114+time*vec2(.03,.05)).gb+texture2D(strata,q*.06-time*.027).gb-1.;
  float r=distance(q,wake.xy);
  wave+=sin(r*6.-time*11.)*exp(-r*.31)*min(wake.z*.034,1.);
  vec3 n=normalize(vec3(wave.x*.19,1.,wave.y*.19));
  vec3 eye=normalize(cameraPosition-p);
  float fresnel=.16+.72*pow(1.-max(0.,dot(n,eye)),4.);
  vec3 sky=vec3(.42,.79,.87);
  if(live>.5)sky=texture2D(mirror,at.xy/at.w*.5+.5+wave*.022).rgb;
  vec3 refracted=refract(-eye,n,.751);
  float clay=texture2D(playa,(q+refracted.xz*depth*.51+wave*.23)*.116).b;
  float caustic=pow(1.-abs(sin(wave.x*4.+wave.y*3.)),5.);
  vec3 under=mix(vec3(.68,.34,.118)*clay,vec3(.023,.266,.223),smoothstep(0.,.42,depth))*(1.+caustic*.71);
  float spec=pow(max(0.,dot(n,normalize(sunlight+eye))),86.);
  gl_FragColor=vec4(mix(under,sky,fresnel)+spec*vec3(4.,2.,.84),smoothstep(0.,.058,depth)*.91);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
