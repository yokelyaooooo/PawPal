'use strict'
// The cove is painted once at the requested resolution. Only petals and glints move.
function coast(c){
  const {oval:o,path:p,group:g,gradient:gr}=Art.pen(c)
  let seed=4245
  const r=()=>((seed=seed*16807%2147483647)/2147483647)
  const box=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
  box(0,0,640,470,gr(0,0,0,245,'#7ccfff','#b3e9ff','#fef8de'))
  const glow=c.createRadialGradient(180,88,5,180,88,164)
  glow.addColorStop(0,'#fff5bdcb');glow.addColorStop(1,'#fffee500')
  box(0,0,640,272,glow)
  o(180,88,30,30,'#fffde5')
  function cloud(x,y,k){
    g(x,y,0,()=>{
      p('M-119 0Q-108 -9 -78 -10Q-67 -26 -46 -21C-42 -43 -30 -50 -13 -47C4 -94 67 -77 64 -26Q83 -28 90 -12Q117 -11 122 0Z',gr(0,-51,0,5,'#fffff9','#fff5edaa'))
      o(6,1,138,3,'#fffefa98')
      for(let i=0;i<6;i++)o(r()*240-130,9+r()*9,6+r()*24,1.3,'#ffffff88')
    },k,k)
  }
  cloud(72,168,1.24);cloud(245,125,.39);cloud(569,139,1.18);cloud(418,112,.48)
  for(const [x,y,k] of [[219,91,1],[248,77,.77],[269,89,.47]])g(x,y,-.24,()=>{
    p('M-9 -2 Q-2 -3 0 3 Q2 -1 9 -2',null,'#6395b4',2.3)
  },k,k)
  p('M0 178 Q52 145 92 169 T189 181 Q217 176 260 202 H0Z','#a6d6d6')
  p('M343 202 Q399 166 419 182 Q451 176 473 188 Q566 129 640 153 V206Z','#a2cdd7')
  box(0,198,640,112,gr(0,198,0,307,'#65bddc','#7fd9e4','#aae8d8'))
  for(let i=0;i<180;i++){
    const y=r()*103
    o(r()*640,201+y,(r()*12+3)*(y/145+.66),r()*1.1+.4,i%3?'#f6ffff94':'#4baec251')
  }
  for(let i=0;i<44;i++)o(178+(r()-.5)*87,199+r()*98,r()*18+3,.8+r()*.92,'#fffdda9c')
  function boat(x,y,k){
    g(x,y,.025,()=>{
      p('M-16 0 H15 L11 5 H-9Z','#c37757')
      p('M-13 -3 L0 -27 V-3 Z','#fffcf1')
      p('M3 -21 L13 -3 H3Z','#fff0c7')
      o(1,6,14,1.3,'#5aabc89e')
    },k,k)
  }
  boat(125,231,1.05);boat(413,219,.56)
  p('M443 203L458 194 490 190 Q499 174 515 178L640 155V207Z','#7cafab')
  p('M446 201L460 191 504 186Q555 164 640 152V196L548 187Z','#8fbd82')
  const bushes=(x,y,k,base,top)=>g(x,y,0,()=>{
    p('M-52 0 Q-62 -26 -38 -25 Q-29 -54 -3 -41 Q29 -62 37 -23 Q54 -23 54 0Z',gr(0,-44,0,0,top,base))
    for(let i=0;i<32;i++){
      const a=r()*2-1
      o(a*48,-5-r()*(32-20*a*a),r()*3+1,1.8,i%2?'#fff6b232':'#37797e22',null,0,a)
    }
  },k,k)
  bushes(586,187,1.22,'#479881','#97cf86')
  bushes(534,190,.64,'#5baf82','#b9d984')
  // Lighthouse and the little keeper's cottage.
  g(493,188,0,()=>{
    p('M-13 0 L-8 -45 H8 L14 0Z','#fff9e6')
    p('M3 -45H8L14 0H6Z','#dacac2')
    p('M-10 -31H10L11 -21H-11Z','#f76f60')
    p('M-8 -47V-59H8V-47Z','#5e7c86')
    box(-5,-57,7,9,'#ffedaf');box(1,-57,2,9,'#fff7d0')
    p('M-12 -58Q-1 -75 12 -58Z','#d95851')
    box(-12,-48,24,4,'#446977')
    p('M0 -63V-70 M-11 -46V-53H11V-46',null,'#486c77',1.5)
    box(-4,-11,7,11,'#678799')
    box(13,-16,26,16,'#ffeab6')
    p('M10 -15 L17 -26H32L42 -15Z','#e76c52')
    box(18,-11,6,7,'#7a9c9d');box(28,-11,5,11,'#bc8061')
  })
  bushes(529,195,.48,'#5ca97f','#b5d57c')
  p('M437 204Q482 206 496 213L628 206',null,'#fff9daae',2)
  // Warm wooden boardwalk and a rope fence.
  box(0,281,640,189,gr(0,280,0,470,'#ffeac7','#ffdbac','#efb68f'))
  for(const y of [293,311,340,379,433]){
    box(0,y,640,2,'#cf856854');box(0,y+2,640,2,'#fff9d770')
  }
  for(let i=0;i<125;i++)o(640*r(),283+186*r(),r()*31+.5,.6+r(),i%3?'#fff9e451':'#c98b6733')
  for(const side of [0,1])g(side*640,0,0,()=>{
    p('M-36 228Q37 259 97 246Q151 269 213 256Q268 280 323 262',null,'#b37c5d',5)
    p('M-36 227Q37 258 97 245Q151 268 213 255Q268 279 323 261',null,'#ffefd1',3)
    for(const [x,y,k] of [[95,297,1],[212,284,.65]])g(x,y,0,()=>{
      p('M-10 3V-60H10V3Z',gr(-10,0,10,0,'#ffd89e','#dc9871','#bc8063'))
      o(0,-60,10,4,'#fff1bf')
      for(let i=0;i<3;i++)p('M-11 '+(-51+4*i)+'q10 4 22 -1',null,'#fff3ce',3.2)
    },k,k)
  },side?-1:1,1)
  // Petals in the canopy overlap the edges, leaving the centre free for a pet.
  function blossom(x,y,k,col){
    g(x,y,r()*5,()=>{
      for(let j=0;j<5;j++)g(0,0,j*1.25664,()=>p('M0 1 Q-9 -6 -3 -11 L0 -9 3 -11 Q9 -6 0 1Z',col))
      o(0,0,3,3,'#ef8ca3');o(-.3,-1,1.6,1.5,'#fff3b1')
    },k,k)
  }
  function tuft(x,y,k){
    g(x,y,0,()=>{
      for(let j=0;j<80;j++){
        const a=r()*Math.PI*2,d=Math.sqrt(r())
        const tx=Math.cos(a)*d*55,ty=Math.sin(a)*d*37
        o(tx,ty,7+r()*12,7+r()*9,ty>14?'#ffadbb':j%3?'#ffc3ce':'#ffe2df')
      }
      for(let j=0;j<22;j++)blossom(r()*100-50,r()*56-30,.28+r()*.71,j%3?'#ffe7eb':'#fff8ef')
    },k,k)
  }
  p('M640 36 Q569 86 434 85 Q518 94 640 62 M0 54Q67 71 109 52Q59 87 0 75','#925958')
  for(const v of [[10,30,1.33],[85,8,.94],[148,-16,.78],[633,6,1.73],[596,77,1.11],[517,23,1.1],[473,75,.67],[426,13,.98],[370,6,.59],[622,119,.63]])tuft(...v)
  for(const side of [0,1])g(640*side,0,0,()=>{
    bushes(13,357,1.8,'#4aa28b','#badd79');bushes(75,363,1.16,'#78b885','#cbe48e')
    p('M0 320 Q133 339 226 470H0Z','#74b792')
    for(let i=0;i<72;i++){
      const x=r()*205,y=342+x*.57+r()*84
      o(x,y,5+r()*4,9+r()*19,i%4===0?'#509c86':i%2?'#8cca89':'#bfdc74',null,0,r()*2-1)
    }
    for(let i=0;i<26;i++){
      const x=r()*168
      blossom(x,349+x*.55+55*r(),.5+r()*1.14,i%3?'#fff7e7':'#ffb7c4')
    }
  },side?-1:1,1)
  for(let i=0;i<40;i++)o(640*r(),302+r()*173,2+r()*5,2,i%2?'#fff5e7':'#ffb3b3',null,0,r()-.5)
  for(let i=0;i<16000;i++)box(r()*640,r()*470,1.65,.97,i%2?'#7b4b4509':'#ffffff22')
}
function winter(c){
  const {oval:o,path:p,group:g,gradient:gr}=Art.pen(c)
  let seed=2683
  const r=()=>((seed=seed*16807%2147483647)/2147483647)
  const box=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)}
  box(0,0,640,470,gr(0,0,0,250,'#8ba6de','#eed5eb','#ffdebd'))
  o(173,110,39,39,'#fffce6')
  for(let i=0;i<28;i++)o(r()*640,r()*130+59,8+r()*45,3,'#fff5f344')
  p('M0 165 118 112 257 204 393 115 444 157 503 130 640 195V256H0Z','#b1bbdb')
  p('M105 118 118 112 165 143 132 132 140 154 116 134 87 144Z M337 151 393 115 444 157 405 142 417 161 389 137 351 168 361 149Z','#fff6f7')
  function fir(x,y,k,col){
    g(x,y,0,()=>{
      box(-5,-44,10,44,'#765965')
      for(const j of [0,1,2])g(0,-12-j*32,0,()=>{
        p('M-44 0Q-19 -35 0 -81Q19 -35 44 0Q16 11 0 3Q-16 11 -44 0Z',col)
        p('M-37 -11 Q-17 -43 -4 -81 Q0 -89 5 -80 L35 -16 Q42 -7 33 -7 Q20 -7 15 -16 Q5 -1 -7 -14 Q-15 -5 -23 -13 Q-40 0 -37 -11Z',gr(0,-64,0,-7,'#ffffff','#e3f0ff'))
      },1-j*.18,1-j*.15)
    },k,k)
  }
  for(let i=0;i<24;i++)fir(i*29,225+r()*27,.18+r()*.45,'#92a9c6')
  p('M0 200Q163 231 332 215T640 213V470H0Z','#e8f3ff')
  fir(615,248,1.39,'#4b7e97');fir(565,225,1.12,'#7295ad')
  g(484,233,-.025,()=>{
    for(let i=0;i<6;i++)o(27+Math.sin(i)*10,-84-i*11,6+3*i,9,'#fff6f379')
    box(23,-84,14,44,'#9c5461');box(20,-86,20,6,'#ffffff')
    box(-45,-47,90,47,'#bd7253')
    p('M-48 -46L0 -82 48 -46Z','#9d504c')
    for(let j=0;j<6;j++)box(-45,-47+8*j,90,2,'#a4594a')
    p('M-55 -43 L0 -85 55 -43',null,'#87475a',13)
    p('M-58 -50 L0 -91 57 -50',null,'#fff',13)
    box(-9,-33,18,33,'#643f53')
    box(-6,-30,12,12,'#ffcd7a')
    for(const side of [-1,1]){
      const x=side*29
      box(x-9,-34,18,21,'#ffec93')
      box(x-1,-34,2,21,'#9d5e45');box(x-9,-25,18,2,'#9d5e45')
      box(x-12,-15,24,4,'#fffbfa')
      const light=c.createRadialGradient(x,-24,3,x,-24,32)
      light.addColorStop(0,'#ffc13b8a');light.addColorStop(1,'#ff851400')
      box(x-32,-56,64,64,light)
    }
    o(0,-56,8,8,'#ffde87','#855459',3)
  })
  p('M0 241 Q128 212 282 249 T640 242V470H0Z',gr(0,240,0,470,'#fffafa','#e8f0fe','#c8ddf4'))
  fir(95,260,1.08,'#5986a7');fir(24,279,1.67,'#386e87');fir(612,306,1.33,'#43798b')
  for(let i=0;i<87;i++)o(640*r(),279+r()*187,4+r()*18,1+r()*2,i%2?'#fffafa':'#c5dbf749')
  // Two snowballs, twig arms, an old stocking cap and a striped scarf.
  g(104,336,.06,()=>{
    o(0,0,53,8,'#acbcd958')
    p('M-28 -41L-49 -58 M23 -39L46 -52L49 -61 M43 -50H54',null,'#905957',4)
    o(0,-32,34,33,gr(-13,-54,15,-4,'#fff','#cfddf8'))
    o(0,-78,27,26,gr(-14,-96,12,-53,'#fff','#f1e7eb'))
    for(const y of [-35,-21])o(4,y,3,3,'#4d4756')
    for(const x of [-4,14])o(x,-76,2.6,3,'#38354b')
    p('M6 -72L27 -68 6 -65Z','#ed8244')
    p('M-24 -58Q0 -49 23 -57 M-12 -55L-19 -33',null,'#dd5061',11)
    p('M-28 -86 Q-25 -125 2 -119 Q19 -115 24 -92Z','#d54c61')
    p('M-27 -86 L24 -91',null,'#ff7776',11)
    o(-8,-119,9,9,'#fff')
  })
  for(const side of [0,1])g(640*side,0,0,()=>{
    p('M0 352 Q153 368 248 470H0Z','#fafdff')
    for(let i=0;i<35;i++){
      const x=r()*166
      g(x,405+x*.36+r()*57,r()-.6,()=>{
        p('M0 0Q-21 -14 -19 -28Q-3 -26 0 0 M0 0Q4 -25 18 -29Q20 -16 0 0','#63959b')
        if(i%3===0){o(0,-13,6,6,'#e66365');o(7,-9,5,5,'#ff9085')}
      })
    }
  },side?-1:1,1)
  for(let i=0;i<65;i++)o(r()*640,r()*267,r()*1.8+.4,1.5,'#fffdf7c5')
}
function atmosphere(c,scene,t){
  if(scene===3)return
  const {oval:o,group:g,path:p}=Art.pen(c)
  if(scene===5){
    for(let i=0;i<68;i++){
      const k=(i%7+3)*.1
      o(i*173%690-25+18*Math.sin(i+t*.96),(i*97+48*t*k)%490-10,3.2*k,3.2*k,'#fffdf7dd')
    }
    return
  }
  if(scene===4)for(let i=0;i<14;i++){
    const y=(30*t+156*i)%520-24,x=(i*97+42*Math.sin(i+t*.92)+y*.22)%690-15
    g(x,y,Math.sin(i*.3+t)*.72-.8,()=>{
      p('M0 6 Q-9 -4 -2 -7L0 -5L2 -7Q9 -4 0 6Z',i%2?'#fff5f1':'#ffb3c3')
    },Math.sin(t*2+i)*.76,.57+(i%3)*.17)
  }
  for(let i=0;i<14;i++){
    const x=18+i*47,y=scene===4?207+(i*19)%66:scene===2?28+(i*37)%196:285+(i*61)%145
    const k=Math.max(0,Math.sin(i*47+t*(1.4+.13*(i%4))))**4
    if(k>.01)g(x,y,0,()=>p('M-5 0Q0 0 0 -8Q0 0 5 0Q0 0 0 8Q0 0 -5 0','#fffddb'),k,k)
  }
}
