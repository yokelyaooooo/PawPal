// Recreate the historical 1.4.0 / 1.4.1 gait comparison from the release archives.
const {chromium}=require('playwright')
const {spawn,execFileSync}=require('node:child_process')
const {once}=require('node:events')
const path=require('node:path')
const fs=require('node:fs')
;(async()=>{
  const files=['core','pet','model','rig','character']
  const readRelease=version=>execFileSync('python',['-c',
    "import sys,zipfile;z=zipfile.ZipFile(sys.argv[1]);sys.stdout.buffer.write(b'\\n;\\n'.join(z.read('PawPal/src/'+s+'.js') for s in sys.argv[2:]))",path.resolve('release/PawPal-Source-'+version+'.zip'),...files],
    {windowsHide:true,encoding:'utf8'})
  const old=readRelease('1.4.0'),current=readRelease('1.4.1')
  const browser=await chromium.launch({channel:'msedge'})
  try{
    const page=await browser.newPage()
    for(const [key,body] of [['oldRig',old],['newRig',current]]){
      await page.addScriptTag({content:'window.'+key+'=(()=>{\n'+body+'\n;return {Art,Rig,Model,Paw}})()'})
    }
    await page.evaluate(()=>{
      const canvas=document.createElement('canvas')
      canvas.width=1024;canvas.height=576
      const g=canvas.getContext('2d')
      const order=['coal','panda','capy','border','marmalade','british','siamese','silver','calico','ragdoll']
      const card=(x,y,w,h,r,color)=>{
        g.fillStyle=color;g.beginPath();g.roundRect(x,y,w,h,r);g.fill()
      }
      function text(value,x,y,pt,fill,align='center'){
        g.fillStyle=fill;g.font='bold '+pt+'px "Microsoft YaHei UI", sans-serif'
        g.textAlign=align;g.textBaseline='middle';g.fillText(value,x,y)
      }
      let actors,phase
      window.drawFrame=n=>{
        const j=Math.floor(n/180),k=n%180,id=order[j]
        const [name,type]=newRig.Paw.species[id]
        const blend=newRig.Rig.smooth(k,46,74)
        const yaw=1.51+(j%2?.92:-.58)*newRig.Rig.smooth(k,110,166)
        if(!k){
          phase=0
          actors=[oldRig,newRig].map(({Rig})=>new Rig.Animator())
          for(const a of actors)for(let i=0;i<60;i++)a.frame({t:i/60,name:'walk',phase:i/60},1/60,0,0,0)
        }
        phase+=Math.PI*2*(1.76+1.51*blend)/120
        const outfit=({border:{coat:'sailor'},british:{coat:'star'},silver:{hood:'bunny'},ragdoll:{hood:'frog',coat:'bee'}})[id]||{}
        card(0,0,1024,576,0,'#faf8f2')
        text('PawPal',34,42,29,'#312b2a','left')
        text(type+'  ·  '+name,512,42,25,'#312b2a')
        text((k<60?'散步':'奔跑')+'   0.5×',988,42,20,'#827666','right')
        for(const [i,{Art,Rig,Model}] of [oldRig,newRig].entries()){
          const x=264+496*i
          card(x-237,81,474,433,26,i?'#fff0c6':'#edeae5')
          card(x-62,102,124,40,20,i?'#ffcb54':'#ffffff')
          text(i?'1.4.1  新版':'1.4.0  旧版',x,123,18,'#493624')
          const f={t:k/120,name:k<60?'walk':'run',phase:k/180,outfit,renderSize:360}
          const m=actors[i].frame(f,1/120,0,0,0)
          f.pose={...m,yaw,neck:-.12,tilt:0,stand:1,gait:1,fast:blend,stride:phase}
          Art.draw(g,id,x,325,310,f)
          if(!Model.active())throw Error('WebGL unavailable')
        }
        for(let i=0;i<10;i++)card(32+96.5*i,542,89,7,4,i<=j?'#f9b82e':'#e7e1d6')
        return canvas.toDataURL('image/jpeg',.96).split(',')[1]
      }
    })
    fs.mkdirSync('docs',{recursive:true})
    const encoder=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate','60','-vcodec','mjpeg','-i','-','-an','-c:v','libx264','-pix_fmt','yuv420p','-crf','16','-movflags','+faststart','docs/Gait.mp4'],{stdio:['pipe','inherit','inherit'],windowsHide:true})
    const done=once(encoder,'close')
    try{
      for(let i=0;i<1800;i++){
        const data=Buffer.from(await page.evaluate(n=>window.drawFrame(n),i),'base64')
        if(!encoder.stdin.write(data))await once(encoder.stdin,'drain')
      }
    }finally{encoder.stdin.end()}
    if((await done)[0])throw Error('ffmpeg failed')
    execFileSync('ffmpeg',['-v','error','-y','-ss','1.58','-i','docs/Gait.mp4','-frames:v','1','docs/gait-preview.png'],{windowsHide:true})
  }finally{await browser.close()}
})()
