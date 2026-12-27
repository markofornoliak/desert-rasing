uniform vec4 jetLights[16];
uniform int jetCount;
// Short-range direct light, shared by chrome and both terrain materials.
vec3 jetLight(vec3 point,vec3 normal){
  float energy=0.;
  for(int i=0;i<jetCount;i++){
    vec3 d=jetLights[i].xyz-point;
    float r2=dot(d,d);
    if(r2<1.44){
      float cosine=max(0.,dot(normal,d)*inversesqrt(r2+.001));
      float falloff=max(0.,1.-r2/1.44);
      energy+=jetLights[i].w*cosine*falloff*falloff/(r2+.065);
    }
  }
  return vec3(.067,.019,.004)*energy;
}
