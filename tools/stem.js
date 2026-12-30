// Isolate the small type-5 saguaro from the grid. Run in separate processes
// because solid obstacles in the 161085cc course belong to the module.
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const root=pathToFileURL(resolve(process.env.ROOT||'.','src')+'/')
const {Race,idle}=await import(new URL('race.js',root))
const {obstacle,elevation,project}=await import(new URL('course.js',root))
const legacy=process.argv.includes('--legacy')
const field=legacy?null:new (await import(new URL('cacti.js',root))).Cacti()
const x=-8,z=-16.22,size=.72
if(legacy)obstacle(x,-19,size*.246,size*3)
else if(!process.argv.includes('--empty'))field.add(x,-19,size)
const race=new Race(false,field),c=race.player
Object.assign(c,{x,z,y:elevation(x,z),loc:project(x,z),d:-z,yaw:0,v:25})
for(let i=0;i<=120;i++){
  race.tick(idle)
  if(i===0||i===120)console.log(JSON.stringify({tick:i+1,v:c.v,x:c.x,z:c.z,hit:c.hit,
    impulse:c.impact?.impulse||0,dents:[...c.dents],broken:race.breaks?.count||0}))
}
