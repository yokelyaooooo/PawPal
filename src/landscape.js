'use strict'
// The background is painted once per resize. Foreground motion stays on a separate canvas.
function landscape(c,scene) {
  if(scene===4)return coast(c)
  if(scene===5)return winter(c)
  const {oval:o,path:p,group:g,gradient:gr}=Art.pen(c)
  if(scene===3){
    c.fillStyle=gr(0,0,0,470,'#eeeef0','#e5e5e7')
    c.fillRect(0,0,640,470)
    return
  }
  let rand=803
  const r=()=>((rand=rand*16807%2147483647)/2147483647)
  const dusk=scene===1,night=scene===2
  const colors=[
    ['#a6deff','#d3f0ff','#fff6d9','#c1dfb1','#a7d498','#91c888','#d5ea8f','#ffeab1','#b8dc77','#84bb6d','#629f52'],
    ['#ffb595','#ffd59b','#fff5b5','#edb782','#dda478','#e29859','#fee293','#ffe6a8','#f6c466','#dc9147','#ba6735'],
    ['#3a4780','#787cc0','#ebb6af','#7471a0','#696498','#545786','#8283a9','#a5a1c3','#686694','#545487','#474378']
  ][scene]
  const [sky,air,horizon,far,hill,tree,meadow,light,grass,bush,shade]=colors
  c.fillStyle=gr(0,0,0,310,sky,air,horizon)
  c.fillRect(0,0,640,470)
  function cloud(x,y,s){
    g(x,y,0,()=>{
      p('M-97 0 Q-95 -17 -65 -16 C-60 -48 -24 -46 -15 -37 C4 -93 78 -62 71 -18 Q101 -19 108 0Z',
        gr(0,-55,0,3,night?'#d5d0ff50':'#fffefeec',night?'#d5d0ff11':'#fffdf7ac'))
      o(-105,7,12,2,'#ffffff8c');o(36,10,34,3,'#ffffff80')
    },s,s)
  }
  if(night)for(let i=0;i<75;i++)o(r()*640,r()*236,r()*1.7,.9,'#fffbd8')
  const sun=c.createRadialGradient(468,92,15,468,92,89)
  sun.addColorStop(0,'#ffffd599');sun.addColorStop(1,'#ffffe000');o(468,92,89,89,sun)
  o(468,92,34,34,night?'#fffbe1':dusk?'#fff7c7':'#fff4b8')
  if(night)o(482,82,30,30,'#676ca6')
  else for(let i=0;i<10;i++)g(468,92,i*Math.PI/5,()=>p('M43 0 h7',null,'#fff9db',3))
  cloud(70,133,.98);cloud(383,74,.39);cloud(552,155,1.13);cloud(205,195,.48)
  cloud(7,218,.79);cloud(692,76,.6)
  for(let [x,y,s] of [[151,100,.8],[174,84,1],[190,99,.5]])g(x,y,-.18,()=>{
    p('M-7 0 Q-2 0 0 5 Q3 0 9 0',null,night?'#dddbee':'#638594aa',2.5)
  },s,s)
  p('M0 192 Q174 226 320 264 Q512 153 640 201 V470 H0Z',far)
  p('M0 189 Q123 205 306 280 Q523 201 640 230 V470 H0Z',hill)
  function shrub(x,y,s,pale,col){
    g(x,y,0,()=>{
      p('M-53 0 C-71 -26 -44 -48 -28 -44 C-19 -89 35 -77 31 -38 C63 -42 60 -10 52 0Z', gr(0,-70,0,0,pale,col))
      for(let i=0;i<13;i++){
        const dx=r()*75-38,dy=-r()*(49-abs(dx)*.6)-8
        o(dx,dy,2+r()*2,1+r()*2,'#ffffcd44',null,0,r()*2)
      }
    },s,s)
  }
  function abs(n){return Math.abs(n)}
  function poplar(x,y,s){
    g(x,y,0,()=>{
      o(0,-42,17,45,gr(-14,-70,20,-10,grass,tree))
      p('M0 -6 l-1 -49 M0 -33 l-8 -9 M0 -24 l7 -11',null,shade,2.5)
    },s,s)
  }
  poplar(50,252,1.22);poplar(83,259,.83);poplar(587,249,1.36);poplar(550,243,.77)
  for(let i=0;i<14;i++) shrub(i*52,293+17*r(),.64+r()*.4,hill,tree)
  // Little distant country cottage
  g(506,250,0,()=>{
    p('M-27 -23 h53 v26 h-53Z',night?'#cfadb2':'#ffefcd')
    p('M-6 -22 l16 -21 l19 21 v24 h-35Z','#f5cc99')
    p('M-32 -23 l13 -21 h30 l-17 22Z','#c66b42','#b9633f',2)
    p('M-7 -22 l17 -22 l20 22',null,'#bd5034',5)
    p('M4 2 v-14 h10 V2',night?'#ffe39a':'#ae7251')
    o(11,-23,3.5,3.5,night?'#ffe39a':'#9d6953')
    p('M-22 -9 v-7 h7 v7 Z',night?'#ffe39a':'#a48064')
  },.85,.85)
  p('M0 255 Q153 221 328 275 Q514 221 640 241 V470 H0Z',gr(0,222,0,340,grass,meadow))
  p('M0 303 Q306 209 640 293 V470 H0Z',gr(0,252,0,460,meadow,light,meadow))
  for(let d of [0,1]) g(640*d,0,0,()=>{
    for(let i=0;i<7;i++){
      const x=i*24,y=266+x*.17
      p('M'+x+' '+y+' l0 -33',null,night?'#9c8493':'#dbab71',6)
    }
    for(let y of [244,256])p('M0 '+y+' l148 24',null,night?'#c9a2a1':'#fae0ac',5)
    shrub(8,298,1.25,grass,bush);shrub(76,305,.83,grass,bush);shrub(124,303,.52,grass,bush)
    p('M0 287 Q112 277 230 326 Q64 314 0 330Z',meadow)
  },d?-1:1,1)
  for(let i=0;i<95;i++){
    const x=r()*640,y=280+r()*190
    o(x,y,2+r()*12,.7+1.3*r(),i%2?'#fffed959':'#aa8f3521')
  }
  const flower=(x,y,s,color)=>{
    g(x,y,r()-.5,()=>{
      p('M0 0 q-3 10 1 20 M-1 15 q6 -9 11 -6 q-4 7 -11 6 M0 11 q-11 -2 -10 -7 q10 0 10 7',shade,shade,1.6)
      for(let j=0;j<5;j++)g(0,0,Math.PI*2*j/5,()=>o(0,-5,3.9,5.2,color))
      o(0,0,4,4,'#ffb22e')
    },s,s)
  }
  for(let i=0;i<85;i++){
    const x=r()*640,y=281+r()*174,s=.3+(y-265)/117
    if(x>155&&x<485&&y<400)continue
    g(x,y,r()*.6-.3,()=>p('M-6 -7 Q0 -5 1 0 Q1 -8 8 -10 L4 1 l-7 1Z',grass),s,s)
    if(i%4===0)flower(x,y,s*.61,i%3?'#fff9e7':'#ffbf44')
  }
  for(let d of [0,1]) g(d*640,0,0,()=>{
    p('M0 356 Q113 408 325 470 H0Z',gr(0,349,0,470,grass,bush))
    for(let i=0;i<36;i++){
      const x=r()*230,y=392+x*.42+r()*75
      g(x,y,r()-.5,()=>{
        p('M0 0 Q-6 -22 -15 -28 Q-1 -22 2 -10 Q6 -35 18 -37 Q7 -25 7 0Z',i%2?bush:grass)
      })
    }
    for(let [x,y,s] of [[26,383,1.26],[65,410,1.1],[118,427,1.33],[168,443,.82],[92,399,.73],[16,434,1.78]]) {
      flower(x+r()*12,y+r()*12,s,x%3?'#fffef0':'#ffca44')
    }
  },d?-1:1,1)
  // fine warm grain
  for(let i=0;i<21000;i++){c.fillStyle=i%2?'#835f4409':'#ffffff22';c.fillRect(r()*640,r()*470,r()*1.6,.85)}
}
