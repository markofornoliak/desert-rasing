#include <common>
#include <basin_light>
uniform sampler2D mirror,strata,field;
uniform float time,live,quality;
#ifdef ULTRA
  uniform sampler2D panorama;
  uniform mat3 rotation;
#endif
varying vec3 p;
varying vec4 at;

vec3 reflection(vec3 eye,vec3 n){
  // The planar mirror already contains the lit sky, sun and cars.
  vec2 where=at.xy/max(at.w,.001)*.5+.5+n.xz*.076;
  vec2 edge=abs(where-.5);
  float weight=live*(1.-smoothstep(.462,.499,max(edge.x,edge.y)));
  if(weight>=1.)return texture2D(mirror,where).rgb;
  vec3 ray=reflect(-eye,n);
  #ifdef ULTRA
    vec2 uv=equirectUv(rotation*ray);
    uv.y=max(uv.y,.501);
    vec3 sky=mix(skyHorizon(dot(ray,sunlight)),vec3(.056,.196,.39),1.-exp(-max(0.,ray.y)*7.));
    sky=mix(sky,min(vec3(1.7),texture2D(panorama,uv).rgb*.38),.2);
  #else
    vec3 sky=mix(skyHorizon(dot(ray,sunlight)),vec3(.056,.196,.39),1.-exp(-max(0.,ray.y)*7.));
  #endif
  if(weight<=0.)return sky;
  return mix(sky,texture2D(mirror,where).rgb,weight);
}
void main(){
  vec2 q=p.xz;
  vec2 bank=(q-vec2(381.,-8.))/vec2(48.,29.);
  // Same parabolic bed as the wheel probes. The signed wave displacement
  // tilts the surface without changing the mean hydrostatic depth.
  float depth=max(0.,.21-.26*dot(bank,bank));
  vec4 wake=texture2D(field,(q-vec2(381.,-8.))/vec2(96.,60.)+.5);
  vec2 ripple=texture2D(strata,q*.083+time*vec2(.014,.028)).gb-.5;
  if(quality>.5)ripple+=texture2D(strata,q*.047-time*.021).gb-.5;
  vec2 slope=(wake.rg*255.-128.)/256.+ripple*.086;
  vec3 n=normalize(vec3(slope.x,1.,slope.y));
  vec3 eye=normalize(cameraPosition-p);
  float fresnel=.02+.98*pow(1.-clamp(dot(n,eye),0.,1.),5.);
  vec3 through=refract(-eye,n,1./1.333);
  float cloud=smoothstep(.04,.77,wake.b+.21*ripple.x);
  float T=exp(-(14.+cloud*12.)*depth/max(.001,dot(-through,n)));
  // Leave (1-F) T of the bed in the framebuffer. Suspended red clay
  // contributes the absorbed part of the transmitted light.
  vec3 light=skyFlux+sunFlux*max(0.,dot(n,sunlight));
  vec3 silt=mix(vec3(.175,.111,.065),vec3(.334,.155,.056),cloud)*light;
  vec3 radiance=fresnel*reflection(eye,n)+(1.-fresnel)*(1.-T)*silt;
  float opacity=1.-(1.-fresnel)*T;
  float froth=wake.b*smoothstep(.28,.71,texture2D(strata,q*.66+ripple*.16).r);
  float foam=froth*(.63+.29*smoothstep(.012,.07,abs(wake.a-.5)));
  radiance=mix(radiance,vec3(.62,.38,.178)*light,foam);
  opacity=mix(opacity,1.,foam);
  gl_FragColor=vec4(radiance/max(.001,opacity),smoothstep(.0,.012,depth)*opacity);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <premultiplied_alpha_fragment>
}
