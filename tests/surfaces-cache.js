// Explicit integration check, not in the fast npm test suite. An isolated
// temporary copy owns all fault-injected files; no project maps are removed.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {createRequire} from 'node:module'
import {spawnSync} from 'node:child_process'

const root=fileURLToPath(new URL('../',import.meta.url))
const fixture=fs.mkdtempSync(path.join(os.tmpdir(),'dust-surfaces-'))
const require=createRequire(import.meta.url)
fs.mkdirSync(path.join(fixture,'tools'),{recursive:true})
fs.mkdirSync(path.join(fixture,'node_modules'),{recursive:true})
for(const name of ['package.json','package-lock.json','tools/surfaces.js','tools/surface-inputs.json'])
  fs.copyFileSync(path.join(root,name),path.join(fixture,name))
fs.cpSync(path.dirname(require.resolve('jpeg-js/package.json')),path.join(fixture,'node_modules/jpeg-js'),{recursive:true})

const at=name=>path.join(fixture,name)
const manifest=()=>JSON.parse(fs.readFileSync(at('.dust-rush-cache/surfaces.json'),'utf8'))
const maps=['strata.jpg','playa.jpg']
const hashes=()=>Object.fromEntries(maps.map(name=>[name,createHash('sha256').update(fs.readFileSync(at('public/'+name))).digest('hex')]))
const mtimes=()=>maps.map(name=>fs.statSync(at('public/'+name),{bigint:true}).mtimeNs)
const set=(name,object)=>fs.writeFileSync(at(name),JSON.stringify(object,null,2)+'\n')
const run=(label,kind,args=[])=>{
  const started=performance.now()
  const r=spawnSync(process.execPath,[at('tools/surfaces.js'),...args],{cwd:fixture,encoding:'utf8',timeout:120000})
  const seconds=(performance.now()-started)/1000
  if(r.error)throw r.error
  if(kind==='failure'){
    assert.notEqual(r.status,0,label)
    assert.equal(manifest().state,'pending',label)
  }else{
    assert.equal(r.status,0,r.stderr)
    assert.ok(r.stdout.includes(kind==='hit'?'cache hit':'generated strata.jpg'),label)
    assert.equal(manifest().state,'ready',label)
    assert.deepEqual(manifest().outputs,hashes(),label)
  }
  console.log(JSON.stringify({label,seconds,status:r.status,state:manifest().state,hashes:kind==='failure'?null:hashes(),stdout:r.stdout.trim(),stderr:r.stderr.trim()}))
}
assert.equal(fs.existsSync(at('public/strata.jpg')),false)
assert.equal(fs.existsSync(at('public/playa.jpg')),false)
run('clean maps','generated')
const clean=hashes(),originalMtimes=mtimes()
for(let i=1;i<=3;i++){
  run('unchanged '+i,'hit')
  assert.deepEqual(hashes(),clean)
  assert.deepEqual(mtimes(),originalMtimes)
}
fs.renameSync(at('public/playa.jpg'),at('playa-missing-fixture.jpg'))
run('missing playa','generated');assert.deepEqual(hashes(),clean)
fs.writeFileSync(at('public/strata.jpg'),'damaged jpeg')
run('corrupt strata','generated');assert.deepEqual(hashes(),clean)
set('tools/surface-inputs.json',{seed:4207})
run('changed input seed','generated')
const changed=hashes();for(const name of maps)assert.notEqual(changed[name],clean[name])
run('forced unchanged input','generated',['--force']);assert.deepEqual(hashes(),changed)
const source=fs.readFileSync(at('tools/surfaces.js'),'utf8')
fs.writeFileSync(at('tools/surfaces.js'),source+'\n// Changed generator fixture.\n')
run('generator source changed','generated');assert.deepEqual(hashes(),changed)
const pkg=JSON.parse(fs.readFileSync(at('node_modules/jpeg-js/package.json'),'utf8'))
set('node_modules/jpeg-js/package.json',{...pkg,version:pkg.version+'-fixture'})
run('installed dependency version changed','generated');assert.deepEqual(hashes(),changed)
// Fail after replacing strata. A directory cannot be replaced by a file;
// a changed seed means the first output actually differs from the old pair.
set('tools/surface-inputs.json',{seed:4206})
fs.renameSync(at('public/playa.jpg'),at('playa-failure-fixture.jpg'))
fs.mkdirSync(at('public/playa.jpg'))
run('failed second output','failure')
assert.equal(createHash('sha256').update(fs.readFileSync(at('public/strata.jpg'))).digest('hex'),clean['strata.jpg'])
assert.equal(fs.statSync(at('public/playa.jpg')).isDirectory(),true)
fs.renameSync(at('public/playa.jpg'),at('playa-blocking-directory'))
run('recover pending cache','generated');assert.deepEqual(hashes(),clean)
fs.writeFileSync(at('.dust-rush-cache/surfaces.json'),'{bad')
run('corrupt manifest','generated');assert.deepEqual(hashes(),clean)
run('recovered warm cache','hit')
console.log('PASS isolated surface cache; fixture is outside the checkout')
