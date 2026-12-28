'use strict'
// The contact shadow stays on the ground. Props are anchored to the projected
// head and paws instead of the centre of the drawing surface.
const Character=(()=>{
  const {sin,cos,PI,abs,min,max}=Math
  function draw(c,id,x,y,size,f,portrait){
    let state=f.pose
    if(!state){
      const anim=new Rig.Animator()
      state=anim.frame({t:.3,phase:0,name:'sit'},.1,0,0,0)
      Object.assign(state,{portrait,yaw:-.10,neck:.10,tilt:-.047})
    }
    const pose=Rig.anatomy(id,state,f.outfit)
    pose.renderSize=f.renderSize
    pose.print=f.print
    const scale=size/220
    const {t,phase:u,name:a}=f
    const {oval,path,group}=Art.pen(c)
    if(!portrait&&!f.sticker){
      group(x,y,0,()=>{
        const k=1-pose.lift/100
        for(const {x:px,y:py,strength} of pose.contacts){
          if(strength<=.01)continue
          group(px,py,0,()=>{
            const contact=c.createRadialGradient(0,0,0,0,0,1)
            contact.addColorStop(0,'rgba(49,34,27,'+(.235*strength)+')')
            contact.addColorStop(1,'rgba(49,34,27,0)')
            oval(0,0,1,1,contact)
          },24,6)
        }
        group(0,95,0,()=>{
          const shadow=c.createRadialGradient(0,0,0,0,0,1)
          shadow.addColorStop(0,'rgba(45,33,24,'+(.25*k)+')')
          shadow.addColorStop(.63,'rgba(58,39,27,'+(.125*k)+')')
          shadow.addColorStop(1,'rgba(58,39,27,0)')
          oval(0,0,1,1,shadow)
        },(93+state.down*30)*k,18*k)
      },scale,scale)
    }
    if(!Model.paint(c,pose,x,y,size,portrait))return false
    if(portrait)return true
    const [hx,hy]=pose.head
    const gy=-hy
    const fade=Rig.smooth(u,0,.14)*(1-Rig.smooth(u,.83,1))
    group(x,y,0,()=>{
      if(a==='fish'){
        const bite=Rig.smooth(u,.52,.94)
        Art.symbol(c,'fish',hx,gy+30+sin(15*t)*3,1.42*fade*(1-.52*bite),-.22+.17*sin(10*t))
      }
      if(a==='pat'){
        const offset=pose.hood===1?-78:pose.hood?-62:pose.animal<2||pose.animal>4?-53:-46
        Art.symbol(c,'hand',hx+23*sin(t*7),gy+offset+6*cos(t*7),1.28*fade,.35+.22*sin(t*7))
      }
      if(a==='love'||a==='pat'||a==='fish'){
        for(let i=0;i<4;i++){
          const life=(u*1.23+i*.25)%1
          c.save();c.globalAlpha*=sin(PI*life)*fade
          const side=i%2?-1:1
          Art.symbol(c,'heart',hx+side*(63+14*life+sin(t*5+i)*7),gy+15-121*life,.55+life*.69,side*(.13+sin(t*2+i)*.21))
          c.restore()
        }
      }
      if(state.asleep>0){
        c.save()
        c.fillStyle='#a295d8';c.strokeStyle='#fff8ef';c.lineWidth=3.6
        for(let i=0;i<3;i++){
          const h=(t*.42+i/3)%1
          c.globalAlpha=state.asleep*sin(PI*h)
          c.font='900 '+(14+13*h)+'px Nunito,sans-serif'
          const text=[-state.sleepSide*(48+30*h),10-h*62]
          c.strokeText('z',...text);c.fillText('z',...text)
        }
        c.restore()
      }
      Art.waiting(c,hx+82,gy-37,t,state.waiting)
      if(a==='dizzy'){
        for(let i=0;i<3;i++){
          const angle=i*2*PI/3+t*4
          Art.symbol(c,'star',hx+62*cos(angle),gy-69+9*sin(angle),.66*fade,angle*.22)
        }
      }
      if(a==='meow'){
        const side=hx>0?-1:1
        group(hx+side*71,gy-7,-.25,()=>path('M-5 0 l17 -9 M-5 11 l16 4',null,'#eba626',5),side*fade,fade)
      }
      if(f.folder){
        const theta=state.yaw+state.spin
        const sign=sin(theta)<0?-1:1
        const px=sin(theta)*123,py=59+cos(theta)*24
        Art.symbol(c,'folder',px,py,1.08,.034*sin(state.stride))
        group(px,py,0,()=>path('M44 4l19 -6 M41 16l12 1',null,'#eda62c',3.5),sign,1)
      }
      if(a==='yarn'&&f.drag){
        const bx=f.stringX,by=f.stringY
        path('M'+bx+' '+by+' q-19 39 -52 21 t-39 1',null,'#d19a26',3)
        Art.symbol(c,'yarn',bx,by,1.27,sin(t*6)*1.5)
      }
    },scale,scale)
    return true
  }
  return {draw}
})()
