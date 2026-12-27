// Contrast in display-like space keeps bright edges from dominating the search.
float edgeLuma(vec3 c){
  float y=dot(c,vec3(.2126,.7152,.0722));
  return sqrt(y/(1.+y));
}
vec3 edgeFilter(vec2 p){
  vec3 center=texture2D(frame,p).rgb;
  vec3 a=texture2D(frame,p+pixel*vec2(.81,.81)).rgb;
  vec3 b=texture2D(frame,p+pixel*vec2(-.81,.81)).rgb;
  vec3 c=texture2D(frame,p+pixel*vec2(.81,-.81)).rgb;
  vec3 d=texture2D(frame,p-pixel*.81).rgb;
  float nw=edgeLuma(b),ne=edgeLuma(a),sw=edgeLuma(d),se=edgeLuma(c);
  float mid=edgeLuma(center),lo=min(mid,min(min(nw,ne),min(sw,se))),hi=max(mid,max(max(nw,ne),max(sw,se)));
  vec3 col=center;
  if(hi-lo>max(.024,hi*.088)){
    // Trace the edge tangent, rejecting long samples outside its luminance range.
    vec2 dir=vec2(sw+se-nw-ne,nw+sw-ne-se);
    float reduce=max(.0078,(nw+ne+sw+se)*.03125);
    dir=clamp(dir/(min(abs(dir.x),abs(dir.y))+reduce),-6.,6.)*pixel;
    vec3 shortTap=.5*(texture2D(frame,p-dir/6.).rgb+texture2D(frame,p+dir/6.).rgb);
    vec3 longTap=.5*shortTap+.25*(texture2D(frame,p-dir*.5).rgb+texture2D(frame,p+dir*.5).rgb);
    float l=edgeLuma(longTap);
    col=mix(center,l<lo||l>hi?shortTap:longTap,.89);
    float thin=smoothstep(.09,.32,abs(mid-.25*(nw+ne+sw+se)));
    col=mix(col,(a+b+c+d)*.25,.18*thin);
  }
  return col;
}
