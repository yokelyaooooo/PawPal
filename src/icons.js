'use strict'
const icons={
  folder:'<path d="M2 8V6a2 2 0 0 1 2-2h5l2 2h9a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2Zm0 2h20"/>',
  sprout:'<path d="M12 21v-6C12 6 5 6 2 6q0 10 10 9m0-2Q12 3 22 3q0 10-10 10M6 21h12"/>',
  letter:'<rect x="2" y="4" width="20" height="16" rx="3"/><path d="m3 6 9 7 9-7"/>',
  box:'<circle cx="8" cy="7" r="4" fill="#ff9a9b"/><path d="M14 9l3-7 5 7" fill="#7bdcc8"/><path d="M3 9h18l-1 11H4Z" fill="#ffd76b"/><path d="M2 9h20v3H2Zm8 6h4" fill="#ffeaa2"/>',
  opacity:'<path d="M12 3Q4 12 4 15a8 8 0 0 0 16 0Q20 12 12 3Z"/><path d="M12 8v11a5 5 0 0 0 5-5Z" fill="currentColor"/>',
  camera:'<path d="M3 8Q3 6 5 6H8L9.5 3.5H14.5L16 6H19Q21 6 21 8V18Q21 20 19 20H5Q3 20 3 18Z"/><circle cx="12" cy="13" r="4"/><path d="M18 9h.1"/>',
  save:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
  copy:'<rect x="8" y="8" width="12" height="13" rx="3"/><path d="M15 5V3H4V15H5"/>',
  back:'<path d="M19 12H5m6-6-6 6 6 6"/>',
  shirt:'<path d="m8 3-6 3-1 6 5 1V9v12h12V9v4l5-1-1-6-6-3a4 4 0 0 1-8 0Z" fill="#ffbd8d"/><path d="M10 12h4l-2 2Z" fill="currentColor"/>',
  film:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M4 8h16M7 4l3 4m3-4 3 4M10 11v6l5-3Z"/>',
  step:'<path d="M5 5v14l10-7Z" fill="currentColor"/><path d="M19 5v14"/>',
  turnLeft:'<path d="M8 5 4 9l4 4M4 9h10a6 6 0 0 1 0 12"/>',
  turnRight:'<path d="m16 5 4 4-4 4m4-4H10a6 6 0 0 0 0 12"/>',
  paw:'<ellipse cx="4" cy="11" rx="1.8" ry="2.5"/><ellipse cx="20" cy="11" rx="1.8" ry="2.5"/><ellipse cx="9" cy="6" rx="2" ry="2.8"/><ellipse cx="15" cy="6" rx="2" ry="2.8"/><path d="M5 18C5 15 9 11 12 11S19 15 19 18C19 22 15 20 12 20S5 22 5 18Z"/>',
  sliders:'<path d="M4 7h5m5 0h6M4 17h9m5 0h2"/><circle cx="11" cy="7" r="2.5"/><circle cx="15" cy="17" r="2.5"/>',
  timer:'<circle cx="12" cy="14" r="8"/><path d="M10 2h4m-2 0v4m6 2 2-2M12 10v4l2 1"/>',
  settings:'<path d="m9 4 1-2h4l1 2 2 1 2-.4 2 3.5-1.6 2v3.8L21 16l-2 3.5-2-.5-2 1-1 2h-4l-1-2-2-1-2 .5L3 16l1.5-2v-4L3 8l2-3.5L7 5Z"/><circle cx="12" cy="12" r="3.3"/>',
  min:'<path d="M5 12h14"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',
  edit:'<path d="M4 16 16 4a2.8 2.8 0 0 1 4 4L8 20l-5 1Z M14 6l4 4"/>',
  sound:'<path d="M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14"/>',
  mute:'<path d="M3 9h4l5-5v16l-5-5H3zM16 10l5 5m0-5-5 5"/>',
  scene:'<rect x="3" y="3" width="18" height="18" rx="4"/><path d="m3 17 5-5 4 3 3-3 6 6"/><circle cx="14" cy="8" r="1.4"/>',
  cursor:'<path d="M4 3 21 10 14 13 11 20Z" fill="#ffcb54"/>',
  heart:'<path d="M12 20C6 16 2 13 2 8.5A5.5 5.5 0 0 1 12 5.5 5.5 5.5 0 0 1 22 8.5C22 13 18 16 12 20Z" fill="#ff998b"/>',
  check:'<path d="m5 12 4 4 10-10" stroke-width="3"/>',
  size:'<path d="M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6"/>',
  gap:'<path d="M3 5v14M21 5v14M7 12h10m-7-3-3 3 3 3m4-6 3 3-3 3"/>',
  speed:'<path d="M3 18a10 10 0 1 1 18 0H3Zm9-5 5-5"/><circle cx="12" cy="14" r="1"/>',
  tail:'<path d="M12 3q0 8-8 8 8 0 8 9 0-9 8-9-8 0-8-8Zm7 0v4m-2-2h4M4 16v5m-2-2.5h4"/>',
  refresh:'<path d="M4 4v6h6M4 10a8 8 0 1 1 1 7"/>',
  none:'<circle cx="12" cy="12" r="8"/><path d="m6 6 12 12"/>',
  mouse:'<rect x="5" y="2" width="14" height="20" rx="7"/><path d="M12 6v4"/>',
  play:'<path d="M7 4v16l13-8Z" fill="currentColor"/>',
  pause:'<path d="M8 5v14m8-14v14" stroke-width="4"/>',
  plus:'<path d="M5 12h14M12 5v14"/>'
}
function icon(id,size=20) {
  return '<svg aria-hidden="true" viewBox="0 0 24 24" width="'+size+'" height="'+size+'" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+icons[id]+'</svg>'
}
function toy(c,name,id,outfit) {
  const {path:p,oval:o,group:g}=Art.pen(c)
  g(26,26,-.2,()=>{
    if(name==='yarn'){
      p('M-23 10 Q-16 21 -4 11',null,'#d5981f',2.6)
      Art.symbol(c,'yarn',2,-1,.82)
    }else if(name==='pat'){
      Art.symbol(c,'hand',1,4,.77,-.15)
      p('M-17 -16 l-4 -5 M-9 -19 l1 -5 M-20 -7 l-5 -1',null,'#e48b28',2.6)
    }else if(name==='roll'){
      g(0,0,2.76,()=>Art.draw(c,id,0,0,35,{outfit},true))
      p('M-19 3 A20 20 0 0 1 11 -17 M4 -17 h7 v-6 M19 0 A20 20 0 0 1 -11 16 M-4 16 h-7 v6',null,'#8c67c9',2.8)
    }else if(name==='sleep'){
      p('M-3 -20 A20 20 0 1 0 19 6 Q-7 13 -3 -20','#ffcf55','#9e6732',2)
      p('M6 -6 h6 l-6 6 h6 M15 -16 h8 l-8 8 h8',null,'#65528e',2.5)
      o(-14,4,2,2,'#ffec9e')
    }else if(name==='fish'){
      Art.symbol(c,name,0,0,.88,-.21)
      o(-13,-16,3,3,'#8cddf0','#4996a6',1.6);o(-4,-19,2,2,'#7adaec')
    }else if(name==='love'){
      Art.symbol(c,'heart',-4,3,1.3)
      Art.symbol(c,'heart',16,-11,.65,.6)
    }
  })
}
function shirtIcon(c,id){
  const {path:p,oval:o,group:g,gradient}=Art.pen(c)
  if(id==='lilac'){
    g(32,31,0,()=>{
      p('M-12 -17Q-23 -22 -28 -6L-18 -1 -12 -5 -12 0 -24 20Q0 31 24 20L12 0 12 -5 18 -1 28 -6Q23 -22 12 -17Z','#fff6e8','#865e77',2)
      p('M-11 -18Q0 -10 11 -18L14 0 24 20Q0 31 -24 20L-14 0Z',gradient(0,-19,0,23,'#dab6ce','#a07aa9'),'#865e77',2)
      for(const side of [-1,1]){
        o(side*5,-7,7,5,'#fbdeef','#865e77',1.6,side*.28)
        p('M'+(side*6)+' 3l'+(side*5)+' 17',null,'#e9cde2',2)
      }
      o(0,-6,3,3,'#fff5e5')
    })
    return
  }
  const shape='M-9 -21 Q-11 -21 -22 -16 L-30 -5 -20 1 -16 -3 -17 20 Q0 24 17 20 L16 -3 20 1 30 -5 22 -16 Q12 -21 9 -21 Q0 -11 -9 -21Z'
  const [a,b,border]={
    sailor:['#82c8ff','#4981df','#3b527d'],bee:['#ffe876','#ffbb2c','#73442b'],
    berry:['#ff98a9','#f84e71','#b14453'],garden:['#b3ebc7','#51bf9c','#387d66'],
    star:['#c4afff','#8764de','#5e4992']
  }[id]
  g(32,32,-.09,()=>{
    p(shape,gradient(0,-18,0,21,a,b))
    c.save();c.clip(new Path2D(shape))
    if(id==='sailor'||id==='bee'){
      for(let y=-7;y<23;y+=12)p('M-32 '+y+'q30 6 64 0',null,id==='sailor'?'#fff9eb':'#674235',5.8)
    }
    if(id==='sailor'){
      p('M-15 -20L0 -4 15 -20Z','#3864ac','#fef7ef',2)
      p('M-7 -8L0 -5 7 -8 6 0 0 -3 -6 0Z','#ff5651','#ab373c',1)
    }
    if(id==='berry'){
      for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)o(i*10,4+j*10,1.6,2.6,'#ffffc7',null,0,.28*i)
      for(let i=-2;i<=2;i++)o(6*i,-14-Math.abs(i*2),4,6,'#fff8f0')
    }
    if(id==='garden'){
      for(let x=-2;x<=2;x++){
        p('M'+x*10+' -24v55',null,'#e7ffdf70',4)
        p('M-30 '+x*10+'h60',null,'#e7ffdf70',4)
      }
      for(const side of [-1,1]){
        p('M'+side*12+' -20 l'+(-side*3)+' 19',null,'#ffdf87',5)
        o(9*side,-1,2.5,2.5,'#fffbd4',border,1.1)
      }
      p('M-7 5h14v7l-7 3-7-3Z','#8ae5b8',border,1.4)
    }
    if(id==='star')for(const [x,y] of [[-9,-7],[-6,11],[6,3],[15,15],[18,-12],[-22,-10]])Art.symbol(c,'star',x,y,.37,.41)
    p('M-19 17 Q0 21 19 17',null,'#fff8e1',2.6)
    c.restore()
    p(shape,null,border,1.9)
    p('M-10 -20 Q0 -5 10 -20',null,border,1.6)
  })
}
