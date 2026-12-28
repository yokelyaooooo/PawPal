// Deterministic input and display clock. Read actual camera transforms instead of
// assuming that a keyframe with a "tap" label actually reached the target.
const {chromium}=require('playwright')
const path=require('node:path')
const fs=require('node:fs')
const assert=require('node:assert/strict')
;(async()=>{
  const browser=await chromium.launch({channel:'msedge'})
  try{
    const page=await browser.newPage({viewport:{width:1280,height:800}})
    await page.setContent('<style>body{margin:0}canvas{position:absolute;width:540px;height:480px}#marker{width:128px;height:128px}</style><canvas id="actor"></canvas><canvas id="marker"></canvas>')
    for(const name of ['core','pet','model','rig','character','pointer','stage'])await page.addScriptTag({path:path.resolve('src',name+'.js')})
    const result=await page.evaluate(()=>{
      let now=0,lastFrame
      performance.now=()=>now
      window.requestAnimationFrame=()=>0
      const node=document.querySelector('#actor')
      const stage=new Stage(node,Paw.clean({size:128,gap:18}),false)
      const step=(ms=1000/60)=>{now+=ms;stage.loop(now)}
      const settle=(n=45)=>{for(let i=0;i<n;i++)step()}
      const original=Model.paint
      Model.paint=(c,pose,x,y,size,...args)=>{
        lastFrame={pose,x,y,size}
        return original(c,pose,x,y,size,...args)
      }
      const errors=[]
      const inspect=(p,key)=>{
        const {pose,x,y,size}=lastFrame
        const feet=pose.parts.filter(a=>a.kind===3).slice(-2)
        for(const i of key==='middle'?[0,1]:[key==='left'?0:1]){
          const [u,v,w]=feet[i].knots.slice(-4)
          const coord=j=>(pose.view[j]*u+pose.view[3+j]*v+pose.view[6+j]*w+pose.pivot[j])*size/220
          const dx=key==='middle'?(i?9.5:-9.5)*size/220:0
          errors.push(Math.hypot(x+coord(0)-p.x-dx,y-coord(1)-p.y))
        }
      }
      const sheet=document.createElement('canvas')
      const w=205,h=166
      sheet.width=8*w;sheet.height=6*h
      const g=sheet.getContext('2d')
      const snapshot=(col,row)=>{
        const {x,y}=stage.pos
        g.save()
        g.translate(col*w,row*h)
        g.fillStyle='#e9e9e9';g.fillRect(0,0,w-2,h-2)
        g.beginPath();g.rect(0,0,w-2,h-2);g.clip()
        g.translate(w/2-x,h/2-y)
        for(const layer of [node,stage.marker]){
          const trans=new DOMMatrix(layer.style.transform)
          g.drawImage(layer,trans.e,trans.f)
        }
        g.restore()
      }
      const p={x:460,y:370}
      stage.point(p);settle()
      for(const [row,key] of ['left','right','middle'].entries()){
        if(row===1)stage.configure({...stage.settings,pointer:'fish',color:'sky',pointerSize:24})
        if(row===2)stage.configure({...stage.settings,pointer:'paw',color:'berry',pointerSize:23})
        stage.event(key);stage.event('up')
        const frames=[0,2,4,6,8,10,13,18]
        for(let i=0;i<=18;i++){
          step()
          if(frames.includes(i))snapshot(frames.indexOf(i),row)
          if(i===11)inspect(p,key)
        }
        settle()
      }
      stage.configure({...stage.settings,pointer:'dot',color:'honey',pointerSize:10})
      stage.action('sleep')
      for(let i=0;i<=66;i++){
        step()
        const frames=[1,8,14,24,35,44,49,66]
        if(frames.includes(i))snapshot(frames.indexOf(i),3)
      }
      stage.reset();stage.point({x:120,y:420});settle()
      for(let i=0;i<60;i++){
        stage.point({x:120+i*13,y:420-Math.sin(i/14)*35});step()
        if(i>=32&&(i-32)%3===0&&i<56)snapshot((i-32)/3,4)
      }
      for(let i=0;i<24;i++){
        stage.point({x:900-i*17,y:450+i*4});step()
        if(i%3===0)snapshot(i/3,5)
      }
      if(!Model.active())throw Error('3D rendering unavailable')
      // Also verify the smallest and largest desktop rigs while dressed.
      stage.configure(Paw.clean({...stage.settings,pet:'british',outfits:{british:{hood:'bunny',coat:'bee'}}}))
      for(const [i,p] of [{x:0,y:0},{x:1279,y:799},{x:1195,y:19},{x:9,y:759},{x:611,y:425}].entries()){
        stage.configure({...stage.settings,size:i%2?128:32,gap:100,speed:1})
        stage.reset();stage.point({x:720,y:450});settle(6)
        stage.point(p);stage.event('left');stage.event('up')
        const deadline=stage.motion.act.at+stage.motion.act.approach+190
        const hz=[30,60,120,165,60][i]
        while(now<deadline){
          step(1000/hz)
          if(i===4)stage.point({x:900,y:600})
        }
        inspect(p,'left')
      }
      stage.reset();stage.point({x:900,y:600});settle(20)
      stage.event('left');stage.event('up')
      settle(6)
      stage.event('left');stage.event('up')
      settle(5)
      inspect({x:900,y:600},'left')
      settle(18)
      inspect({x:900,y:600},'left')
      stage.event('left')
      stage.point({x:1040,y:601});settle(11)
      if(stage.motion.act?.target||stage.previous!=='push')throw Error('drag kept an active tap')
      const dragOffsets=[]
      for(const size of [32,72,128])for(const [dx,dy] of [[8,0],[-8,0],[0,7],[0,-7],[5,-4]]){
        stage.configure({...stage.settings,size})
        stage.reset()
        const p={x:640,y:400}
        stage.point(p);settle(12)
        stage.event('left')
        for(let i=1;i<=40;i++){
          const target={x:p.x+dx*i,y:p.y+dy*i}
          stage.point(target);step()
          if(i<7&&stage.previous==='push')throw Error('short motion unexpectedly pushed')
          if(i<30)continue
          if(stage.previous!=='push')throw Error('missed sustained drag')
          // Midpoint of both front paws should stay near the drag hotspot,
          // accounting for the intentional spacing around file thumbnails.
          const {pose,x,y}=lastFrame
          const paws=pose.parts.filter(a=>a.kind===3&&!a.rear)
          const coord=j=>paws.reduce((sum,paw)=>{
            const [a,b,c]=paw.knots.slice(-4)
            return sum+(pose.view[j]*a+pose.view[3+j]*b+pose.view[6+j]*c+pose.pivot[j])*size/440
          },0)
          dragOffsets.push(Math.hypot(x+coord(0)-target.x,y-coord(1)-target.y)/size)
        }
        stage.event('up');step()
        if(stage.previous==='push'||stage.gestures.press)throw Error('release kept pushing')
      }
      stage.configure({...stage.settings,bindings:{...stage.settings.bindings,drag:'yarn'}})
      stage.event('left');stage.point({x:800,y:410});settle(11)
      if(stage.previous!=='yarn'||!stage.held)throw Error('custom yarn mapping failed')
      stage.event('up');step()
      if(!stage.ball)throw Error('missing yarn release')
      return {errors,dragOffsets,sheet:sheet.toDataURL()}
    })
    fs.mkdirSync('.test',{recursive:true})
    fs.writeFileSync('.test/interactions.png',Buffer.from(result.sheet.split(',')[1],'base64'))
    console.log('Contact offsets in display points',result.errors)
    console.log('Max drag distance as fraction of pet size',Math.max(...result.dragOffsets))
    assert.ok(Math.max(...result.dragOffsets)<.27)
    assert.ok(result.errors.every(v=>v<.05))
  }finally{await browser.close()}
})()
