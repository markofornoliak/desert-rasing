uniform vec3 sunlight;
uniform float rockPixel;
uniform sampler2D rockDepth;
uniform mat4 rockProj;
float canyon(vec3 p){
  if(rockPixel<=0.)return 1.;
  vec3 uv=(rockProj*vec4(p,1.)).xyz*.5+.5;
  if(any(greaterThan(abs(uv.xy-.5),vec2(.495))))return 1.;
  float dz=uv.z-texture2D(rockDepth,uv.xy).r;
  vec2 disk=vec2(1.,1.5)*(rockPixel*.65+clamp(dz,0.,.20)*.007);
  float shade=smoothstep(.00063,.0011,dz);
  for(int i=0;i<6;i++){
    float a=1.0472*float(i)+.32;
    float z=texture2D(rockDepth,uv.xy+vec2(cos(a),sin(a))*disk).r;
    shade+=smoothstep(.00063,.0011,uv.z-z);
  }
  return 1.-shade/7.;
}
vec3 aerial(vec3 lit,vec3 p){
  vec3 ray=p-cameraPosition;
  float d=max(.001,length(ray));
  float mu=max(0.,dot(ray/d,sunlight));
  float thickness=max(0.,d-5.)*exp(-max(0.,p.y*.48+cameraPosition.y*.52)*.009);
  vec3 transmission=exp(-thickness*vec3(.00134,.00173,.00224));
  vec3 horizon=mix(vec3(.51,.44,.47),vec3(1.38,.74,.38),pow(mu,7.));
  return mix(horizon,lit,transmission*(1.-smoothstep(530.,830.,d)));
}
