'use strict'
// Accessories are drawn in logical screen coordinates. The system pointer and
// the clicked application keep their original hit testing and cursor theme.
const PointerArt=(()=>{
  const {sin,cos,PI}=Math
  function draw(c,type,x,y,diameter,color,t=0,press=0,rotation=0){
    if(type==='none')return
    const {oval,path,group,gradient}=Art.pen(c)
    const factor=diameter/32
    const deep='#533924',rim='#fffdf6'
    const tint=gradientAt=>gradient(0,-12,3,16,gradientAt,color)
    group(x,y,type==='dot'?0:rotation,()=>{
      if(type==='dot'){
        oval(0,1,14,14,'#47220c44',rim,5)
        oval(0,0,13,13,tint('#fff09a'),'#9a5c24',2)
        oval(-4,-5,4.4,3,'#ffffffd9',null,0,-.53)
        oval(1,0,2,2,'#9c532770')
      }else if(type==='paw'){
        const pad='M-12 7 C-12 2 -6 -6 0 -6 S13 2 12 8 C11 16 6 12 0 12 S-12 15 -12 7'
        for(const width of [6,1.6]){
          const border=width>2?rim:deep
          path(pad,tint('#ffe9df'),border,width)
          for(const side of [-1,1]){
            oval(side*5,-12,3.4,4.8,color,border,width,side*.2)
            oval(side*13,-5,3.3,4.3,color,border,width,side*.45)
          }
        }
        oval(-4,2,2,1.5,rim)
      }else if(type==='fish'){
        group(0,0,-.23+.16*sin(t*6),()=>{
          const body='M-19 0 Q-7 -15 10 -4 L18 -9 L16 0 L18 9 L10 4 Q-7 15 -19 0Z'
          path(body,rim,rim,5)
          path(body,tint('#fffdf6'),deep,1.6)
          oval(-11,-1,1.8,1.8,deep)
          path('M-6 -6 Q-2 0 -6 6 M3 -1 l2 2',null,deep,1.5)
        })
      }else if(type==='butterfly'){
        const wing=.74+sin(t*17)*.25
        for(const sign of [-1,1])group(0,0,0,()=>{
          oval(9,-6,8,11,color,rim,3,.66)
          oval(8,6,6,7,color,rim,3,-.64)
          oval(9,-6,8,11,color,deep,1.5,.66)
          oval(8,6,6,7,color,deep,1.5,-.64)
          oval(11,-9,3.5,2,rim,null,0,-.61)
          oval(8,6,2,2,rim)
          path('M0 -3 Q1 -10 5 -13',null,deep,1.7)
        },sign*wing,1)
        oval(0,0,2.5,7,deep)
      }else if(type==='yarn'){
        group(0,0,.25*sin(t*4),()=>{
          oval(0,0,15,15,rim,rim,4)
          oval(0,0,15,15,tint('#fff4cf'),deep,1.5)
          path('M-14 3 Q-7 -8 6 -14 M-12 8 Q-4 -5 11 -11 M-8 12 Q-1 -2 14 -5 M-10 -2 L-11 -10 M-5 -7 L-6 -14 M-3 5 Q4 1 14 3 M-6 10 Q3 5 12 8',null,'#583522af',1.75)
        })
      }
    },factor*(1+.15*press),factor*(1-.42*press))
  }
  function feedback(c,p,phase,size,color){
    const {oval,path,group}=Art.pen(c)
    const s=Math.max(.49,Math.min(1.6,size/155))
    group(p.x,p.y,0,()=>{
      if(phase<.29){
        const life=phase/.29
        c.globalAlpha*=.85*(1-life)
        oval(0,0,11+17*life,11+17*life,null,color,2.7)
      }else if(phase<.79){
        const age=(phase-.29)/.50
        const fade=1-Rig.smooth(age,.25,1)
        c.globalAlpha*=fade
        const r=14+18*(1-(1-age)**3)
        for(let i=0;i<9;i++){
          const a=i*PI*2/9+.22
          if(sin(a)<-.25)continue
          group(r*cos(a),r*sin(a),a,()=>{
            const dash='M0 0 h'+((i%2?7:12)*fade)
            path(dash,null,'#fffef9',5.6)
            path(dash,null,'#302a31',2.8)
          })
        }
        if(age>.1){
          for(const sign of [-1,1]){
            group(sign*(21+age*18),-11-21*age,age*sign,()=>{
              path('M0 -6 Q1 -1 5 0 Q1 1 0 6 Q-1 1 -5 0 Q-1 -1 0 -6',color,'white',1.2)
            },fade,fade)
          }
        }
      }
    },s,s)
  }
  return {draw,feedback}
})()
