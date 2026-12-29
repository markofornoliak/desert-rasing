// Inputs are linear reflectance, tangent-space OpenGL normals and packed
// occlusion / roughness / height. All four scans are dielectrics.
uniform sampler2D strata;
varying vec3 terrain;
struct Sample {
  vec3 color;
  vec3 slope;
  vec3 props;
};
Sample blendScan(Sample a, Sample b, float weight) {
  return Sample(mix(a.color,b.color,weight), mix(a.slope,b.slope,weight), mix(a.props,b.props,weight));
}
#ifdef SANDSTONE
uniform sampler2D rockColor, rockNormal, rockSurface;
uniform sampler2D faceColor, faceNormal, faceSurface;
Sample stone(vec2 uv, vec3 u, vec3 v) {
  vec2 n=texture2D(rockNormal,uv).rg*2.-1.;
  return Sample(texture2D(rockColor,uv).rgb, u*n.x+v*n.y, texture2D(rockSurface,uv).rgb);
}
Sample surface(vec3 p, vec3 n) {
  vec3 broad=texture2D(strata,p.xz*.011).rgb;
  vec3 weights=pow(abs(n),vec3(5.));
  weights/=dot(weights,vec3(1.));
  float h=p.y+.012*p.z+1.6*broad.r+.48*sin(.058*p.x+.038*p.z);
  vec3 bed=texture2D(strata,vec2(h*.043,broad.r*.038+.002*p.z)).rgb;
  float seam=smoothstep(.23,.49,bed.g*.73+bed.b*.27);
  float band=smoothstep(.27,.75,bed.r+.23*(bed.g-.5));
  // Erosion follows bedding, while the finer joints cut across it.
  vec3 q=p+1.3*(broad-.5);
  q.y=h+bed.r*.16;
  #ifdef RUBBLE
    q*=.57;
  #else
    q*=vec3(.105,.205,.105);
  #endif
  const vec3 X=vec3(1.,0.,0.),Y=vec3(0.,1.,0.),Z=vec3(0.,0.,1.);
  // Distant walls retain bedding and weathering. Fade the triplanar
  // fine grain before skipping its nine samples at the far end.
  float detail=1.-smoothstep(104.,185.,length(p-cameraPosition));
  Sample r=Sample(vec3(.39,.29,.22),vec3(0.),vec3(.86,.78,.5));
  if(detail>0.){
    Sample a=stone(q.zy,Z,Y),b=stone(q.xz,X,Z),c=stone(q.xy,X,Y);
    Sample nearRock=blendScan(blendScan(a,b,weights.y/max(.0001,weights.x+weights.y)),c,weights.z);
    r=blendScan(r,nearRock,detail);
  }
  #ifndef RUBBLE
    // Metre-scale jointing is independent of the fine sandstone. Keep
    // horizontal bedding continuous across corners of a wall.
    vec2 uv=vec2(p.x*.051+p.z*.038,h*.064)+.31*(broad.gb-.5);
    vec3 face=texture2D(faceColor,uv).rgb;
    vec3 joints=texture2D(faceSurface,uv).rgb;
    vec2 slope=texture2D(faceNormal,uv).rg*2.-1.;
    float amount=1.-abs(n.y);
    r.slope+=vec3(.8*slope.x,slope.y,.6*slope.x)*amount*1.35;
    r.color*=mix(1.,clamp(dot(face,vec3(2.,2.,2.))+.18,.32,1.58),amount);
    r.props.xy=mix(r.props.xy,joints.xy,amount*.65);
    r.props.x*=mix(.53,1.,smoothstep(.19,.62,joints.z));
  #endif
  vec3 oxide=mix(vec3(.73,.154,.055),vec3(1.46,.53,.19),band);
  oxide=mix(oxide,vec3(.82,.73,.63),.31*max(n.y,0.)+.19*smoothstep(.67,.8,bed.g));
  r.color*=oxide*(.88+.67*broad.g);
  r.props.x*=terrain.z*mix(.68,1.,seam);
  r.slope-=dot(n,r.slope)*n;
  r.slope+=vec3(0.,1.,0.)*(bed.b-.5)*.51;
  return r;
}
#else
uniform vec4 contact[6];
uniform sampler2D playa;
uniform sampler2D earthColor,earthNormal,earthSurface;
uniform sampler2D sandColor,sandNormal,sandSurface;
uniform sampler2D mudColor,mudNormal,mudSurface;
Sample soil(sampler2D albedo,sampler2D normalTex,sampler2D channels,vec2 uv,mat2 turn,vec3 viewDir) {
  vec3 props=texture2D(channels,uv).rgb;
  uv+=turn*viewDir.xz*(props.z-.52)*.006/max(.38,viewDir.y);
  vec2 slope=transpose(turn)*(texture2D(normalTex,uv).rg*2.-1.);
  return Sample(texture2D(albedo,uv).rgb,vec3(slope.x,0.,slope.y),props);
}
Sample surface(vec3 p,vec3 n) {
  vec3 eye=normalize(cameraPosition-p);
  vec3 land=texture2D(strata,p.xz*.011).rgb;
  vec3 patchNoise=texture2D(strata,p.xz*.071+land.rg*.11).rgb;
  vec2 q=p.xz+(land.rg-.5)*1.46+(patchNoise.rg-.5)*.35;
  const mat2 turn=mat2(.6,.8,-.8,.6);
  Sample a=soil(earthColor,earthNormal,earthSurface,q*.39,mat2(1.),eye);
  Sample b=soil(earthColor,earthNormal,earthSurface,turn*q*.255+land.gb*.18,turn,eye);
  float swath=patchNoise.g*.66+land.b*.34;
  Sample r=blendScan(a,b,smoothstep(.405,.565,swath+.16*(b.props.z-a.props.z)));
  Sample sand=soil(sandColor,sandNormal,sandSurface,transpose(turn)*q*.31,transpose(turn),eye);
  float road=1.-smoothstep(7.,13.,min(terrain.x,terrain.y*1.5)+patchNoise.b*2.);
  float cover=smoothstep(.4,.645,.53*land.r+.49*patchNoise.r+.21*(1.-road)+.24*(sand.props.z-r.props.z));
  r=blendScan(r,sand,cover);
  // Retain the large polygonal salt plates beneath the scanned grain.
  vec3 plate=texture2D(playa,p.xz*.099+.39*land.gr+.083*patchNoise.rg).rgb;
  float dry=road*(1.-smoothstep(27.,86.,length(cameraPosition-p)));
  r.slope.xz+=(plate.rg-.5)*1.6*dry;
  float rut=abs(fract((terrain.x+.36*patchNoise.g)*.47)-.5);
  float edge=smoothstep(.04,.12,rut)*(1.-smoothstep(.12,.22,rut));
  r.color*=vec3(1.82,1.05,.44)*(.71+land.g*.83+patchNoise.b*.27);
  r.color*=1.+dry*((plate.b-.55)*1.65+.14*edge*patchNoise.b-.085*(1.-smoothstep(.03,.13,rut)));
  r.props.y=clamp(r.props.y+.1*dry,.53,.97);
  float bank=length((p.xz-vec2(381.,-8.))/vec2(48.,29.));
  float wet=1.-smoothstep(.88,1.22,bank+.15*(patchNoise.b-.5));
  Sample mud=soil(mudColor,mudNormal,mudSurface,q*.51,mat2(1.),eye);
  mud.color*=vec3(1.8,1.13,.77)*mix(.91,.42,wet);
  mud.props.y=mix(mud.props.y,.28,wet);
  r=blendScan(r,mud,wet);
  r.props.x*=terrain.z;
  for(int i=0;i<6;i++) {
    vec4 car=contact[i];
    vec2 delta=p.xz-car.xy;
    if(dot(delta,delta)<14.) {
      float c=cos(car.z),s=sin(car.z);
      vec2 local=mat2(c,s,-s,c)*delta;
      float clearance=max(0.,car.w-p.y);
      vec2 edge=max(abs(local)-vec2(.82,1.76),0.);
      r.props.x*=1.-.86*exp(-dot(edge,edge)*2.8-clearance*2.);
    }
  }
  r.slope*=mix(.56,.36,wet);
  return r;
}
#endif
