import {validModel} from './vehicle-selection.js'
const flags=['haptics','sound','auto','realistic','stats','assist','shake']
const record=name=>name==='best'||name==='bestRealistic'

function valid(name,value){
  if(name==='vehicle')return validModel(value)
  if(name==='touchMode')return value==='arrows'||value==='wheel'||value==='tilt'
  if(name==='pedals')return value==='left'||value==='right'
  if(name==='level')return Number.isInteger(value)&&value>=0&&value<=3
  if(record(name))return Number.isFinite(value)&&value>0
  return flags.includes(name)&&typeof value==='boolean'
}

function load(name,fallback){
  // A malformed record can be replaced. A blocked read must prevent overwriting it.
  const raw=localStorage.getItem('dr.'+name)
  try{
    const value=JSON.parse(raw)
    if(valid(name,value))return value
  }catch{}
  return fallback
}

export function read(name,fallback){
  try{return load(name,fallback)}catch{return fallback}
}

export function store(name,value){
  if(!valid(name,value))return false
  try{
    if(record(name)){
      const params=new URLSearchParams(globalThis.location?.search)
      if(params.has('qa')||params.has('benchmark')||value>=load(name,Infinity))return false
    }
    localStorage.setItem('dr.'+name,JSON.stringify(value))
    return true
  }catch{return false}
}
