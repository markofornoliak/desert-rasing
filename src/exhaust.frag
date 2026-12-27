uniform sampler2D strata;
uniform float time,quality;
varying vec3 local,eyeRay,jet;
void main(){
  vec3 ray=normalize(eyeRay);
  float span=jet.x;
  // Intersect only the burning part of the box. The remaining length
  // contains transparent hot air, even when seen from directly behind.
  vec3 inv=(step(vec3(0.),ray)*2.-1.)/max(abs(ray),vec3(.00001));
  vec3 a=(vec3(-.16,-.16,0.)-local)*inv;
  vec3 b=(vec3(.16,.16,span)-local)*inv;
  vec3 lo=min(a,b),hi=max(a,b);
  float start=max(0.,max(lo.x,max(lo.y,lo.z)));
  float end=min(hi.x,min(hi.y,hi.z));
  vec3 color=vec3(0.);
  if(end>start){
    int steps=quality<.5?4:quality<2.5?9:14;
    float blueDepth=0.;
    float ds=(end-start)/float(steps);
    for(int i=0;i<steps;i++){
      vec3 p=local+ray*(start+(float(i)+.5)*ds);
      float t=p.z/span;
      vec3 noise=vec3(0.);
      if(quality>.5){
        vec2 uv=p.xy*vec2(.55,.72)+vec2(.24,-.56)*(p.z-time*2.)+jet.z*.371;
        noise=texture2D(strata,uv).rgb-.5;
        noise+=.48*(texture2D(strata,uv*2.37+vec2(time*.31,0.)).gbr-.5);
      }
      vec2 axis=p.xy+noise.xy*(.024+.094*t);
      float radius=max(.001,.089*(1.-t*t)+.042*noise.z);
      float r=length(axis);
      float fire=1.-smoothstep(radius*.55,radius+.013,r);
      float core=(1.-smoothstep(.018,.075,r+.018*noise.y))*(1.-smoothstep(.09,.62,t+.22*noise.z));
      blueDepth+=ds*core;
      vec3 edge=mix(vec3(7.,2.4,.05),vec3(6.,.41,.008),smoothstep(.29,.92,t));
      color+=ds*(fire*edge+vec3(.6,.11,.015)*exp(-r*r*200.));
    }
    // Separate the blue reaction zone from the hot envelope before adding
    // the jet to the scene. Summing both at full intensity clips to white.
    float blue=smoothstep(.002,.047,blueDepth);
    color=jet.y*mix(color*2.7,vec3(.017,.72,3.3)*(.29+blueDepth*8.),blue);
  }
  float heat=0.;
  if(quality>.5){
    vec3 axis=vec3(.15,.15,.32);
    vec3 p=(local-vec3(0.,.01,span+.32))/axis;
    vec3 d=normalize(ray/axis);
    p-=d*dot(p,d);
    heat=jet.y*(1.-smoothstep(.04,1.,dot(p,p)));
  }
  // Low adds to an already tone-mapped backbuffer. Leave room for the soil and chrome.
  if(quality<.5)color*=vec3(.39,.46,.66);
  gl_FragColor=vec4(color,heat);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
