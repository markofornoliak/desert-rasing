varying vec2 coord;
uniform sampler2D frame,strata,sceneDepth,scatter;
uniform vec2 pixel;
uniform vec3 eye,car;
uniform mat4 unproject,previous;
uniform float time,shutter;
#include <basin_aa>
void main(){
  float depth=texture2D(sceneDepth,coord).r;
  vec4 point=unproject*vec4(coord*2.-1.,depth*2.-1.,1.);
  vec3 world=point.xyz/point.w;
  vec2 p=coord;
  float ground=smoothstep(25.,102.,length(world-eye))*(1.-smoothstep(2.,21.,abs(world.y)));
  vec2 heat=texture2D(strata,coord*vec2(1.18,2.4)+vec2(.028,-.095)*time).gb-.5;
  p+=heat*ground*vec2(.0013,.0036);
  float jetHeat=1.-texture2D(frame,coord).a;
  if(jetHeat>0.)p+=jetHeat*(texture2D(strata,coord*vec2(4.,2.)-time*.47).rg-.5)*vec2(.009,.014);
  vec3 col=edgeFilter(p);

  // Reproject stationary scenery. Suppress blur on the tracked car and
  // reject nearer silhouettes crossing the centre tap.
  vec4 past=previous*vec4(world,1.);
  vec2 travel=past.xy/max(.001,past.w)*.5+.5-coord;
  float speed=length(travel);
  if(speed>.0004&&speed<.17&&shutter>0.){
    vec2 motion=travel*min(.012/speed,shutter)*smoothstep(2.85,4.7,length(world-car));
    vec3 sum=vec3(0.);
    for(int i=1;i<=4;i++){
      vec2 uv=p+.25*float(i)*motion;
      float weight=step(depth-.00063,texture2D(sceneDepth,uv).r);
      sum+=mix(col,texture2D(frame,uv).rgb,weight);
    }
    col=mix(col,sum*.25,.56);
  }

  vec4 halo=texture2D(scatter,coord);
  vec2 d=vec2(1.,0.);
  const mat2 spin=mat2(-.73737,.67549,-.67549,-.73737);
  for(int i=1;i<=9;i++){
    halo+=texture2D(scatter,coord+pixel*d*(1.9*float(i)));
    d=spin*d;
  }
  col+=halo.rgb*.0065+halo.a*vec3(.098,.053,.024);
  vec2 offset=coord-.5;
  col*=1.045-.3*dot(offset,offset);
  col=max(vec3(0.),mix(vec3(dot(col,vec3(.2126,.7152,.0722))),col,1.075));
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
