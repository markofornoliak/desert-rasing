// Canonical visual identities. Physics profiles and driver slots never move.
// These are persisted strings, not menu positions or mutable Race objects.
export const MODELS=Object.freeze([
  Object.freeze({id:'turquoise-07',name:'Turquoise #07',frame:Object.freeze([0,0,0])}),
  Object.freeze({id:'vega',name:'Vega',frame:Object.freeze([.02,-.04,-.10])}),
  Object.freeze({id:'rook',name:'Rook',frame:Object.freeze([.04,-.07,-.12])}),
  Object.freeze({id:'jett',name:'Jett',frame:Object.freeze([.10,.04,-.04])}),
  Object.freeze({id:'bishop',name:'Bishop',frame:Object.freeze([.72,.27,.25])}),
  Object.freeze({id:'flint',name:'Flint',frame:Object.freeze([.18,.05,.04])})
])
export const DEFAULT_MODEL=MODELS[0].id
export const validModel=id=>typeof id==='string'&&MODELS.some(m=>m.id===id)
export function modelIndex(id){const i=MODELS.findIndex(m=>m.id===id);return i<0?0:i}
export const normalizeModel=id=>MODELS[modelIndex(id)].id
export function cycleModel(id,direction){
  const i=modelIndex(id),n=MODELS.length
  return MODELS[(i+(direction<0?-1:1)+n)%n].id
}
// One precomputed immutable permutation per selection. Slot 0 is always
// human; the selected model's canonical rival slot receives #07.
const permutations=Object.freeze(MODELS.map((_,i)=>{
  const a=MODELS.map((_,j)=>j)
  a[0]=i;a[i]=0
  return Object.freeze(a)
}))
export const assignment=id=>permutations[modelIndex(id)]
export function bindModels(slots,canonical,order){
  for(let i=0;i<canonical.length;i++)slots[i]=canonical[order[i]]
  return slots
}
// One horizontal gesture per pointer release, with a directional margin
// against vertical gestures; CSS-pixel distances are DPR-independent.
export function swipeDirection(dx,dy,threshold=32){
  if(Math.abs(dx)<threshold||Math.abs(dx)<Math.abs(dy)*1.25)return 0
  return dx<0?1:-1
}
