const {chromium}=require('playwright')
const path=require('node:path')
const fs=require('node:fs')
const assert=require('node:assert/strict')
;(async()=>{
  const browser=await chromium.launch({channel:'msedge'})
  try{
    const page=await browser.newPage()
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    for(const name of ['core','pet','model','rig','character'])await page.addScriptTag({path:path.resolve('src',name+'.js')})
    const sheet=await page.evaluate(()=>{
      const el=document.createElement('canvas')
      el.width=1920;el.height=1040
      const c=el.getContext('2d')
      for(const [j,name] of ['roll','roll','tumble','push'].entries()){
        const id=['marmalade','ragdoll','border','calico'][j]
        const outfit=[{},{hood:'bunny',coat:'sailor'},{coat:'bee'},{hood:'frog',coat:'garden'}][j]
        const anim=new Rig.Animator()
        const ticks=Math.round(Paw.duration[name]*.06)
        c.fillStyle=['#fff3d4','#eae4ff','#e0f4ff','#e2f6e8'][j];c.fillRect(0,j*260,1920,260)
        let i=0
        for(let k=0;k<=ticks;k++){
          const f={name,phase:k/ticks,t:k/60,outfit,folder:name==='push',pushYaw:1.26}
          f.pose=anim.frame(f,1/60,0,0,0)
          if(k>=ticks*(i+.32)/8&&i<8){
            Art.draw(c,id,i*240+(f.folder?99:120),130+j*260,f.folder?178:191,f)
            i++
          }
        }
      }
      if(!Model.active())throw Error('WebGL required')
      return el.toDataURL()
    })
    fs.writeFileSync('docs/play.png',Buffer.from(sheet.split(',')[1],'base64'))
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})()
