// Linear radiance until the final ACES pass. Both hemispheres and the sun
// reference the same Three.js lights that illuminate the physical materials.
uniform vec3 sunlight, sunFlux, skyFlux, soilFlux;
uniform float mist,haze;
uniform sampler2D density;
float cliffLight(vec3 p);
vec3 ambientAt(vec3 n){
  return mix(soilFlux,skyFlux,.5+.5*n.y);
}
vec3 skyHorizon(float mu){
  return skyFlux*vec3(2.18,1.08,.61)+sunFlux*vec3(.62,.54,.27)*pow(max(0.,mu),5.);
}
vec3 desertAir(vec3 lit,vec3 p){
  vec3 ray=p-cameraPosition;
  float d=max(.001,length(ray));
  float mu=clamp(dot(ray/d,sunlight),0.,1.);
  float dust=exp(-max(0.,p.y*.62+cameraPosition.y*.38)*.010);
  float thickness=max(0.,d-8.)*mix(.32,1.,smoothstep(12.,112.,d))*(.00225+.00165*pow(mu,5.))*dust;
  thickness*=haze*(.8+.46*texture2D(density,(cameraPosition.xz+p.xz)*.0028).r);
  float fog=1.-exp(-thickness);
  vec3 air=mix(lit,skyHorizon(mu),min(.994,fog+smoothstep(510.,790.,d)*.6));
  if(mist>0.){
    // Integrate an ellipsoidal ground layer, clipping both ends to the ray.
    vec3 scale=vec3(1./54.,1./2.8,1./34.);
    vec3 origin=(cameraPosition-vec3(381.,-.47,-8.))*scale;
    vec3 axis=ray*scale;
    float l=max(.00001,length(axis));
    axis/=l;
    float mid=-dot(origin,axis);
    float h=1.-dot(origin,origin)+mid*mid;
    if(h>0.){
      float span=sqrt(h);
      float a=clamp(mid-span,0.,l),b=clamp(mid+span,0.,l);
      float illumination=.36+pow(mu,4.)*1.6;
      if(b>a){
        vec3 sampleAt=cameraPosition+ray*((a+b)*.5/l);
        illumination*=cliffLight(sampleAt);
      }
      float thickness=mist*smoothstep(3.,34.,d)*max(0.,b-a)*h*min(d/l*.09,1.);
      air=mix(air,skyFlux*vec3(1.34,1.58,1.74)+sunFlux*illumination,clamp(thickness,0.,.39));
    }
  }
  return air;
}
uniform float rockPixel;
uniform sampler2D rockDepth;
uniform mat4 rockProj;
float cliffLight(vec3 p){
  if(rockPixel<=0.)return 1.;
  vec3 uv=(rockProj*vec4(p,1.)).xyz*.5+.5;
  if(any(greaterThan(abs(uv.xy-.5),vec2(.495))))return 1.;
  float delta=uv.z-texture2D(rockDepth,uv.xy).r;
  // Parallel rays from a finite sun. Wider penumbrae for distant blockers.
  float radius=rockPixel*.82+clamp(delta,0.,.154)*.018;
  vec2 stepUV=vec2(radius,radius*1.49);
  float bias=.00046+rockPixel*.53;
  float shadow=smoothstep(bias,bias+.0008,delta);
  for(int j=0;j<6;j++){
    float a=1.0472*float(j)+.32;
    float z=texture2D(rockDepth,uv.xy+vec2(cos(a),sin(a))*stepUV).r;
    shadow+=smoothstep(bias,bias+.0013,uv.z-z);
  }
  return 1.-shadow*(.66/7.);
}
