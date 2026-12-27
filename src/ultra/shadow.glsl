// Orthographic light, 48 m across and 169 m deep. Estimate the mean
// blocker distance, then project the sun's angular radius onto the receiver.
float getShadow(sampler2D map,vec2 size,float intensity,float bias,float radius,vec4 coord) {
  vec3 p=coord.xyz/coord.w;
  if(any(greaterThan(abs(p-.5),vec3(.5))))return 1.;
  p.z+=bias;
  vec2 stepUV=1./size;
  float separation=0.,count=0.;
  const mat2 spiral=mat2(-.73737,.67549,-.67549,-.73737);
  vec2 dir=vec2(1.,0.);
  for(int i=0;i<7;i++){
    vec2 uv=p.xy+dir*sqrt(float(i))*stepUV*1.52;
    float dz=p.z-unpackRGBAToDepth(texture2D(map,uv));
    separation+=max(0.,dz);
    count+=step(.00001,dz);
    dir=spiral*dir;
  }
  if(count==0.)return 1.;
  float penumbra=clamp(.65+separation/count*169.*.00465*size.x/48.,.65,7.);
  float lit=0.;
  for(int j=0;j<12;j++){
    vec2 uv=p.xy+dir*sqrt((float(j)+.5)/12.)*stepUV*penumbra;
    lit+=texture2DCompare(map,uv,p.z);
    dir=spiral*dir;
  }
  return mix(1.,lit/12.,intensity);
}
