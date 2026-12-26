// Rebuild the static UI mask and sRGB textures with npm run art.
// The game uses the checked-in output, so a player never needs Playwright.
import {webkit,chromium} from 'playwright'
import {writeFileSync} from 'node:fs'

const browser=process.env.CHROMIUM?await chromium.launch({executablePath:process.env.CHROMIUM}):await webkit.launch()
try{
 const page=await browser.newPage()
 const maps=await page.evaluate(()=>{
  const {PI}=Math
  function rng(seed){return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)}
  const rand=rng(30749),dice=(a,b)=>a+rand()*(b-a)
  const out={}
  function bake(name,w,h,draw){
    const c=document.createElement('canvas')
    c.width=w;c.height=h
    draw(c.getContext('2d'),w,h)
    out[name]=c.toDataURL('image/png')
  }
  bake('dome',1024,512,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h)
    for(const [a,b] of [[0,'#1b528f'],[.32,'#85b9da'],[.44,'#ffecce'],[.49,'#fff5dc'],[.505,'#5e2718'],[.55,'#c76634'],[.78,'#f8ac52'],[1,'#77442f']])g.addColorStop(a,b)
    c.fillStyle=g;c.fillRect(0,0,w,h)
    for(let i=0;i<60;i++){
      const l=dice(2,38)
      c.fillStyle=rand()<.4?'#592b23':'#aa5331';c.fillRect(dice(0,w),h*.51-l,dice(5,70),l)
    }
    c.fillStyle='white';c.fillRect(0,203,w,11);c.fillRect(490,90,220,89)
  })
  bake('sign',256,512,c=>{
    c.fillStyle='#ff4e19';c.fillRect(0,0,256,512)
    c.fillStyle='#fff5d5'
    for(let j=0;j<3;j++){
      const y=j*105+175
      c.beginPath();c.moveTo(20,y);c.lineTo(128,y-74);c.lineTo(236,y);c.lineTo(236,y+64);c.lineTo(128,y-10);c.lineTo(20,y+64);c.fill()
    }
    c.fillStyle='#291a15';c.fillRect(0,0,256,36);c.fillRect(0,470,256,42)
  })
  bake('start',2048,160,(c,w,h)=>{
    c.fillStyle='#201d19';c.fillRect(0,0,w,h)
    c.font='italic 900 126px sans-serif';c.textAlign='center';c.fillStyle='#ffefcf';c.fillText('DUST',w/2-195,128)
    c.fillStyle='#ff5825';c.fillText('RUSH',w/2+195,128)
    for(let i=0;i<16;i++)for(let j=0;j<4;j++){
      c.fillStyle=(i+j)%2?'#f7e8d1':'#201d19'
      c.fillRect(i*40,j*40,40,40);c.fillRect(w-640+i*40,j*40,40,40)
    }
  })
  bake('badge',512,244,(c,w,h)=>{
    c.fillStyle='#242123';c.fillRect(0,0,w,h);c.lineWidth=12;c.strokeStyle='#e7d2a3';c.strokeRect(8,8,496,228)
    c.fillStyle='#fbcb78';c.textAlign='center';c.font='bold 34px sans-serif';c.fillText('A R I Z O N A',256,56)
    c.font='900 151px sans-serif';c.fillStyle='#fff2ca';c.fillText('DR 07',256,196)
  })
  bake('num',512,344,(c,w,h)=>{
    c.textAlign='center';c.translate(256,0);c.transform(1,0,-.18,1,29,0)
    c.font='900 298px sans-serif';c.fillStyle='#113837';c.fillText('07',0,302)
    c.fillStyle='#fff2cf';c.fillText('07',-10,291)
    c.fillRect(-238,74,60,29);c.fillRect(-241,118,39,22)
  })
  bake('letters',512,512,c=>{
    c.translate(256,256);c.fillStyle='#ffedcd'
    for(const text of ['D U N E   S P O R T','R A L L Y   M / T']){
      c.save();c.font='900 30px Barlow, sans-serif';c.textAlign='center'
      c.rotate(-(text.length-1)*.046)
      for(const ch of text){c.fillText(ch,0,-184);c.rotate(.092)}
      c.restore();c.rotate(PI)
    }
    for(let i=0;i<2;i++){
      c.rotate(PI)
      for(let j=0;j<3;j++)c.fillRect(184,-22+j*15,18,8)
    }
  })
  bake('pennant',384,168,(c,w,h)=>{
    c.fillStyle='#ff5a14';c.fillRect(0,0,w,h)
    c.fillStyle='#ffe7ac'
    for(let i=0;i<4;i++)for(let j=0;j<6;j++)if((i+j)%2===0)c.fillRect(259+i*28,j*28,28,28)
    c.fillStyle='#431f13';c.font='italic 900 127px sans-serif';c.fillText('07',45,132)
  })
  bake('contact',128,256,(c,w,h)=>{
    c.scale(1,2)
    const g=c.createRadialGradient(64,64,5,64,64,64)
    g.addColorStop(0,'rgba(9,3,1,.95)');g.addColorStop(.59,'rgba(9,3,1,.81)');g.addColorStop(.84,'rgba(15,4,0,.38)');g.addColorStop(1,'rgba(20,6,0,0)')
    c.fillStyle=g;c.fillRect(0,0,w,h)
  })
  bake('stamp',64,128,c=>{
    c.fillStyle='#281209'
    c.globalAlpha=.41;c.fillRect(0,0,64,128);c.globalAlpha=.84
    for(let i=0;i<8;i++){
      c.fillRect(0,i*16,31,11);c.fillRect(34,i*16+6,30,10)
    }
  })
  const r=rng(14),grain=document.createElement('canvas')
  grain.width=540;grain.height=410
  const g=grain.getContext('2d')
  g.fillRect(0,0,540,410);g.globalCompositeOperation='destination-out'
  for(let i=0;i<9800;i++){
    const n=r()**5*3
    g.globalAlpha=r()*.89
    const x=r()*540,y=r()*410
    g.fillRect(x,y,1+r()*n*1.52,1+n)
    if(i%121===0)g.fillRect(x,y,11+r()*20,1)
  }
  out.grain=grain.toDataURL('image/png')
  return out
 })
 writeFileSync('src/decals.json',JSON.stringify(maps,null,2)+'\n')
 console.log('Wrote',Object.keys(maps).length,'baked images')
}finally{await browser.close()}
