const {chromium}=require('playwright')
const path=require('node:path')
const fs=require('node:fs')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'msedge'})
 try{
  const page=await browser.newPage()
  const errors=[]
  page.on('console',m=>{if(m.type()==='error'||m.text().includes('2D renderer'))errors.push(m.text())})
  page.on('pageerror',e=>errors.push(e.message))
  await page.setContent('<canvas width="1250" height="1200"></canvas>')
  for(const name of ['core','pet','model','rig','character','pointer'])await page.addScriptTag({path:path.resolve('src',name+'.js')})
  const url=await page.evaluate(()=>{
    const el=document.querySelector('canvas'),c=el.getContext('2d')
    c.fillStyle='#e7e7e7';c.fillRect(0,0,1250,1200)
    for(let j=0;j<5;j++)for(let i=0;i<5;i++){
      const anim=new Rig.Animator()
      let m
      for(let k=0;k<120;k++)m=anim.frame({t:k/60,name:'sit',phase:0},1/60,0,0,0)
      const id=j===4?['coal','marmalade','border','panda','capy'][i]:'coal'
      if(j===0)Object.assign(m,{yaw:(i-2)*.65,neck:(2-i)*.2,tilt:.045})
      if(j===1)Object.assign(m,{yaw:i*Math.PI/4,neck:0,stand:1,gait:1,fast:1,stride:i*.79})
      if(j===2)for(let k=0;k<=i*15;k++)m=anim.frame({name:'sleep',t:k/60,phase:k/300},1/60,0,0,0)
      if(j===3)for(let k=0;k<=[0,4,8,11,22][i];k++)m=anim.frame({name:'left',t:k/60,phase:k/32.4},1/60,0,0,0)
      const pose=Rig.anatomy(id,m)
      if(!Model.paint(c,pose,i*250+125,j*240+124,201))throw Error('3D renderer unavailable')
    }
    return el.toDataURL()
  }).catch(e=>{throw Error(e.message+errors)})
  fs.mkdirSync('.test',{recursive:true})
  fs.writeFileSync('.test/poses.png',Buffer.from(url.split(',')[1],'base64'))
  const strip=await page.evaluate(()=>{
    const sheet=document.createElement('canvas')
    sheet.width=1840;sheet.height=380
    const g=sheet.getContext('2d')
    g.scale(2,2)
    const background=g.createLinearGradient(0,0,0,190)
    background.addColorStop(0,'#f1f0ee');background.addColorStop(1,'#e7e6e6')
    g.fillStyle=background;g.beginPath();g.roundRect(0,0,920,190,20);g.fill()
    for(let i=0;i<5;i++){
      const actor=new Rig.Animator()
      const f={name:['sit','run','left','pat','sleep'][i],phase:.37,t:.37,renderSize:360}
      const steps=i===2?13:96
      for(let step=0;step<steps;step++){
        f.pose=actor.frame({...f,phase:f.phase*(step+1)/steps},1/60,0,0,0)
      }
      if(i===0)Object.assign(f.pose,{yaw:-.84,neck:.49,tilt:.16})
      if(i===1)Object.assign(f.pose,{yaw:1.07,neck:-.20,stride:6.09,tilt:-.03})
      const spot={x:408,y:159}
      if(i===2){
        Object.assign(f.pose,{yaw:-.78,neck:.13,target:{x:-92,y:94,side:-1}})
        PointerArt.draw(g,'dot',spot.x,spot.y,19,'#ffbc23',.37,.9)
      }
      Art.draw(g,'coal',[81,274,470,640,819][i],96,148,f)
      if(i===2)PointerArt.feedback(g,spot,f.phase,115,'#ffbc23')
    }
    return sheet.toDataURL()
  })
  fs.mkdirSync('docs',{recursive:true})
  fs.writeFileSync('docs/motions.png',Buffer.from(strip.split(',')[1],'base64'))
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})()
