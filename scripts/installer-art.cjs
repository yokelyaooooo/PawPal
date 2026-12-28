// Render the same model and meadow at native and Retina scales.
// The installer uses the checked-in PNGs. Only artwork changes require Edge.
const {chromium}=require('playwright')
const path=require('node:path')
const fs=require('node:fs')
;(async()=>{
  const browser=await chromium.launch({channel:'msedge'})
  try{
    const page=await browser.newPage()
    for(const name of ['core','pet','model','rig','character'])await page.addScriptTag({path:path.resolve('src',name+'.js')})
    const face=fs.readFileSync('assets/nunito.woff2').toString('base64')
    await page.evaluate(async data=>{
      const face=new FontFace('Nunito','url(data:font/woff2;base64,'+data+')',{weight:'200 1000'})
      document.fonts.add(await face.load())
    },face)
    for(const [name,scale,mac] of [['meadow',2,false],['dmg',1,true],['dmg@2x',2,true]]){
      const data=await page.evaluate(({scale,mac})=>{
        const w=700,h=492,out=document.createElement('canvas')
        out.width=w*scale;out.height=h*scale
        const c=out.getContext('2d')
        c.scale(scale,scale)
        const {oval:o,group:g,path:p,gradient:gr}=Art.pen(c)
        function rect(x,y,w,h,r,fill,stroke,border=1){
          c.beginPath();c.roundRect(x,y,w,h,r)
          if(fill){c.fillStyle=fill;c.fill()}
          if(stroke){c.strokeStyle=stroke;c.lineWidth=border;c.stroke()}
        }
        function glow(x,y,r,color){
          const sun=c.createRadialGradient(x,y,0,x,y,r)
          sun.addColorStop(0,color);sun.addColorStop(1,color.slice(0,7)+'00')
          o(x,y,r,r,sun)
        }
        const shine=gr(0,5,590,212,'#d9f8ff','#ace4ff','#85cdfb')
        c.fillStyle=shine;c.fillRect(0,0,w,h)
        glow(135,225,304,'#fff9ddf0')
        glow(414,133,138,'#fff6c8bb')
        o(405,125,35,35,gr(0,88,0,160,'#fffffa','#fff3b1'))
        function cloud(x,y,s){
          g(x,y,0,()=>{
            p('M-102 0Q-94 -24 -67 -23Q-60 -49 -24 -41C-3 -99 71 -68 71 -19Q102 -19 110 0Z',gr(0,-55,0,1,'#fffffff5','#ffffff79'))
            o(-83,8,18,2,'#ffffff91');o(0,7,50,2,'#ffffff9a')
          },s,s)
        }
        cloud(15,47,.69);cloud(329,68,.39);cloud(671,123,1.04)
        cloud(334,160,.75);cloud(23,168,.6)
        p('M0 191Q98 158 216 198Q334 113 457 180Q612 142 700 152V492H0Z','#a7dfdc')
        p('M0 174Q116 196 208 225Q327 263 433 186Q605 132 700 168V492H0Z',gr(0,159,0,331,'#daee9f','#66cfb2','#46c3b5'))
        p('M0 183Q113 159 309 222Q571 298 700 213V492H0Z',gr(0,177,0,490,'#c9eb8c','#79d9b7','#6cbdda'))
        p('M0 279Q135 186 414 260Q621 276 700 235V492H0Z',gr(10,230,700,482,'#69c4bb','#a9eaca','#ffe1a6'))
        for(const [x,y,s] of [[335,100,.8],[356,89,.55],[370,94,.42]])g(x,y,-.17,()=>p('M-7 0Q-2 0 0 4Q3 -1 8 0',null,'#5186a3',2.2),s,s)
        let seed=7
        const rand=()=>((seed=seed*16807%2147483647)/2147483647)
        function daisy(x,y,s,color){
          g(x,y,rand()-.5,()=>{
            p('M0 4Q3 14 2 23',null,'#449b72',1.9)
            o(6,14,6,2.5,'#64b864',null,0,-.51)
            for(let i=0;i<6;i++)g(0,0,Math.PI*i/3,()=>o(0,-5,3,5,color))
            o(0,0,4,4,'#ffb337');o(-1,-1,1.5,1.5,'#ffe69a')
          },s,s)
        }
        for(let k=0;k<102;k++){
          const x=rand()*700,y=181+rand()*90+37*Math.sin(x*.008)
          o(x,y,rand()*3+1,rand()*2+.8,'#ffffff8a')
        }
        for(const [x,y,s] of [[24,178,1.3],[45,185,.68],[82,178,.5],[170,194,.87],[276,201,.75],[391,188,.9],[409,196,.64],[616,177,.83],[635,188,.74],[677,171,1.36],[12,411,1.45],[53,480,1.75],[628,478,1.7],[690,389,1.44]])daisy(x,y,s,s>1.33?'#ffb9b4':'#fffdf5')
        for(const [x,y,s] of [[454,62,.61],[612,66,.89],[626,47,.51],[319,123,.58],[356,151,.4],[227,47,.51],[63,59,.41]])g(x,y,0,()=>p('M0 -10Q2 -1 8 0Q1 1 0 10Q-2 1 -8 0Q-2 -1 0 -10','#fff'),s,s)
        const actor=new Rig.Animator(),f={name:'love',t:1.05,phase:.5,renderSize:470,outfit:{coat:'lilac'}}
        for(let i=0;i<65;i++)f.pose=actor.frame({...f,t:i/60},1/60,0,0,0)
        Object.assign(f.pose,{yaw:-.23,neck:.15,tilt:.057})
        // Use the held heart, with space around the installer's window controls.
        Art.draw(c,'lamb',526,140,200,{...f,name:'sit'})
        Art.symbol(c,'heart',444,63,.71,-.19)
        Art.symbol(c,'heart',591,46,.48,.18)
        if(!Model.active())throw Error('Expected WebGL')
        c.fillStyle='#153859';c.font='1000 62px Nunito';c.fillText('PawPal',56,111)
        const px=24,py=216,pw=652,ph=252
        c.save()
        c.shadowColor='#17466936';c.shadowBlur=18*scale;c.shadowOffsetY=8*scale
        rect(px,py,pw,ph,29,'#ffffff22')
        c.restore()
        c.save()
        c.beginPath();c.roundRect(px,py,pw,ph,29);c.clip()
        c.filter='blur('+18*scale+'px)';c.drawImage(out,0,0,w,h);c.filter='none'
        rect(px,py,pw,ph,29,gr(0,210,618,511,'#ffffffdf','#f7ffffc0','#ffffff99'))
        c.restore()
        rect(px+.7,py+.7,pw-1.4,ph-1.4,28,null,gr(0,210,661,489,'#ffffff','#ffffff8c','#fffffff7'),1.5)
        if(mac){
          c.fillStyle='#275373';c.font='bold 19px "Microsoft YaHei"'
          c.fillText('把小伙伴带到你的桌面',60,148)
          for(const x of [185,515]){
            rect(x-88,240,176,155,27,gr(0,237,0,402,'#ffffffe0','#edf9ff73'),'#fffffffb',1.2)
          }
          g(350,314,0,()=>{
            p('M-36 0H35M15 -20L35 0 15 20',null,'#3281ec',8)
            for(let i=0;i<3;i++)o(-52-i*13,0,3.4-i*.6,3.4-i*.6,'#69aaf4')
          })
          c.textAlign='center';c.fillStyle='#163d5c';c.font='bold 17px "Microsoft YaHei"'
          c.fillText('将 PawPal 拖入右侧的「应用程序」文件夹',350,429)
          c.fillStyle='#41607a';c.font='700 13px Nunito'
          c.fillText('Drag PawPal into Applications to install',350,450)
        }
        return out.toDataURL().split(',')[1]
      },{scale,mac})
      fs.writeFileSync('build/'+name+'.png',Buffer.from(data,'base64'))
    }
  }finally{await browser.close()}
})()
