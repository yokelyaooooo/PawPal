// Render the app's actual preview rig deterministically, without sending input to the OS.
const {chromium}=require('playwright')
const {spawn}=require('node:child_process')
const {once}=require('node:events')
const path=require('node:path')
const fs=require('node:fs')
const play=process.argv.includes('--play')
const wardrobe=process.argv.includes('--wardrobe')
;(async()=>{
  const browser=await chromium.launch({channel:'msedge'})
  try{
    const page=await browser.newPage({viewport:{width:640,height:468},deviceScaleFactor:1.5})
    await page.setContent('<style>body{margin:0}canvas{position:absolute;inset:0;width:640px;height:468px}</style><canvas id="scene"></canvas><canvas id="preview"></canvas>')
    for(const f of ['core','pet','play','model','rig','character','coast','landscape','pointer','stage'])await page.addScriptTag({path:path.resolve('src',f+'.js')})
    await page.evaluate(({wardrobe,play})=>{
      let ms=0
      window.requestAnimationFrame=()=>0
      performance.now=()=>ms
      const config=Paw.clean({trail:'none',scene:4,pointerSize:12})
      const scene=document.querySelector('#scene'),canvas=document.querySelector('#preview')
      const stage=new Stage(canvas,{...config},true)
      const output=document.createElement('canvas')
      output.width=scene.width;output.height=scene.height
      const c=output.getContext('2d')
      function change(options){Object.assign(config,options);stage.configure({...config})}
      function dress(pet,hood='none',coat='none'){
        change({pet,outfits:{...config.outfits,[pet]:{hood,coat}}})
      }
      function fashion(n){
        // Unadorned, hood only, shirt only, matching set and new cats in motion.
        if(n===50)dress('coal','bunny')
        if(n===102)dress('coal','none','sailor')
        if(n===154)dress('coal','bunny','sailor')
        if(n===195)stage.action('spin')
        if(n===255)stage.action('left')
        if(n===306){dress('british','frog','bee');change({scene:0})}
        if(n===355)stage.action('run')
        if(n===443)dress('ragdoll','berry','berry')
        if(n===496)stage.action('love')
        if(n===610){dress('siamese','bear','garden');change({scene:5})}
        if(n===670)stage.action('both')
        if(n===722)dress('calico','chick','sailor')
        if(n===778)stage.action('roll')
        if(n===860){dress('silver','bunny','star');change({scene:2})}
        if(n===915)stage.action('sleep')
      }
      let ball,token=0,hits=0
      const area={x:28,y:45,width:584,height:370}
      window.paw={toy:(cmd,id)=>{
        if(cmd==='strike'&&id===token){ball.strike(area,ms);hits++;token=0}
      }}
      function playground(n){
        if(n===0)dress('marmalade')
        if(n===39)stage.action('roll')
        if(n===180)dress('ragdoll','bunny','sailor')
        if(n===222)stage.action('tumble')
        if(n===305){change({scene:0});dress('calico','frog','garden')}
        if(n>=340&&n<505){
          const u=Rig.smooth(n,365,494)
          stage.point({x:163+350*u,y:309-22*Math.sin(Math.PI*u)})
          if(n===346)stage.event('left')
          if(n===502)stage.event('up')
        }
        if(n===505){stage.pointer=null;stage.reset();change({scene:4});dress('british','none','bee')}
        if(n===557)ball=new Play.Toy('yarn',{x:90,y:278},ms)
        if(n===846){change({scene:1});dress('coal');ball=new Play.Toy('bell',{x:90,y:278},ms)}
        if(n===1080){change({scene:5});dress('border','bear');ball=new Play.Toy('fish',{x:90,y:278},ms)}
        if(ball){
          const start={yarn:557,bell:846,fish:1080}[ball.kind]
          const k=n-start
          if(k<42)ball.follow({x:90+k*7.5,y:278-91*Math.sin(k*.082)},ms)
          if(k===42)ball.release(ms)
          if(!ball.held){
            ball.step(area,ms)
            if(ball.rest!==null&&ms-ball.rest>100&&ball.taps<2&&!token)token=hits+1
          }
          stage.point({x:ball.x,y:ball.y,play:true,token})
        }
      }
      window.frame=n=>{
        ms=(n+1)*1000/60
        if(play)playground(n)
        else if(wardrobe)fashion(n)
        else {
          const blend=(a,b)=>Rig.smooth(n,a,b)
          // Actual Stage events, including hold, drag, release, single and double paws.
          if(n>=48&&n<510){
            let x=212+305*blend(82,125)-387*blend(134,178)+310*blend(183,218)-221*blend(280,315)
            let y=344-109*blend(82,111)+98*blend(122,149)-57*blend(163,190)+64*blend(194,216)
            if(n===81)change({pointer:'butterfly',pointerSize:19})
            if(n===222)change({pointer:'fish',color:'sky',pointerSize:23})
            if(n===280)change({pointer:'paw',color:'berry',pointerSize:19})
            if(n===363)change({pointer:'dot',color:'honey',pointerSize:11})
            if(n>=392){
              x+=239*blend(392,432)-270*blend(432,490)
              y-=117*blend(392,428)-92*blend(428,486)
            }
            stage.point({x,y})
          }else stage.pointer=null
          if(n===49||n===381)stage.event('left')
          if(n===52)stage.event('up')
          if(n===251)stage.event('right')
          if(n===332)stage.event('middle')
          if(n===492)stage.event('up')
          if(n===511)stage.action('yarn')
          if(n===692){change({scene:4});stage.action('pat')}
          if(n===807)stage.action('sleep')
          if(n===953)stage.action('wake')
          if(n===1024)change({pet:'marmalade',scene:1})
          if(n===1073)stage.action('fish')
          if(n===1201)change({pet:'border'})
          if(n===1240)stage.action('love')
          if(n===1348)change({pet:'panda',scene:5})
          if(n===1394)stage.action('roll')
          if(n===1474)change({pet:'capy',scene:2})
          if(n===1520)stage.action('sleep')
        }
        stage.loop(ms)
        if(!Model.active())throw Error('WebGL unavailable in demo renderer')
        c.drawImage(scene,0,0);c.drawImage(canvas,0,0)
        if(ball)Play.draw(c,ball.x*1.5,ball.y*1.5,1.85,ball.state(ms))
        if(play&&n===1309&&hits<6)throw Error('Incomplete swats '+hits)
        return output.toDataURL('image/jpeg',.95).split(',')[1]
      }
    },{wardrobe,play})
    fs.mkdirSync('docs',{recursive:true})
    const encoder=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate','60','-vcodec','mjpeg','-i','-','-an','-c:v','libx264','-pix_fmt','yuv420p','-crf','17','-movflags','+faststart',play?'docs/Play.mp4':wardrobe?'docs/Wardrobe.mp4':'docs/PawPal.mp4'],{stdio:['pipe','inherit','inherit'],windowsHide:true})
    const result=once(encoder,'close')
    try {
      for(let i=0;i<(play?1310:wardrobe?1080:1650);i++){
        const jpg=Buffer.from(await page.evaluate(i=>window.frame(i),i),'base64')
        if(!encoder.stdin.write(jpg))await once(encoder.stdin,'drain')
      }
    }finally{encoder.stdin.end()}
    if((await result)[0])throw Error('ffmpeg failed')
  }finally{await browser.close()}
})()

