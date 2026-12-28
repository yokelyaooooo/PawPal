'use strict'
// Shared by the desktop simulation, the toy window and its illustrated picker.
const Play=(()=>{
  const types={
    yarn:{name:'蜂蜜毛线球',hint:'滚一滚',drag:2.75,bounce:.55},
    bell:{name:'薄荷铃铛球',hint:'弹一弹',drag:1.96,bounce:.81},
    fish:{name:'小鱼抱枕',hint:'扑一扑',drag:4.25,bounce:.26}
  }
  const radius=32
  const clamp=(x,min,max)=>Math.max(min,Math.min(max,x))
  class Toy {
    constructor(kind,p,now){
      this.kind=kind
      this.x=p.x;this.y=p.y;this.turn=0
      this.hit=-Infinity
      this.grab(now)
    }
    grab(now){
      this.held=true;this.vx=this.vy=0;this.taps=0;this.at=now
      this.moved=now;this.last=now;this.rest=null
    }
    follow(p,now){
      const dx=p.x-this.x,dy=p.y-this.y
      if(dx||dy){
        const dt=Math.max(8,now-this.moved)*.001
        const k=1-Math.exp(-dt*26)
        this.vx+=(dx/dt-this.vx)*k;this.vy+=(dy/dt-this.vy)*k
        this.turn+=dx*.016
        this.moved=now
      }
      this.x=p.x;this.y=p.y;this.last=now
    }
    release(now){
      if(!this.held)return
      this.held=false;this.at=this.last=now
      const strength=Math.min(.84,930/Math.max(Math.hypot(this.vx,this.vy),1))*clamp((106-now+this.moved)/70,0,1)
      this.vx*=strength;this.vy*=strength
    }
    strike(area,now){
      const dir=this.x<area.x+area.width/2?1:-1
      const vertical=this.y<area.y+area.height/2?1:-1
      this.vx=dir*(this.taps?245:490)
      this.vy=vertical*(this.kind==='bell'?322:108)
      this.taps++;this.rest=null
      this.hit=this.last=now
    }
    step(area,now){
      const dt=clamp((now-this.last)/1000,0,.08)
      this.last=now
      const {drag,bounce}=types[this.kind]
      const decay=Math.exp(-drag*dt)
      const old=this.x
      for(const [axis,span] of [['x','width'],['y','height']]){
        const v='v'+axis
        this[axis]+=this[v]*(1-decay)/drag
        this[v]*=decay
        const edge=area[axis]+radius,end=area[axis]+area[span]-radius
        if(this[axis]<edge||this[axis]>end){
          this[axis]=clamp(this[axis],edge,end)
          this[v]*=-bounce
        }
      }
      this.turn+=(this.x-old)/22
      if(Math.hypot(this.vx,this.vy)<62){
        this.vx=this.vy=0
        if(this.rest===null)this.rest=now
      }
    }
    state(now){
      const impact=clamp(1-(now-this.hit)/320,0,1)
      return {kind:this.kind,turn:this.turn,held:this.held,
        bounce:Math.sin(impact*Math.PI)*6,stretch:impact*Math.cos(impact*Math.PI*3)*.13}
    }
  }
  function draw(c,x,y,scale,{kind,turn=0,bounce=0,stretch=0,held=false}){
    const {oval:o,path:p,gradient:gr,group:g}=Art.pen(c)
    g(x,y,0,()=>{
      o(0,23,19-bounce,.13*(26-bounce),'#39212c31')
      if(kind==='yarn'){
        const tail='M1 19 Q-7 26 -17 21 T-29 '+(19+3*Math.cos(turn))
        p(tail,null,'#fff8ed',5);p(tail,null,'#df8a1e',3)
      }
      g(0,-bounce-(held?3:0),kind==='fish'?-.21+.25*Math.sin(turn):turn,()=>{
        if(kind==='yarn')Art.symbol(c,'yarn',0,0,1)
        if(kind==='bell'){
          o(0,0,23.5,23.5,'#fff')
          o(0,0,22,22,gr(-9,-18,9,22,'#abffe1','#60dfc8','#28a7a6'),'#1d8089',1.6)
          p('M-21 3 Q0 11 21 3 L19 10 Q0 18 -19 10Z','#ffecad','#217f85',1.4)
          o(-6,-12,8,4,'#ffffffa6',null,0,-.43)
          o(0,8,8,8,'#ffb72d','#a15f21',1.7)
          o(0,7,5.5,5.5,'#ffe782')
          o(0,11,2.4,2.4,'#8e5628')
          p('M0 11V15',null,'#8e5628',1.5)
        }
        if(kind==='fish'){
          p('M-8 -11 Q-3 -24 8 -12 L5 -6Z','#ffaf61','#aa5045',2)
          p('M9 -4 Q33 -25 26 -2 Q32 21 10 6Z','#ff9a76','#aa5045',2)
          o(-5,0,21,15.5,gr(0,-15,0,16,'#ffcf9d','#ff9779','#ff8069'),'#a64d43',2)
          p('M-3 -13Q3 -1 -3 13 M6 -10Q11 0 6 11',null,'#fff0bf',4.5)
          o(-15,-3,3,3,'#512d36');o(-16,-4,1,1,'#fff')
          o(-15,4,4,2.5,'#fa766e')
          c.save();c.setLineDash([2,4]);o(-5,0,18,12.7,null,'#ae524299',1);c.restore()
        }
      },1+stretch,1-stretch)
    },scale,scale)
  }
  return {types,Toy,draw,radius}
})()
if(typeof module!=='undefined')module.exports=Play
