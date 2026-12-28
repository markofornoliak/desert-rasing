#include <common>
uniform sampler2D mirror,strata,panorama;
uniform mat3 rotation;
uniform sampler2D field;
uniform float time,live;
varying vec3 p;
varying vec4 at;
void main(){
  vec2 q=p.xz;
  vec2 bank=(q-vec2(381.,-8.))/vec2(48.,29.);
  // Same parabolic bed as elevation(), metres below the ford plane.
  float depth=max(0.,.21-.26*dot(bank,bank));
  vec2 wave=texture2D(strata,q*.083+time*vec2(.014,.028)).gb+
            texture2D(strata,q*.047-time*.021).gb-1.;
  vec4 wake=texture2D(field,(q-vec2(381.,-8.))/vec2(96.,60.)+.5);
  vec2 slope=(wake.rg*255.-128.)/256.+wave*.086;
  vec3 n=normalize(vec3(slope.x,1.,slope.y));
  float foam=wake.b*smoothstep(.24,.69,texture2D(strata,q*.53+wave*.16).r);
  vec3 eye=normalize(cameraPosition-p);
  float fresnel=.02+.98*pow(1.-clamp(dot(n,eye),0.,1.),5.);
  vec2 skyUv=equirectUv(rotation*reflect(-eye,n));
  skyUv.y=max(skyUv.y,.501);
  vec3 reflected=texture2D(panorama,skyUv).rgb*vec3(.44,.364,.30);
  if(live>.5){
    vec2 uv=at.xy/at.w*.5+.5+n.xz*.19;
    if(all(lessThan(abs(uv-.5),vec2(.5))))reflected=texture2D(mirror,uv).rgb;
  }
  // Premultiplied source-over leaves (1-F)*T of the lit mud already
  // in the framebuffer. Only suspended sediment fills the absorbed part.
  vec3 through=refract(-eye,n,1./1.333);
  float T=exp(-3.9*depth/max(.3,-through.y));
  vec3 silt=vec3(.041,.032,.019);
  float coverage=smoothstep(.0,.012,depth);
  gl_FragColor=coverage*vec4(fresnel*reflected+(1.-fresnel)*(1.-T)*silt,1.-(1.-fresnel)*T);
  gl_FragColor=mix(gl_FragColor,coverage*vec4(.34,.17,.073,1.),foam*.84);
}
