uniform sampler2D frame,strata;
uniform vec2 pixel;
uniform vec3 glow;
uniform float time,quality,speed;
varying vec2 coord;
// Contrast in display-like space keeps bright edges from dominating the search.
float edgeLuma(vec3 c){
  float y=dot(c,vec3(.2126,.7152,.0722));
  return sqrt(y/(1.+y));
}
void main(){
  vec2 p=coord,offset=p-.5;
  float heat=texture2D(strata,p*vec2(2.,.94)-time*.107).b;
  p.y+=(heat-.5)*.0042*(1.-smoothstep(.03,.155,abs(p.y-.608)));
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
  if(quality>1.5){
    vec2 k=pixel*4.+abs(offset)*speed*.014;
    vec3 wide=texture2D(frame,p+k).rgb+texture2D(frame,p-k).rgb+
       texture2D(frame,p+vec2(k.x,-k.y)).rgb+texture2D(frame,p-vec2(k.x,-k.y)).rgb;
    col+=.048*max(vec3(0.),wide*.25-vec3(1.1));
    float blur=speed*smoothstep(.235,.67,length(offset));
    if(blur>.01)col=mix(col,texture2D(frame,p-offset*blur*.045).rgb,blur*.46);
  }
  if(glow.z<1.){
    vec2 pos=glow.xy*.5+.5;
    float visible=smoothstep(.98,3.2,texture2D(frame,clamp(pos,0.,1.)).r);
    float radius=length((p-pos)*vec2(pixel.y/pixel.x,1.));
    col+=visible*vec3(1.,.51,.18)*(.009/(radius*radius+.006)+.06*exp(-65.*abs(pos.y-p.y)));
    if(quality>1.5 && visible>.03 && radius<.7){
      vec2 dir=pos-p;
      float scatter=0.;
      for(int i=1;i<=5;i++){
        vec3 tap=texture2D(frame,p+dir*(float(i)+heat*.8)*.16).rgb;
        scatter+=smoothstep(.88,2.8,tap.r)*(.06-.006*float(i));
      }
      col+=vec3(.56,.23,.068)*scatter*visible*(1.-smoothstep(.0,.7,radius));
    }
    col+=visible*vec3(.033,.06,.045)*(1.-smoothstep(.044,.045,length(p+pos*.65-.825)));
  }
  col*=1.064-.405*dot(offset,offset);
  col=mix(vec3(dot(col,vec3(.2126,.7152,.0722))),col,1.13);
  gl_FragColor=vec4(max(col,vec3(0.)),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
