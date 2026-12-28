// Render complete strides at the same camera azimuth for every companion.
const {chromium}=require('playwright')
const path=require('node:path')
const fs=require('node:fs')
const assert=require('node:assert/strict')
const before=process.argv.includes('--before')
;(async()=>{
  const browser=await chromium.launch({channel:'msedge'})
  try{
    fs.mkdirSync('.test',{recursive:true})
    fs.mkdirSync('docs',{recursive:true})
    const page=await browser.newPage()
    for(const name of ['core','pet','model','rig','character'])await page.addScriptTag({path:path.resolve('src',name+'.js')})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    if(!before){
      // Keep the desktop pixel sizes intact, including the outline and contact shadows.
      const sizes=await page.evaluate(()=>{
        const sheet=document.createElement('canvas'),c=sheet.getContext('2d')
        const pets=Object.entries(Paw.species)
        sheet.width=946;sheet.height=56+86*pets.length
        c.fillStyle='#fff1ca';c.fillRect(0,0,sheet.width,56)
        c.textBaseline='middle';c.textAlign='center'
        c.font='bold 17px "Microsoft YaHei UI",sans-serif'
        c.fillStyle='#413731'
        c.fillText('伙伴',66,28)
        c.fillText('散步  ·  72 px',274,28)
        c.fillText('奔跑  ·  72 px',570,28)
        c.fillText('奔跑  ·  32 px',829,28)
        c.font='bold 15px "Microsoft YaHei UI",sans-serif'
        for(const [i,[id,[,type]]] of pets.entries()){
          const y=56+86*i
          c.fillStyle=i%2?'#eeece9':'#f8f7f4';c.fillRect(0,y,sheet.width,86)
          c.fillStyle='#514941';c.fillText(type,66,y+43)
          for(const [name,size,left,gap,beats] of [
            ['walk',72,175,97,[0,.25,.5]],['run',72,472,97,[.96,.31,.62]],['run',32,746,55,[.96,.23,.48,.72]]
          ]){
            const actor=new Rig.Animator()
            let state
            for(let j=0;j<60;j++)state=actor.frame({name,t:j/60,phase:0},1/60,0,0,0)
            for(const [k,beat] of beats.entries()){
              const pose={...state,yaw:1.34,neck:-.18,tilt:.03,stride:beat*2*Math.PI}
              Art.draw(c,id,left+gap*k,y+45,size,{name,pose,phase:beat,t:beat,renderSize:size})
            }
          }
        }
        if(!Model.active())throw Error('WebGL unavailable')
        return sheet.toDataURL()
      })
      fs.writeFileSync('docs/gait-sizes.png',Buffer.from(sizes.split(',')[1],'base64'))
    }
    for(const view of ['run','walk','angles','flat']){
      const data=await page.evaluate(view=>{
        const sheet=document.createElement('canvas')
        const c=sheet.getContext('2d'),w=163,h=140
        const rows=view==='angles'?6:Object.keys(Paw.species).length
        sheet.width=w*8;sheet.height=h*rows
        if(view==='flat')Model.paint=()=>false
        for(let j=0;j<rows;j++){
          const id=view==='angles'?['coal','british','capy','panda','border','ragdoll'][j]:Object.keys(Paw.species)[j]
          const name=view==='walk'?'walk':'run'
          const actor=new Rig.Animator()
          let state
          for(let i=0;i<75;i++)state=actor.frame({name,t:i/60,phase:0},1/60,0,0,0)
          for(let i=0;i<8;i++){
            const angle=view==='angles'?[.33,1.11,1.67,2.35,Math.PI,3.84][j]:1.51
            const beat=i*Math.PI/4
            const pose={...state,yaw:angle,neck:-.085,tilt:.03,stride:beat,t:beat/20}
            const outfit=view==='angles'?{hood:'frog',coat:['sailor','star','bee'][j%3]}:{}
            const f={pose,outfit,name,t:beat/20,phase:i/8,renderSize:178}
            c.fillStyle=(j+i)%2?'#edece9':'#f6f5f3'
            c.fillRect(i*w,j*h,w,h)
            Art.draw(c,id,(i+.5)*w,(j+.545)*h,126,f)
          }
        }
        if(view!=='flat'&&!Model.active())throw Error('WebGL unavailable')
        return sheet.toDataURL()
      },view)
      fs.writeFileSync('.test/'+(before?'old-':'new-')+view+'.png',Buffer.from(data.split(',')[1],'base64'))
    }
    if(!before){
      // Render the same pose with and without the hind legs. Measure the
      // visible silhouette added by them, at real desktop pixel sizes.
      await page.reload()
      for(const name of ['core','pet','model','rig','character'])await page.addScriptTag({path:path.resolve('src',name+'.js')})
      const report=await page.evaluate(()=>{
        const c=document.createElement('canvas')
        c.width=c.height=144
        const ctx=c.getContext('2d',{willReadFrequently:true})
        const results=[]
        function pixels(pose,size){
          ctx.clearRect(0,0,144,144)
          if(!Model.paint(ctx,pose,72,72,size))throw Error('Missing WebGL')
          return ctx.getImageData(0,0,144,144).data
        }
        for(const id of Object.keys(Paw.species)){
          for(const [name,size,outfit] of [['walk',72,{}],['run',72,{coat:'sailor'}],['run',32,{}]]){
            const actor=new Rig.Animator(),counts=[]
            let state
            for(let i=0;i<60;i++)state=actor.frame({name,t:i/60,phase:.3},1/60,0,0,0)
            for(let k=0;k<16;k++){
              const pose=Rig.anatomy(id,{...state,yaw:Math.PI/2,neck:0,stride:k*Math.PI/8},outfit)
              const full=pixels(pose,size)
              const body=pixels({...pose,parts:pose.parts.filter(p=>!p.rear&&p.kind!==24&&p.kind!==25)},size)
              let visible=0
              for(let i=3;i<body.length;i+=4)visible+=Math.max(0,full[i]-body[i])/255
              counts.push(visible)
            }
            results.push({id,name,size,min:Math.floor(Math.min(...counts)),avg:Math.round(counts.reduce((a,b)=>a+b)/counts.length)})
          }
        }
        return results
      })
      console.table(report)
      fs.writeFileSync('.test/hind-visibility.json',JSON.stringify(report,null,2))
      for(const item of report){
        assert.ok(item.min>=(item.size===32?10:65), 'rear legs lost in the torso: '+JSON.stringify(item))
      }
    }
    assert.deepEqual(errors,[])
    console.log('Rendered all walk and run cycles, dressed views and 2D fallback')
  }finally{await browser.close()}
})()
