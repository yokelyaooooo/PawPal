'use strict'
// All coordinates are relative to the shoulders. Head, ears, legs, tail and props
// have separate pivots, so the same rig works at cursor and playground sizes.
const Art = (() => {
  const {PI,cos,sin,abs,pow}=Math, tau=2*PI
  const coats={
    british:['#afbdcf','#8b9dbb','#667796','#34455e','#c9d5ea','#f5a334','#ffa79f'],
    ragdoll:['#fffaf1','#f7ecdb','#e1cbbb','#614743','#f8e5d1','#57c8ff','#ffa79f'],
    siamese:['#ffe8c4','#eac498','#b59275','#493535','#fff4d1','#67ccf4','#ffa79f'],
    calico:['#fffef3','#fff2dd','#e7d3bd','#493535','#fff4d1','#64d5a0','#ffa79f'],
    silver:['#e0e5ea','#b7c1cc','#909bad','#444f64','#eef8ff','#91bc62','#ffa79f'],
    coal:['#3c3941','#25252c','#15151b','#111116','#514d57','#ffbd32','#ad7066'],
    marmalade:['#ffcf70','#ffad49','#eb7828','#ae5128','#ffe2a7','#72ac78','#f9846a'],
    border:['#525158','#32323a','#1c1b23','#171820','#78747e','#a36839','#b77571'],
    panda:['#fffcf5','#fff9eb','#e4dace','#393435','#fff','#95683d','#403d42'],
    lamb:['#fff1d9','#ffddba','#f2bd9b','#714735','#fffaf0','#724733','#ffaca7'],
    latte:['#fffcf4','#fff1e1','#e9d2bd','#886955','#fff9ef','#4f3b37','#ffc4b5'],
    tuxedo:['#343041','#211d2c','#13101e','#0b0812','#514a62','#9b92ad','#f4bbb7'],
    peach:['#ffebdb','#ffe0c6','#f6c1b3','#864f48','#ffcfd7','#753e36','#ffa6a9'],
    capy:['#d6965c','#b97744','#93502b','#693c29','#efb479','#412416','#713b27']
  }
  function pen(c) {
    c.lineJoin=c.lineCap='round'
    function paint(fill,line,w=2){
      if(fill){c.fillStyle=fill;c.fill()}
      if(line){c.strokeStyle=line;c.lineWidth=w;c.stroke()}
    }
    function path(d,...p){
      const s=new Path2D(d)
      if(p[0]) {c.fillStyle=p[0];c.fill(s)}
      if(p[1]) {c.strokeStyle=p[1];c.lineWidth=p[2]||2;c.stroke(s)}
    }
    function oval(x,y,rx,ry,color,edge,w,angle=0){
      c.beginPath(); c.ellipse(x,y,rx,ry,angle,0,tau);paint(color,edge,w)
    }
    function gradient(x,y,x2,y2,...colors) {
      const g=c.createLinearGradient(x,y,x2,y2)
      colors.forEach((a,i)=>g.addColorStop(i/(colors.length-1),a))
      return g
    }
    function group(x,y,angle,fn,sx=1,sy=1) {
      c.save();c.translate(x,y);c.rotate(angle);c.scale(sx,sy);fn();c.restore()
    }
    return {oval,path,gradient,group}
  }
  function symbol(c,type,x,y,s,rotation=0) {
    const {oval:o,path:p,group:g,gradient:gr}=pen(c)
    g(x,y,rotation,()=>{
      switch(type){
      case 'star':
        p('M0 -16 Q2 -3 13 0 Q2 2 0 16 Q-3 2 -13 0 Q-2 -3 0 -16','#ffcf38','#dc871c',1.2)
        break
      case 'heart':
        p('M0 13 C-28 -2 -10 -20 0 -9 C11 -20 26 -2 0 13',gr(0,-11,0,12,'#ffa5a8','#ff6069'),'#ec5154',1.7)
        o(-7,-6,3,1.7,'#ffece1',null,0,-.6);break
      case 'flower':
        for(let i=0;i<5;i++)g(0,0,tau*i/5,()=>o(0,-8,5,8,'#ff9eac'))
        o(0,0,5,5,'#ffde58');break
      case 'paw':
        p('M-11 7 C-11 2 -5 -3 0 -3 S12 3 11 8 C10 14 4 11 0 11 S-11 14 -11 7','#cb8149')
        for(let d of [-1,1]) {o(d*5,-10,3.3,4.7,'#cb8149');o(d*12,-4,3,4.2,'#cb8149',null,0,d*.4)}
        break
      case 'fish':
        p('M-28 0 Q-9 -20 14 -4 L26 -12 L24 0 L26 12 L14 5 Q-9 20 -28 0',gr(0,-12,0,12,'#7fcfe5','#daeff7'),'#334852',2.5)
        o(-18,-1,2.5,2.5,'#334852')
        p('M-9 -8 Q-5 1 -10 10 M2 -1 l4 3 M3 4 l3 2',null,'#4b8796',1.8);break
      case 'yarn':
        o(0,0,23.4,23.4,'#fff9ed')
        o(0,0,22,22,gr(0,-21,9,21,'#ffdf54','#eda51b'),'#ca8211',1.4)
        p('M-20 7 Q-14 -6 11 -18 M-17 13 Q-8 -3 16 -14 M-12 17 Q-4 3 20 -8 M-16 4 Q-20 -4 -13 -16 M-11 0 Q-12 -10 -4 -20 M-5 -6 Q-6 -13 2 -21 M-4 9 Q6 3 20 7 M-9 14 Q4 10 17 14 M-10 18 Q2 17 9 20',null,'#c78a19',2)
        p('M-14 13 Q-6 0 16 -12 M-1 8 Q6 6 18 9 M-13 -2 Q-13 -9 -9 -15',null,'#ffec8e',2)
        break
      case 'folder':
        p('M-32 18V-22Q-32 -27 -26 -27H-9L-3 -21H26Q32 -21 32 -16V18Z','#ffac27','#b76c14',2.5)
        p('M-28 16V-15H28V16Z','#fffdf5','#e1a548',2)
        p('M-32 19L-35 -6Q-35 -11 -29 -11H29Q35 -11 35 -6L32 19Q32 24 27 24H-27Q-32 24 -32 19Z',gr(0,-9,0,23,'#ffe794','#ffbd38'),'#bd7417',2.4)
        symbol(c,'paw',0,7,.67,-.13)
        break
      case 'hand':
        p('M-16 -8 L-16 -16 Q-16 -24 -9 -21 Q-7 -20 -7 -18 L-7 -24 Q-6 -30 0 -27 L2 -24 Q8 -29 11 -22 L12 -17 Q20 -19 20 -10 L21 2 Q21 15 12 20 L-8 20 Q-16 15 -25 0 Q-29 -10 -21 -9 L-16 -4Z','#ffe0b5','#754831',2.5)
        p('M-7 -18 v11 M2 -24 v16 M12 -17 v10',null,'#c28862',2);break
      }
    },s,s)
  }

  function waiting(c,x,y,t,amount){
    if(!(amount>.025))return
    const {oval:o,group:g}=pen(c)
    const k=Rig.smooth(amount,.025,.87)
    g(x,y+3*Math.sin(t*3),0,()=>{
      o(0,0,24,24,'#fffdf5','#fff',2)
      o(0,0,23,23,'#fff8e4','#e49835',2.1)
      for(let i=0;i<9;i++){
        const a=t*4.3-i*Math.PI*2/9,r=4.5-i*.31
        o(15*Math.cos(a),15*Math.sin(a),r,r,i===0?'#ff895d':i<3?'#f9ac2c':i<6?'#71cec2':'#ffe0a5')
      }
      symbol(c,'paw',0,0,.53,.14*Math.sin(t*4))
      o(-18,20,5,5,'#fffdf5','#fff',2.3)
    },k,k)
  }
  function draw(c,id,x,y,size,f={},portrait=false) {
    if(typeof Character!=='undefined'&&Character.draw(c,id,x,y,size,f,portrait))return
    fallback(c,id,x,y,size,f,portrait)
  }
  function fallback(c,id,x,y,size,f={},portrait=false) {
    const {oval:o,path:p,group:g,gradient:gr}=pen(c)
    const {name:a='sit',t=0,phase:u=0,flip=false}=f
    const [light,base,dark,ink,shine,iris,pink]=coats[id]
    const lamb=Paw.sheep.includes(id),dog=id==='border', panda=id==='panda', capy=id==='capy', orange=id==='marmalade'
    const latte=id==='latte',peach=id==='peach',tux=id==='tuxedo'
    const cream='#fff4df',limb=panda?'#312e34':base, toe=latte||tux?'#fff8ee':lamb?'#ffe4cc':dog||orange?cream:limb
    const rolling=a==='roll'||a==='tumble', snooze=a==='sleep'
    const moving=!snooze&&!rolling&&!f.pose?.tap&&(a==='walk'||a==='run'||a==='push'||f.chasing||f.pose?.gait>.18)
    const step=f.pose?.stride??t*(a==='run'?21:13), reach=sin(PI*u), pulse=sin(t*2.7)
    const fast=f.pose?.fast??(a==='run'?1:0)
    const compact=lamb?.69:tux?.58:capy?1:panda?.86:id==='british'?.30:dog?-.17:0
    const jump=a==='jump'||a==='love'
    const toy=a==='yarn'&&f.drag, cuddle=a==='pat'||a==='love', munch=a==='fish'
    const turn=a==='spin', roll=rolling?(f.pose?.roll??tau*u)+(f.pose?.tumble||0):0
    const {hood='none',coat='none'}=f.outfit||{}
    const dressed=hood!=='none'
    const scale=size/(portrait?(dressed?207:173):226)
    const stretch=a==='wake'?reach:0
    const bounce=jump?-reach*32:moving?-abs(sin(step))*8:rolling?-reach*18:0
    const lookX=f.lookX??.18,lookY=f.lookY??-.07
    const rollFace=a==='dizzy'?sin(t*12)*.26:0
    const fur=gr(0,-65,0,56,light,base,dark)
    function head(){
      // Ears tilt independently from the cheeks.
      if(dressed){
        const color={bunny:'#ffabc3',frog:'#9bdd60',berry:'#ff495f',bear:'#b87848',chick:'#ffd747'}[hood]
        const border='#5b3935'
        for(const side of [-1,1]){
          if(hood==='bunny'){
            const angle=side*(.32+.12*sin(4*t))
            o(side*42,-88,18,45,color,border,2.4,angle)
            o(side*42,-88,10,34,'#ffe7de',null,0,angle)
          }
          if(hood==='bear'){
            o(58*side,-60,32,30,color,border,2.7)
            o(58*side,-60,22,21,'#ffd7a9')
          }
          if(hood==='chick')o(12*side,-76,12,21,'#ed484f',border,2.4,side*.6)
        }
        o(0,-4,93,82,color,border,2.6)
        if(hood==='berry')for(let i=-4;i<=4;i++){
          o(i*18,-65+i*i*1.85,2.8,5,cream)
          if(Math.abs(i)<=1)o(i*14,-80,20,7,'#60bf3e',null,0,i*.35)
        }
        for(const side of [-1,1]){
          if(hood==='frog'){
            o(39*side,-71,23,23,'#fffef8',color,7)
            o(39*side,-71,12,13,'#31242a')
            o(39*side-4,-76,3,3,'white')
          }
          if(hood==='chick'||hood==='bear')o(23*side,-63,4,5,border)
        }
        if(hood==='chick')o(0,-61,13,6,'#ed851a')
        if(hood==='bear'){o(0,-62,14,9,'#ffd7a9');o(0,-65,6,4,border)}
        o(0,8,81,61,'#fff8df')
      }else for(let d of [-1,1]) g(d*50,-37,sin(t*2+d)*.023,()=>{
        if(lamb){
          g(20,57,-.59+.15*sin(t*3)+.16*sin(step)*Number(moving),()=>{
            o(0,0,21,latte?44:51,shine,'#bc9677',2.2)
            o(0,11,13,32,'#fcc3b5')
          })
        }else if(tux){
          p('M-29 -1 Q-4 -28 19 -27 Q31 -27 24 20Z',base,ink,2.5)
          p('M-16 -4 Q-1 -19 16 -21 Q22 -19 17 6Z',pink)
        }else if(panda||capy){
          o(3,1,panda?24:13,panda?24:17,panda?'#2f2d33':dark,ink,2)
          o(3,1,panda?14:8,panda?15:10,panda?'#514c50':'#743f2b')
        }else if(dog){
          p('M-29 3 Q-11 -34 9 -16 Q35 2 39 27 C38 42 23 47 7 32 L-17 12Z',base,ink,3)
          p('M7 -6 Q24 7 29 27 Q18 18 0 13',dark)
        }else{
          p('M-41 2 Q-27 -18 2 -37 C15 -46 18 -41 21 -29 Q28 -3 23 28Z',gr(1,-39,8,9,light,base),ink,2.7)
          p('M-16 -4 Q-7 -17 7 -25 Q12 -23 14 6Z',pink)
          p('M-16 -4 Q-5 -18 7 -25 L-2 -9',null,orange?'#d97445':'#684b52',2)
        }
      },d,1)
      let face=capy?'M-65 6 C-67 -65 56 -68 63 -3 Q91 66 5 67 Q-86 68 -65 6Z':
      'M-74 -14 C-61 -64 54 -66 73 -15 C90 33 69 62 0 62 C-67 62 -90 34 -74 -14Z'
      p(face,fur)
      p(capy?face:'M-74 -14 C-90 34 -67 62 0 62 C69 62 90 33 73 -15 M-26 -48 Q0 -54 25 -48',null,ink,2.6)
      if(lamb&&!dressed){
        o(0,-37,71,45,shine,'#e7c9a8',2)
        for(const d of [-1,1]){
          o(66*d,8,15,29,shine,'#d7bda0',2)
          o(48*d,-29,26,24,shine,'#e8d4bd',2)
          o(21*d,-47,27,24,shine,'#e8d4bd',2)
          if(latte){
            o(64*d,-39,22,22,'#dfa365','#ae7544',2)
            o(66*d,-38,13,13,'#945d36')
            o(69*d,-35,8,8,'#e4ab6e')
          }
        }
        o(0,-56,28,24,shine)
        o(-2,-32+2*pulse,22,18,shine,'#f2e1ce',2)
        if(peach){
          for(let i=0;i<5;i++)o(50+13*sin(tau*i/5),-39+13*cos(tau*i/5),9,9,'#fff9eb')
          o(50,-39,9,9,'#ffbc3b')
        }
      }
      if(coat==='lilac'&&!dressed)g(-56,-37,-.8,()=>{
        for(let d of [-1,1]){o(d*10,10,6,16,'#b48fad',ink,1,-d*.4);o(d*14,0,16,12,'#c4a0bd',ink,1)}
        o(0,0,7,7,'#d5afcc',ink,1)
      })
      if(lamb&&!latte)o(0,35,21,15,cream)
      if(tux)p('M0 -19 C-14 -19 -9 14 -30 23 C-51 33 -34 54 -13 49 Q0 45 13 49 C34 54 51 33 30 23 C9 14 14 -19 0 -19','#fff9ef')
      if(dog) p('M-11 -49 Q1 -51 11 -49 Q7 -12 24 8 Q45 32 34 54 Q4 68 -34 54 Q-42 22 -26 12 Q-8 -6 -11 -49',cream)
      if(orange){
        for(let d of [-1,0,1])g(d*18,-46+abs(d)*2,d*.18,()=>p('M-5 0 Q0 36 5 0','#cf6426'))
        for(let d of [-1,1])g(76*d,13,0,()=>p('M1 -9 Q-31 -5 1 -1 M-2 6 Q-27 8 -3 15','#d86d27'),d,1)
        o(0,39,35,21,cream)
      }
      if(id==='calico'||id==='ragdoll'||id==='siamese'||id==='silver'){
        c.save();c.clip(new Path2D(face))
        if(id==='siamese')o(0,16,60,47,'#674842')
        if(id==='ragdoll'||id==='calico')for(const side of [-1,1])g(0,0,0,()=>{
          p('M0 -65 Q-7 -20 60 43 L91 63 90 -80Z',id==='ragdoll'?'#927f77':side>0?'#393536':'#ffa045')
        },side,1)
        if(id==='silver'){
          for(let d of [-1,0,1])g(d*20,-43,0,()=>p('M-6 -6Q0 51 6 -6','#455268'))
          for(let d of [-1,1])g(77*d,16,0,()=>p('M0 -9L-21 -7 0 0M0 8L-21 7 0 16','#455268'),d,1)
        }
        c.restore()
      }
      if(capy) o(0,39,43,26,'#794731')
      if(!panda&&!dog&&!capy&&!lamb&&!tux) {
        p('M-59 -22 Q-53 -29 -42 -32',null,shine,4)
        o(-36,-34,2,2,shine)
      }
      const blink=((t+1.17)%4.15)<.125 && !portrait
      const closed=blink||snooze||(cuddle&&!(lamb&&a==='love'))||munch||stretch>.5
      for (let d of [-1,1]) {
        const cx=d*(capy?40:latte?26:30)+lookX*5, cy=(capy?3:11)+lookY*5
        if(panda)o(cx,cy,21,25,'#363239',null,0,d*-.49)
        if(closed || capy) {
          g(cx,cy,0,()=>p(capy&&!closed?'M-8 0 L8 0':snooze||blink?'M-11 0 Q0 7 11 0':'M-11 2 Q0 -12 11 2',
            null,panda||dog||tux?'#fff1d5':id==='coal'?'#efbf61':ink,4))
        }else if((latte||tux)&&a!=='dizzy'){
          const r=tux?12:11
          o(cx,cy,r,r,gr(cx,cy-r,cx,cy+r,'#38435a','#100d19','#201b2b'),tux?'#837d95':'#473538',1.5)
          o(cx-3,cy-4,3.2,1.65,'#fff9eb',null,0,-.4)
          o(cx+4,cy+3,1.1,1.1,'#ffe5c7')
        }else if(a==='dizzy'){
          g(cx,cy,t*4,()=>p('M-12 0 A12 12 0 1 0 0 -12 Q-9 -12 -8 -2 Q-7 5 0 5 T2 -2',null,iris,3))
        }else{
          const r=lamb?10:panda?12:dog?14:18
          o(cx,cy,r+1,r+2,'#121018')
          o(cx,cy,r,r+1,gr(cx,cy-r,cx,cy+r,iris,orange?'#e6eea8':dog||panda?'#ffc777':'#ffe37b'))
          const px=cx+lookX*4,py=cy+lookY*3
          o(px,py,r*.72,r*.84,'#121218')
          o(px-r*.27,py-r*.46,Math.max(3,r*.22),Math.max(3,r*.22),'#fffdf2')
          o(px+r*.25,py+r*.31,r*.092,r*.092,'#fff')
        }
        if(tux||latte)o(d*34,29,8,5,'#ff989868')
        else if(!capy)o(d*51,31,8,4,orange?'#fc9360':panda?'#ffb59e':'#d58883',null,0,d*-.12)
        if(!capy && !dog && !panda&&!lamb&&!tux)g(d*59,29,0,()=>{
          p('M0 -5 L26 -9 M1 2 L25 6',null,orange?'#854425':'#2c2731',2.5)
        },d,1)
      }
      g(lookX*6,lookY*3+29,0,()=>{
        let line=id==='coal'?'#e1bbb1':capy?'#392522':'#462d2c'
        if((a==='meow'||munch||a==='love')&&!(lamb&&a==='love')){
          const r=3+7*abs(sin(t*(munch?12:5)))
          o(0,10,8,r,'#6d3239',ink,1.8)
          o(0,10+r*.45,6,r*.46,'#fb8f93')
        }else if(latte||tux)p('M0 0 V5 M-3.4 8 L0 5 L3.4 8',null,'#6d393b',1.45)
        else p(peach?'M-9 5 Q0 16 9 5':'M-10 6 Q-4 11 0 4 Q4 11 10 6',null,line,2.2)
        if(latte||tux)p('M-7 -2 Q-8 -7 0 -7 Q8 -7 7 -2 Q0 7 -7 -2Z',gr(0,-7,0,2,'#ff93a2','#b33c50'))
        else if(capy)p('M-10 0 l-4 -4 M10 0 l4 -4 M0 -3 v8',null,line,3.5)
        else p('M-5 -2 Q-7 -6 0 -6 Q7 -6 5 -2 Q0 5 -5 -2Z',lamb?'#995549':dog||panda?'#211b1c':orange?'#744036':'#ffaf9f')
      },dog?1.45:1,dog?1.45:1)
      if(capy&&!dressed)g(0,-44+pulse,0,()=>{
        o(0,0,22,17,'#ff9627','#b86221',2)
        o(-7,-6,6,3,'#ffe09b',null,0,-.4)
        p('M-2 -15 Q4 -29 20 -21 Q17 -9 -2 -15','#6b9c45','#3b6d3a')
      })
    }
    g(x,y,0,()=>{
      if(portrait){g(0,hood==='bunny'?23:4,-.05,head,dressed?.9:1,dressed?.9:1);return}
      const right=flip?-1:1
      if(!f.sticker){
        o(5,103,88+bounce*.6,11,'#62412d22')
        o(0,101,65,7,'#57372521')
      }
      g(0,bounce+(snooze?15:0),roll,()=>{
        // Articulate the tail as a chain from hip to tip.
        if(lamb)o(moving?-67:55,36+pulse*3,17,16,'#fffaf0',ink,2)
        else if(!panda&&!capy) {
          c.save()
          if(moving||f.swat)c.scale(-1,1)
          let tipX=94+sin(t*3)*10,tipY=(snooze?61:9)+sin(t*3.6)*11
          const tail='M38 76 C97 94 121 73 '+tipX+' '+tipY
          p(tail,null,ink,dog?34:23);o(tipX,tipY,dog?17:11.5,dog?17:11.5,ink)
          p(tail,null,gr(50,80,105,15,dark,base,light),dog?29:18)
          o(tipX,tipY,dog?14.5:9,dog?14.5:9,dog?cream:orange?'#e9762b':light)
          if(orange)p('M89 57 l17 3 M90 43 l17 0',null,'#da6425',6)
          c.restore()
        }
        // Paint the far leg first and the near leg over the flank. The
        // fallback uses the same contact and recovery timing as the mesh.
        function backLeg(near){
          const phase=Rig.footfall(step,false,near?-1:1,fast,compact)
          const rootX=near?-43:-32,rootY=near?44:39
          const extension=Rig.smooth(-phase.reach,5,34)
          const x=-52+phase.reach*.85+(near?-6:6)
          const y=(near?88:83)-phase.lift-bounce*(1-phase.swing)
          const kneeX=(rootX+x)*.5+17-12*extension,kneeY=rootY+(y-rootY)*.44
          const hx=rootX*.27+x*.73-11+11*extension,hy=y-14
          const upper='M'+rootX+' '+rootY+' Q'+(kneeX+8)+' '+kneeY+' '+hx+' '+hy
          const lower='M'+hx+' '+hy+' Q'+(hx-3)+' '+(hy+11)+' '+x+' '+y
          const color=near?limb:panda?'#191925':dark
          for(const [stroke,w] of [[ink,27],[color,22]]){
            p(upper,null,stroke,w+5)
            p(lower,null,stroke,w-2)
          }
          o(x+2,y,13.5,11.8,near?toe:color,ink,2,-phase.pitch)
        }
        if(moving)backLeg(false)
        const hip=snooze?55:moving?32:45
        g(moving?-15:8,hip,moving?-.24:0,()=>{
          o(0,0,52,57,lamb?gr(0,-38,0,50,shine,peach?'#ffbccb':'#f1e3d6'):gr(0,-38,0,50,base,dark),ink,2.6)
          if(dog||orange)o(-6,12,33,42,cream)
          if(tux)o(-6,-9,30,31,'#fff8ee')
          if(coat!=='none'){
            const color={sailor:'#568ce8',bee:'#ffcb37',berry:'#ff5470',garden:'#63cda2',star:'#a080fa',lilac:'#b398b0'}[coat]
            c.save()
            o(0,-9,53,46,color,ink,2);c.clip()
            if(coat==='sailor'||coat==='bee')for(let i=0;i<5;i++)p('M-60 '+(i*21-60)+'q60 21 120 0',null,coat==='bee'?'#614031':cream,9)
            if(coat==='garden')for(let i=-2;i<=2;i++)p('M'+(i*21)+' -56v110 M-60 '+(i*21)+'h120',null,'#fff9df72',7)
            if(coat==='star'||coat==='berry')for(let j=-1;j<=1;j++)for(let i=-2;i<=2;i++){
              if(coat==='berry')o(i*23,j*23,3,5,cream)
              else symbol(c,'star',i*23,j*23,.47,.27)
            }
            c.restore()
            if(coat==='bee')o(35,-33,23,11,'#d4f4ff',ink,2,-.64)
          }
          if(coat==='lilac'){
            p('M-44 -11L-65 28Q0 51 65 28L44 -11Q0 1 -44 -11Z','#b796ba',ink,2)
            for(const d of [-1,1])p('M'+(d*19)+' -3l'+(d*12)+' 35',null,'#e5cade',4)
          }
          if(!moving)for(const d of [-1,1]){
            o(d*36,41,19,latte||tux?17:13,tux?base:toe,ink,2.4)
            if(latte||tux){
              o(d*36,44,9,7,'#ffb3bf')
              for(const i of [-1,0,1])o(d*36+i*6,34+abs(i)*2,2.8,3.3,'#ffb3bf')
            }
          }
        },snooze?1.27:1,snooze?.5:moving?.78:1)
        if(moving)backLeg(true)
        // front paws swing in opposition to hind legs
        function paw(d,lift){
          const swing=moving?Rig.footfall(step,true,d,fast,compact).reach/42:0
          if(a==='typing'){
            const beat=f.pose?.beat??sin(t*16)
            const end=54+14*d*beat
            const arm='M'+(d*26)+' 30 Q'+(d*34)+' 44 '+(d*27)+' '+end
            p(arm,null,ink,28);p(arm,null,limb,24)
            o(d*27,end,14,12,toe,ink,2)
            return
          }
          if(a==='push'){
            const arm='M'+(d*14+20)+' 28 Q49 65 86 '+(57+d*9-bounce)
            p(arm,null,ink,29);p(arm,null,limb,24)
            o(88,57+d*9-bounce,14,13,toe,ink,2)
            return
          }
          if(f.target&&f.pose?.tap&&(d===-right?f.pose.left:f.pose.right)){
            const tap=f.pose.tap
            const aim=(f.target.x+(f.pose.both?d*right*10:0))*226/220*right
            const end=f.target.y*226/220-bounce-tap.raise*79
            const tx=d*24+(aim-d*24)*tap.reach
            const ty=86+(end-86)*tap.reach
            const arm='M'+(d*23)+' 36 Q'+(d*33)+' 56 '+tx+' '+ty
            p(arm,null,ink,28);p(arm,null,limb,24)
            o(tx,ty,14,13,toe,ink,2.2)
            if(tap.raise>.5)o(tx,ty,6,5,'#f89b98')
            return
          }
          g(d*(moving?15:24)+(moving?22:-4), snooze?67:moving?54:49,-d*(.08+lift*2.22+stretch*.9)-swing*.78,()=>{
            const end=(snooze?9:moving?33:38)+swing*5
            const arm='M0 0 Q-3 17 0 '+end
            p(arm,null,ink,28);p(arm,null,limb,24)
            o(0,end,15,13,toe,ink,2.2)
            o(0,end-5,12,9,toe)
            if(lift>.55){
              o(0,end-2,5,4,'#f89b98')
              for(let i=-1;i<2;i++)o(7*i,end+5-abs(i),2.2,2.3,'#f89b98')
            }else for(let j of [-1,1])p('M'+(j*5)+' '+(end+10)+' v-4',null,ink,1.7)
          })
        }
        if(a==='typing'){
          p('M-63 66 Q-62 61 -56 61 H56 Q62 61 63 66 L68 94 Q69 105 61 105 H-61 Q-69 105 -68 94Z','#ffa59b','#ae5045',2.5)
          for(let row=0;row<3;row++)for(let i=-3;i<=3;i++){
            c.fillStyle=Math.abs(i)===3?'#7edacf':row===2&&Math.abs(i)<2?'#ffcc57':'#fffbed'
            c.beginPath();c.roundRect(i*17-7,65+row*11,14,8,2);c.fill()
          }
        }
        const lifts=[-1,1].map(d=>a==='wave'&&d===-1?(f.pose?.wave??reach)*(.98+.18*sin(t*9)):a==='typing'?.8:a==='busy'&&d===-1?.92+.13*sin(t*4):a==='both'||(a==='left'&&d===-right)||(a==='right'&&d===right)?reach:
          f.swat&&d>0?f.swat*.83:toy&&d<0?.56+.3*sin(t*12):munch?.57:0)
        for(let i of [0,1])if(lifts[i]<.3)paw(i*2-1,lifts[i])
        let headY=snooze?34+pulse*1.5:-30+(f.pose?.tap?.dip||0)*17+pulse*2.3+(moving?4+sin(step*2)*3:0)+stretch*29
        const tilt=snooze?-.18:rollFace+(a==='busy'?.18*sin(t*3):a==='typing'?.06*sin(t*16):0)+(cuddle?sin(t*6)*.15:-.055+sin(t*1.55)*.04+lookX*.055)
        g(snooze?-16:moving?18:-6,headY+(munch?sin(t*14)*4:0),tilt+(moving?.095:0),head, snooze?.77:dressed?.86:1, snooze?.72:dressed?.86:1)
        if(f.outfit?.charm&&!snooze)g(moving?15:0,49+stretch*15,.08*pulse+.15*Number(moving)*sin(step),()=>{
          p('M-22 -16 Q0 1 22 -16',null,'#d49532',1.8)
          p('M0 -11 L3 -4 11 -3 5 2 7 10 0 6 -7 10 -5 2 -11 -3 -3 -4Z',gr(0,-10,0,9,'#fff6a0','#f3a822'),'#bb711a',1)
        })
        for(let i of [0,1])if(lifts[i]>=.3)paw(i*2-1,lifts[i])
        if(a==='sip'){
          const k=f.pose?.cup??reach
          g(-4,58-36*(f.pose?.sip??reach),0,()=>{
            p('M-24 -18 H24 L21 11 Q20 19 10 19 H-10 Q-20 19 -21 11Z','#64d6db',ink,2)
            o(0,-18,24,6,'#4090af','#fffdf6',3)
            o(0,2,6,6,cream)
            for(const d of [-1,1])o(25*d,6,13,14,toe,ink,2)
          },k,k)
        }
        if(lamb&&a==='love'){
          symbol(c,'heart',0,42,1.6)
          for(const d of [-1,1])o(28*d,49,16,17,toe,ink,2)
        }
        if(munch)symbol(c,'fish',-7,23+sin(t*14)*4,1.3-.53*u,.12)
      },right*(turn?cos(tau*u):1),1)
      if(f.folder)symbol(c,'folder',right*128,59,1)
      if(toy) {
        let bx=right*(-76+sin(t*6)*30),by=77-abs(cos(t*6))*15
        p('M'+bx+' '+by+' q-19 39 -52 21 t-39 1',null,'#d45037',3)
        symbol(c,'yarn',bx,by,1.32,sin(t*6)*1.5)
      }
      if(a==='pat') symbol(c,'hand',-8+sin(t*7)*24,-96+cos(t*7)*8,1.28,.36)
      if(cuddle||munch){
        for(let i=0;i<3;i++){
          let v=(u*1.35+i/3)%1
          c.save();c.globalAlpha*=sin(PI*v)
          symbol(c,'heart',i===1?99:-96+i*18,-38-85*v,.69+v*.53,sin(i+v)*.4)
          c.restore()
        }
      }
      if(snooze){
        c.save();c.fillStyle='#6b658a';c.strokeStyle='#fff8ea';c.lineWidth=4
        for(let i=0;i<3;i++){
          let h=(t*.42+i/3)%1
          c.globalAlpha=sin(PI*h)
          c.font='900 '+(15+18*h)+'px Nunito, sans-serif'
          const pos=[(46+24*h)*right,-19-h*67]
          c.strokeText('z',...pos);c.fillText('z',...pos)
        }
        c.restore()
      }
      waiting(c,86,-56,t,f.pose?.waiting)
      if(a==='dizzy')for(let i=0;i<3;i++){
        const angle=i*tau/3+t*4
        symbol(c,'star',68*cos(angle),-101+13*sin(angle),.77)
      }
      if(a==='meow'){
        g(92,-42,.26,()=>p('M-8 0 l18 -9 M-8 11 l18 4',null,'#e89d2f',5))
      }
    },scale,scale)
  }
  return {draw,symbol,pen,waiting}
})()
