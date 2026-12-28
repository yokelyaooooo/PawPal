'use strict'
const {chromium}=require('playwright')
const fs=require('node:fs')
const path=require('node:path')
const assert=require('node:assert/strict')
;(async()=>{
  const browser=await chromium.launch({channel:'msedge'})
  try{
    const page=await browser.newPage({deviceScaleFactor:1.5})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.stack))
    page.on('console',line=>{if(line.type()==='warning')console.log(line.text())})
    for(const name of ['core','pet','rig','model','character'])await page.addScriptTag({path:path.resolve('src',name+'.js')})
    await page.evaluate(()=>{
      window.sheet=(sample,flat=false)=>{
        const out=document.createElement('canvas')
        const all=sample===null
        const w=all?250:264,h=all?252:252,cols=all?6:2
        out.width=cols*w;out.height=h*(all?4:1)
        const c=out.getContext('2d')
        const draw=(id,name,i,j,t,hood,coat)=>{
          const anim=new Rig.Animator()
          const f={name,t,phase:(t/3.2)%1,lookX:name==='busy'?.68+.22*Math.cos(t*4):.09*Math.sin(t*5),
            lookY:name==='busy'?-.29+.2*Math.sin(t*4):.78,outfit:{hood,coat}}
          for(let n=0;n<60;n++)f.pose=anim.frame({...f,t:t+(n-59)/60},1/60,0,0,0)
          c.fillStyle=name==='busy'?'#fff1d2':'#dcf6f3'
          c.fillRect(i*w,j*h,w,h)
          Art.draw(c,id,i*w+w*.5,j*h+133,189,f)
        }
        if(flat)Model.paint=()=>false
        if(all){
          for(const [i,id] of Object.keys(Paw.species).entries())for(const [j,name] of ['busy','typing'].entries()){
            const hood=['none','none','frog','berry','none','chick','bunny','none','bear','none','none'][i]
            draw(id,name,i%cols,Math.floor(i/cols)+2*j,1+i*.23,hood,['none','garden','bee','star','none','none','sailor','none','berry','sailor','none'][i])
          }
        }else{
          draw('marmalade','busy',0,0,sample,'none','garden')
          draw('ragdoll','typing',1,0,sample,'bunny','sailor')
        }
        return out.toDataURL().split(',')[1]
      }
    })
    fs.mkdirSync('.test',{recursive:true})
    fs.writeFileSync('docs/status.png',Buffer.from(await page.evaluate(()=>sheet(null)),'base64'))
    assert.ok(await page.evaluate(()=>Model.active()))
    if(process.argv.includes('--demo')){
      fs.mkdirSync('.test/status',{recursive:true})
      for(let i=0;i<120;i++)fs.writeFileSync('.test/status/'+i+'.png',Buffer.from(await page.evaluate(i=>sheet(i/30),i),'base64'))
    }
    fs.writeFileSync('.test/status-flat.png',Buffer.from(await page.evaluate(()=>sheet(null,true)),'base64'))
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})()
