varying vec2 coord;
uniform sampler2D frame,sceneDepth,rockDepth;
uniform vec3 sunlight,eye;
uniform float rockPixel;
uniform vec2 pixel;
uniform mat4 rockProj,unproject;
void main(){
  // Downsample bright radiance for a broad, low-frequency bloom.
  vec3 bloom=vec3(0.);
  for(int x=-1;x<=1;x+=2)for(int y=-1;y<=1;y+=2){
    vec3 c=texture2D(frame,coord+vec2(float(x),float(y))*pixel).rgb;
    bloom+=clamp(c-1.1,0.,6.);
  }
  float depth=texture2D(sceneDepth,coord).r;
  vec4 point=unproject*vec4(coord*2.-1.,depth*2.-1.,1.);
  vec3 ray=point.xyz/point.w-eye;
  float span=max(.001,length(ray));
  ray/=span;
  float forward=pow(max(0.,dot(ray,sunlight)),7.);
  float shaft=0.;
  // Integrate the length of the visible, sunlit dust column. Dither
  // sampling positions to avoid bands parallel to the distant shadow map.
  if(forward>.012&&rockPixel>0.){
    float stepLength=min(190.,span)/14.;
    float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
    for(int i=0;i<14;i++){
      float t=(float(i)+jitter)*stepLength;
      vec3 p=eye+t*ray;
      vec3 uv=(rockProj*vec4(p,1.)).xyz*.5+.5;
      float sun=step(uv.z-.0005,texture2D(rockDepth,uv.xy).r);
      shaft+=sun*exp(-max(0.,p.y)*.048-.006*t);
    }
    shaft*=forward*stepLength*.0021;
  }
  gl_FragColor=vec4(bloom*.25,shaft);
}
