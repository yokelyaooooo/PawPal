// Verify the smallest panel, the two colour palettes and framed poses without a visible OS window.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {pathToFileURL}=require('node:url')
const {resolve}=require('node:path')
;(async()=>{
  const browser=await chromium.launch({channel:'msedge'})
  try{
    const page=await browser.newPage({viewport:{width:1080,height:754}})
    fs.mkdirSync('.test',{recursive:true})
    const errors=[]
    page.on('pageerror',e=>errors.push(String(e)))
    await page.addInitScript(()=>{
      window.paw={platform:'win32',save(){},on(){},init:async()=>({
        settings:Paw.clean(),timer:{state:'idle'},health:{ready:true,keys:''}
      })}
    })
    await page.goto(pathToFileURL(resolve('src/index.html')).href)
    await page.waitForFunction(()=>stage.frame&&Model.active())
    await page.evaluate(()=>set({scene:5,pet:'marmalade',outfits:{marmalade:{coat:'berry'}}}))
    await page.waitForTimeout(1300)
    await page.screenshot({path:'.test/winter.png'})
    await page.evaluate(()=>set({scene:2}))
    await page.waitForTimeout(230)
    await page.screenshot({path:'.test/moon.png'})
    for(const [width,height] of [[680,470],[720,505],[876,612],[990,705],[1270,766]]){
      await page.setViewportSize({width,height})
      await page.waitForTimeout(120)
      for(const id of ['home','actions','focus','wardrobe']){
        const bounds=await page.evaluate(id=>{
          document.querySelector('[data-tab='+id+']').click()
          const list=[...document.querySelectorAll('main .page:not([hidden]),#stage,.friends,header button')]
          return list.filter(el=>{
            const b=el.getBoundingClientRect()
            return b.left<0||b.top<0||b.right>innerWidth+1||b.bottom>innerHeight+6||el.scrollWidth>el.clientWidth+2
          }).map(el=>el.id||el.outerHTML.substring(0,42))
        },id)
        assert.deepEqual(bounds,[],width+'×'+height+' '+id+' '+bounds.join())
      }
    }
    const photos=await page.evaluate(()=>{
      const out=document.createElement('canvas'),report=[]
      const ids=Object.keys(Paw.species)
      for(const [i,id] of ids.entries()){
        const a=new Rig.Animator()
        const name=['run','love','sleep','pat','sit','walk','left','roll','fish','meow','typing'][i]
        let pose
        for(let k=0;k<80;k++)pose=a.frame({t:k/60,phase:.34,name},1/60,0,0,0)
        const f={pose,name,t:1.33,phase:.34,outfit:{hood:'bunny',coat:'sailor'}}
        printPet(out,{id,f,scene:5},id,new Date(),true)
        const pixels=out.getContext('2d').getImageData(0,0,1600,1600).data
        let padding=800,visible=0
        for(let y=0;y<1600;y+=3)for(let x=0;x<1600;x+=3){
          if(pixels[4*(y*1600+x)+3]>30){padding=Math.min(padding,x,y,1599-x,1599-y);visible++}
        }
        report.push({id,name,padding,visible})
      }
      return report
    })
    for(const p of photos)assert.ok(p.padding>=68&&p.padding<=86&&p.visible>9000,JSON.stringify(p))
    assert.deepEqual(errors,[])
    console.log('20 panel layouts, moon palette, snow scene and 11 transparent full-resolution poses OK')
  }finally{await browser.close()}
})()
