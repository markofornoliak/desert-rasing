varying vec3 ray;
uniform sampler2D strata;
uniform vec3 sunlight;
uniform float time;
void main(){
  vec3 r=normalize(ray);
  float h=max(r.y,.0), mu=max(dot(r,sunlight),0.);
  float halo=pow(mu,7.);
  float fall=1.-exp(-h*7.);
  vec3 col=mix(vec3(1.32,.68,.338),vec3(.048,.265,.53),fall);
  col=mix(col,vec3(.056,.196,.39),smoothstep(.06,.40,h)*.82);
  col+=halo*vec3(.74,.38,.077)*(1.-fall*.59);
  vec2 p=r.xz/(h+.03)*.115;
  p+=time*vec2(.00085,.00011);
  vec3 n1=texture2D(strata,p*vec2(.55,1.4)).rgb;
  vec3 n2=texture2D(strata,p*1.63+n1.rr*.088).rgb;
  float wisps=smoothstep(.45,.84,dot(n1,vec3(.59,.225,.115))+dot(n2,vec3(.085,.075,.04)));
  vec3 cloud=mix(vec3(.78,.48,.39),vec3(2.4,1.26,.55),halo+n2.g*.27);
  col=mix(col,cloud,wisps*smoothstep(.026,.11,h)*.86);
  float radius=length(r-sunlight);
  col+=vec3(1.,.55,.18)*(.009/(radius*radius+.001));
  col+=vec3(12.,9.,6.)*(1.-smoothstep(.031,.033,radius));
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
