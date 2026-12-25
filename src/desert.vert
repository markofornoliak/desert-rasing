#include <common>
#include <shadowmap_pars_vertex>
attribute vec2 detail;
varying vec3 world, nrm;
varying vec2 path;
void main(){
  vec4 worldPosition = modelMatrix * vec4(position,1.);
  vec3 transformedNormal = normalMatrix * normal;
  world=worldPosition.xyz;
  nrm=normal;
  path=detail;
  gl_Position=projectionMatrix*viewMatrix*worldPosition;
  #include <shadowmap_vertex>
}
