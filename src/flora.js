'use strict'
// All coordinates are in screen points. Local y=0 is the window's top edge.
const Flora=(()=>{
  const tau=2*Math.PI,{sin,cos}=Math
  const palette={sakura:['#ffadc5','#ed7598'],daisy:['#fffef3','#e8cfa6'],sun:['#ffd556','#eca22a'],
    ivy:['#92c489','#437e64'],tulip:['#ff9681','#e65766'],lavender:['#b69be4','#8667c9']}
  const ease=v=>1-(1-Math.max(0,Math.min(1,v)))**3
  function oval(c,x,y,a,b,fill,angle=0){
    c.beginPath();c.ellipse(x,y,a,b,angle,0,tau);c.fillStyle=fill;c.fill()
  }
  function curve(c,p,color,w){
    c.strokeStyle=color;c.lineWidth=w;c.lineCap='round'
    c.beginPath();c.moveTo(p[0],p[1]);c.bezierCurveTo(...p.slice(2));c.stroke()
  }
  function leaf(c,x,y,angle,size,light=false){
    c.save();c.translate(x,y);c.rotate(angle);c.scale(size,size)
    c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-2,-5,3,-12,9,-12)
    c.bezierCurveTo(10,-5,7,1,0,0)
    c.fillStyle=light?'#93bf66':'#529365';c.fill()
    c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-2,-5,3,-12,9,-12)
    c.quadraticCurveTo(4,-3,0,0);c.fillStyle='#f4feba47';c.fill()
    curve(c,[0,0,2,-4,4,-5,6,-8],light?'#d6e791':'#99cc7c',.85)
    c.restore()
  }
  function head(c,type,x,y,s,tilt=0){
    const [color,dark]=palette[type]
    c.save();c.translate(x,y);c.rotate(tilt);c.scale(s,s)
    const tint=c.createLinearGradient(-3,-11,3,5)
    tint.addColorStop(0,'#fff7da');tint.addColorStop(.24,color);tint.addColorStop(1,dark)
    if(type==='tulip'){
      oval(c,0,-4,6.7,9,dark)
      c.beginPath();c.moveTo(-8,-12);c.quadraticCurveTo(-10,5,0,5)
      c.bezierCurveTo(6,5,10,0,8,-12);c.lineTo(1,-6);c.closePath()
      c.fillStyle=tint;c.fill()
      c.beginPath();c.moveTo(6,-8);c.quadraticCurveTo(7,5,-2,4);c.quadraticCurveTo(3,3,6,-8)
      c.fillStyle='#f354684d';c.fill()
      curve(c,[-6,-7,-7,-4,-6,-1,-4,0],'#ffd3b0',1.6)
    }else if(type==='lavender'){
      for(let i=0;i<7;i++){
        const side=i%2?1:-1
        oval(c,side*(3-i*.25),2-i*2.4,2.8-i*.11,4.3-i*.1,i%3===0?dark:color,-side*.59)
        oval(c,side*3,-i*2.4,1,1.35,'#dfceff')
      }
    }else if(type==='ivy'){
      leaf(c,0,0,-1,1.25);leaf(c,0,2,.72,1.05,true)
    }else{
      const n=type==='sakura'?5:type==='sun'?13:9
      for(let i=0;i<n;i++){
        c.rotate(tau/n)
        if(n===5){
          c.beginPath();c.moveTo(0,0)
          c.bezierCurveTo(-11,-7,-3,-15,0,-10)
          c.bezierCurveTo(4,-15,10,-6,0,0)
          c.fillStyle=tint;c.strokeStyle=dark;c.lineWidth=.65;c.fill();c.stroke()
          oval(c,0,-4,1,2,'#ffdee0')
        }else{
          oval(c,0,-6.5,3,5.6,dark)
          oval(c,0,-6.4,2.65,5.1,n===13?tint:color)
        }
      }
      const r=n===13?6:4
      oval(c,0,0,r,r,n===13?'#9a5a34':'#ffab28')
      oval(c,-.8,-.9,r*.72,r*.7,n===13?'#b8783d':'#ffe16e')
      oval(c,-1.4,-1.5,1,1,'#fff2ac')
      if(n!==9)for(let i=0;i<6;i++)oval(c,r*.8*cos(i*tau/6),r*.8*sin(i*tau/6),.67,.67,n===13?'#834422':'#fffad7')
    }
    c.restore()
  }
  function flower(c,type,x,y,s=1,t=0,angle=0,open=1){
    c.save();c.translate(x,y);c.rotate(angle);c.scale(s,s)
    const dx=sin(t*1.75+x*.8)*2.2
    curve(c,[0,0,-4,-9,3+dx,-13,dx,-23],'#48835d',2.2)
    leaf(c,-1,-5,-1.72,.87)
    leaf(c,0,-10,.29,.81,true)
    head(c,type,dx,-23,open,dx*.065)
    c.restore()
  }
  function vine(c,x,y,dir,len,t){
    c.save();c.translate(x,y);c.scale(dir,1)
    const wind=1.7*sin(t*1.8+dir)
    curve(c,[0,0,5,len*.32,-4,len*.6,wind+2,len],'#488a62',1.85)
    for(let i=1;i<=len/10;i++)leaf(c,2+sin(i*1.4)*2,10*i,(i%2?1.72:3.34)+wind*.04,(.94-i*.036)*ease((len-i*10)/7),i%3!==0)
    if(len>24){
      curve(c,[wind+2,len,wind+11,len+9,wind-5,len+13,wind,len+4],'#639960',1.18)
      oval(c,wind+.6,len+4,1.65,1.65,'#9fcb76')
    }
    c.restore()
  }
  function corner(c,p,x,side,age,scale,density,t){
    const edge=side===1?p.x:p.x+p.width
    const span=(x-edge)*side, r=Math.min(14,span)
    const ivy=p.plant==='ivy'
    const len=Math.min(p.height*.64,ivy?103:48)*ease(age/1420)
    c.save();c.translate(edge,p.root);c.scale(side,1)
    // Turn around the rounded frame. Even when flowers are inset to clear
    // title bar controls the hanging stem belongs on the side of the window.
    if(span>r)curve(c,[span,0,span*.72,1,span*.45,-1,r,0],'#699a57',1.5)
    curve(c,[r,0,r*.45,0,0,r*.45,0,r],'#488a62',1.85)
    vine(c,0,r,1,len,t)
    if(density>1&&len>12){
      const y=r+Math.min(14,len*.36)
      curve(c,[1,y,5,y+1,8,y+4,8,y+8],'#699a57',1.4)
      vine(c,8,y+8,1,Math.min(len*.58,scale*(ivy?59:24)),t+.9)
    }
    c.restore()
  }
  function butterfly(c,x,y,t,s=1,blue=false){
    c.save();c.translate(x,y);c.rotate(.23*sin(t*3));c.scale(s,s)
    const beat=.28+.72*Math.abs(cos(t*10))
    for(const side of [-1,1]){
      c.save();c.scale(side*beat,1)
      oval(c,5,2,4.8,5.4,blue?'#527cb6':'#de7053',-.45)
      oval(c,6,-4,5.6,8.8,blue?'#548bc1':'#eb8553',.8)
      oval(c,6,-4,4.2,7.3,blue?'#88dbf3':'#ffc55c',.8)
      oval(c,4,2,3.4,4,blue?'#9bbcff':'#ffad74')
      oval(c,8,-7,1.9,1.35,'#fff7d9',-.55)
      c.restore()
      curve(c,[0,0,0,-6,side*2,-7,side*3,-8],'#664134',.86)
    }
    oval(c,0,0,1.6,5.4,'#62443b')
    c.restore()
  }
  function clip(c,blockers){
    c.save()
    for(const b of blockers||[]){
      c.beginPath();c.rect(-30000,-30000,60000,60000)
      c.rect(b.x,b.y,b.width,b.height);c.clip('evenodd')
    }
  }
  function bridge(c,{line,plant,born},now,t){
    const [x,y,u,v]=line,dx=u-x,dy=v-y,len=Math.hypot(dx,dy)
    const bend=Math.min(29,len*.26),vertical=Math.abs(dx)<25
    const end=ease((now-born)/1700)
    const point=a=>[x+dx*a+(vertical?bend*sin(a*Math.PI):0),
      y+dy*a+(vertical?0:bend*sin(a*Math.PI)+2*sin(a*tau)*sin(t))]
    const n=Math.ceil(len/5)
    c.beginPath();c.moveTo(x,y)
    for(let i=1;i<=n;i++)c.lineTo(...point(i/n*end))
    c.strokeStyle='#4b895a';c.lineWidth=2;c.stroke()
    for(let i=1;i<n*end;i+=2){
      const [a,b]=point(i/n),rot=(vertical?1.34:0)+(i%4===1?1.68:-.68)
      leaf(c,a,b,rot,.72,i%4===1)
      if(i%8===5)head(c,plant,a,b,.5,rot)
    }
  }
  function draw(c,frame,now,t,calm=false){
    if(calm)t=0
    for(const p of [...frame.plots].reverse()){
      clip(c,p.blockers)
      const {seeds,plant,root,down}=p
      const dir=down?-1:1
      for(const [index,x] of seeds.entries()){
        const i=p.slots?.[index]??index
        const first=i===0,last=i===(p.count??seeds.length)-1,side=last?-1:1
        const edge=(first||last)
        const age=calm?2000:now-p.born-(i%6)*61
        const grow=ease(age/910)
        const amount=Math.max(0,Math.min(1,(age-200)/824))
        const bloom=ease(amount)+.14*sin(Math.PI*amount)**2
        const scale=(edge?1:.8+.12*sin(i*1.9))*grow
        if(scale<.01)continue
        if(edge)corner(c,p,x,side,age,scale,frame.density,t)
        if(plant==='ivy'&&down&&!edge){vine(c,x,root,1,scale*28,t);continue}
        c.save();c.translate(x,root);c.scale(1,dir)
        const h=down&&!edge?.47:.81
        if(!down||edge){
          const spread=frame.density===3?29:17
          curve(c,[0,0,side*8,2,side*14,-3,side*spread,-1],'#699a57',1.6)
          for(let j=0;j<frame.density+1;j++)leaf(c,side*j*8,0,j%2?.61:-1.29,.74*scale,j%2===1)
          if(frame.density>1)flower(c,plant,side*13,0,.52*scale,t+.6,side*.45,ease((age-420)/810))
          if(frame.density===3)flower(c,plant,side*24,0,.68*scale,t-.8,side*.12,ease((age-510)/820))
        }
        flower(c,plant,0,0,h*scale,t+i,.16*sin(i*5)+.1*sin(amount*tau),bloom)
        c.restore()
      }
      c.restore()
    }
    for(const b of frame.links){
      clip(c,b.blockers);bridge(c,b,calm?b.born+2000:now,t);c.restore()
    }
    if(frame.butterflies){
      frame.plots.slice(0,3).forEach((p,i)=>{
        clip(c,p.blockers)
        const center=p.seeds[Math.floor((p.seeds.length-1)/2)]
        const x=center+sin(t*.89+i)*Math.min(75,p.width*.22)+34
        const y=p.root+(p.down?1:-1)*(42+18*cos(t*1.71+i)+7*cos(t*2.8))
        butterfly(c,x,Math.max(12,y),t,.92,i%2)
        c.restore()
      })
    }
  }
  function petals(c,bursts,now){
    for(const burst of bursts)for(const x of burst.seeds)for(let i=0;i<6;i++){
      const phase=i*3+x*.29
      const age=(now-burst.at-i*67-(1+cos(phase))*64)/2480
      if(age<0||age>=1)continue
      c.save();c.globalAlpha=.96*(1-age*age)
      const px=x+age*(63+i*10)+sin(phase+age*9)*29
      const py=burst.y+age*(108+i*14)-sin(age*6)*16
      oval(c,px,py,4.9,1.05+2.1*Math.abs(cos(phase+age*7)),palette[burst.plant][i%2],age*8+i)
      oval(c,px-.7,py-.5,2.2,.75,'#fff8d580',age*8+i)
      c.restore()
    }
  }
  return {draw,flower,head,leaf,butterfly,petals,bridge}
})()
