// Render the actual outfits at several camera angles, using the same rig as the desktop.
const {chromium}=require('playwright')
const path=require('node:path')
const fs=require('node:fs')
const assert=require('node:assert/strict')
;(async()=>{
  const browser=await chromium.launch({channel:'msedge'})
  try{
    fs.mkdirSync('.test',{recursive:true})
    fs.mkdirSync('docs',{recursive:true})
    const page=await browser.newPage()
    const warnings=[]
    page.on('console',e=>{if(e.text().includes('2D renderer'))warnings.push(e.text())})
    for(const name of ['core','pet','model','rig','character'])await page.addScriptTag({path:path.resolve('src',name+'.js')})
    for(const test of ['lineup','fit','wardrobe','flat']){
      const data=await page.evaluate(test=>{
        const cols=test==='lineup'?Math.max(...Paw.groups.map(g=>g.length)):6
        const hoods=Object.keys(Paw.hoods).slice(1),coats=Object.keys(Paw.coats).slice(1)
        const sheet=document.createElement('canvas')
        const rows=test==='fit'?6:test==='wardrobe'?3:Paw.groups.length
        const w=test==='fit'?212:256,h=w
        sheet.width=w*cols;sheet.height=h*rows
        if(test==='flat')Model.paint=()=>false
        const c=sheet.getContext('2d')
        c.fillStyle='#fffaf2'
        c.fillRect(0,0,w*cols,h*rows)
        for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
          const anim=new Rig.Animator()
          let id=Paw.groups[j%Paw.groups.length][i]||Paw.sheep[i%3]
          let outfit={hood:hoods[i]||'none',coat:coats[i]||'none'}
          if(test==='lineup')outfit={charm:id==='tuxedo'||id==='latte'}
          if(test==='wardrobe'){
            id=j===0?(i===5?'lamb':'coal'):Paw.groups[1][i]||'lamb'
            if(j===1)outfit={charm:id==='tuxedo'}
            if(j===2)outfit={hood:hoods[(i+2)%5],coat:coats[(i+3)%5]}
          }
          const name=test==='fit'?['sit','sit','run','left','sleep','sit'][j]:'sit'
          const f={t:1,phase:.35,name,renderSize:310,outfit}
          for(let k=0;k<90;k++)f.pose=anim.frame({...f,t:k/60},1/60,0,0,0)
          if(test==='fit'){
            if(j===0)Object.assign(f.pose,{yaw:0,neck:0,tilt:0})
            if(j===2)Object.assign(f.pose,{yaw:1.45,neck:-.13,stride:6.08})
            if(j===3)Object.assign(f.pose,{yaw:-.78,neck:.07})
            if(j===5)Object.assign(f.pose,{yaw:2.61,neck:.24})
          }else Object.assign(f.pose,{yaw:-.79,neck:.56,tilt:.06*(i%2?1:-1)})
          if(test==='lineup'&&i>=Paw.groups[j].length)continue
          const center=test==='lineup'?(cols-Paw.groups[j].length)*w*.5:0
          c.save();c.translate(i*w+center,j*h)
          c.fillStyle=['#ffede7','#edf6e6','#ffe8ec','#f3e9fb','#ffefca','#d9f1fc'][i]
          c.beginPath();c.roundRect(6,6,w-12,h-12,28);c.fill()
          Art.draw(c,id,w*.5,h*.54,h*.804,f)
          c.restore()
        }
        if(test!=='flat'&&!Model.active())throw Error('WebGL unavailable')
        return sheet.toDataURL()
      },test).catch(e=>{throw Error(e.message+' '+warnings)})
      fs.writeFileSync((['wardrobe','lineup'].includes(test)?'docs/':'.test/')+test+'.png',Buffer.from(data.split(',')[1],'base64'))
    }
    assert.deepEqual(warnings,[])
    console.log('Verified 3D wardrobe, portraits, motion poses and fallback')
  }finally{await browser.close()}
})()
