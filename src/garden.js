'use strict'
// The main display shares its renderer with the pet. Allocate small, local
// canvases only for the plants, bridges, wings and short-lived showers.
const GardenSurface=(()=>{
  const host=document.querySelector('#sprouts')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const beds=new Map(),flights=new Map(),showers=new Set()
  let frame=null,request=0,previous=0
  const position=(node,x,y)=>{node.style.transform='translate('+x+'px,'+y+'px)'}
  const size=(node,w,h)=>{node.style.width=w+'px';node.style.height=h+'px'}
  function tile(x,y,w,h,parent=host){
    const canvas=document.createElement('canvas')
    const scale=frame.eco?1:Math.min(devicePixelRatio,1.5)
    canvas.width=Math.ceil(w*scale);canvas.height=Math.ceil(h*scale)
    position(canvas,x,y);size(canvas,w,h)
    parent.append(canvas)
    const c=canvas.getContext('2d')
    c.scale(canvas.width/w,canvas.height/h)
    return {canvas,c,x,y,w,h}
  }
  function prune(items,active){
    for(const [id,item] of items)if(!active.has(id)){
      item.canvas.remove();items.delete(id)
    }
  }
  function flowers(id,model,x,y,w,h,order){
    let bed=beds.get(id)
    if(!bed||bed.w!==w||bed.h!==h||bed.eco!==frame.eco){
      bed?.canvas.remove()
      bed=tile(x,y,w,h)
      bed.eco=frame.eco
      beds.set(id,bed)
    }
    position(bed.canvas,x,y)
    bed.canvas.style.zIndex=order
    // Moving a mature plant on an unclipped window only needs a translation.
    const geometry=model.line?[model.line[2]-model.line[0],model.line[3]-model.line[1]]:
      [model.down,model.height,model.width,model.x-x,model.slots,model.count,model.seeds.map(px=>px-x)]
    const key=JSON.stringify([model.born,model.plant,frame.density,geometry,reduced.matches,
      model.blockers.map(b=>[b.x-x,b.y-y,b.width,b.height])])
    bed.dirty||=key!==bed.key
    bed.key=key;bed.x=x;bed.y=y;bed.model=model
  }
  function flight(p,i){
    const seed=p.seeds[Math.floor((p.seeds.length-1)/2)]
    const x=Math.max(0,Math.min(frame.area.width-208,seed-82))
    const y=Math.max(0,p.root+(p.down?5:-89))
    const key=JSON.stringify([p.width,p.blockers.map(b=>[b.x-x,b.y-y,b.width,b.height]),frame.eco,reduced.matches,i])
    let f=flights.get(p.id)
    if(f&&f.key===key){position(f.canvas,x,y);return}
    f?.canvas.remove()
    const box=document.createElement('div')
    position(box,x,y);size(box,208,88);box.className='flight'
    host.append(box)
    flights.set(p.id,{canvas:box,key})
    let parent=box
    for(const b of p.blockers){
      if(b.x>x+208||b.x+b.width<x||b.y>y+88||b.y+b.height<y)continue
      const mask=document.createElement('div')
      const a=b.x-x,t=b.y-y,r=a+b.width,d=t+b.height
      mask.style.clipPath='polygon(evenodd,0 0,208px 0,208px 88px,0 88px,0 0,'+
        a+'px '+t+'px,'+r+'px '+t+'px,'+r+'px '+d+'px,'+a+'px '+d+'px,'+a+'px '+t+'px,0 0)'
      size(mask,208,88);parent.append(mask);parent=mask
    }
    const body=document.createElement('div')
    size(body,36,32);parent.append(body)
    const {c,canvas}=tile(0,0,36,32,body)
    canvas.className='wings'
    Flora.butterfly(c,18,17,0,.98,i%2)
    position(body,80,24)
    if(reduced.matches)return
    // Move the small wing sprite on the compositor, never the plant layer.
    const path=Array.from({length:49},(_,j)=>{
      const a=j*Math.PI/24+i*.8
      const dx=86+Math.min(78,p.width*.23)*Math.sin(a)
      const dy=28+15*Math.cos(2*a)+7*Math.sin(3*a)
      return {transform:'translate('+dx+'px,'+dy+'px) rotate('+(17*Math.cos(a))+'deg)'}
    })
    body.animate(path,{duration:6900+i*720,iterations:frame.eco?1:Infinity,fill:'forwards'})
    canvas.animate([{transform:'scaleX(1)'},{transform:'scaleX(.38)'},{transform:'scaleX(1)'}],
      {duration:frame.eco?460:315,iterations:frame.eco?15:Infinity,easing:'ease-in-out'})
    box.animate([{opacity:0},{opacity:1}],{duration:520})
  }
  function shower(b,now){
    const x=b.seeds[0]-42,y=b.y-27
    const drop=tile(x,y,b.seeds.at(-1)-x+178,252)
    drop.canvas.className='fall'
    drop.data={...b,at:now}
    showers.add(drop)
  }
  function paint(time){
    request=0
    if(!frame)return
    if(time-previous<(frame.eco?39:15)){
      request=requestAnimationFrame(paint)
      return
    }
    previous=time
    const now=Date.now()
    let more=false
    for(const bed of beds.values()){
      if(!bed.dirty)continue
      const {c,x,y,w,h,model}=bed
      c.clearRect(0,0,w,h);c.save();c.translate(-x,-y)
      const shape=model.line?{plots:[],links:[model]}:{plots:[model],links:[]}
      const age=now-model.born
      Flora.draw(c,{...shape,density:frame.density},now,Math.min(1.85,age/1000),reduced.matches)
      c.restore()
      bed.dirty=!reduced.matches&&age<1850
      more||=bed.dirty
    }
    for(const drop of showers){
      const {data,c,x,y,w,h}=drop
      if(now-data.at>=3000||reduced.matches){drop.canvas.remove();showers.delete(drop);continue}
      c.clearRect(0,0,w,h);c.save();c.translate(-x,-y)
      Flora.petals(c,[data],now);c.restore()
      more=true
    }
    if(more)request=requestAnimationFrame(paint)
  }
  function show(data){
    frame=data
    cancelAnimationFrame(request);request=0
    if(!data){
      beds.clear();flights.clear();showers.clear();host.replaceChildren()
      return
    }
    const {area,plots,links}=frame
    position(host,area.x,area.y);size(host,area.width,area.height)
    const visible=new Set(),wings=new Set()
    for(const [i,p] of plots.entries()){
      const left=p.slots[0]===0?p.x:p.seeds[0]
      const right=p.slots.at(-1)===p.count-1?p.x+p.width:p.seeds.at(-1)
      const x=left-44,y=p.root-(p.down?15:55)
      visible.add(p.id)
      flowers(p.id,p,x,y,right-x+46,p.down?150:190,-i)
      if(frame.butterflies&&i<(frame.eco?1:3)){wings.add(p.id);flight(p,i)}
    }
    for(const b of links){
      const [x,y,u,v]=b.line
      visible.add(b.key)
      flowers(b.key,b,Math.min(x,u)-29,Math.min(y,v)-31,Math.abs(u-x)+90,Math.abs(v-y)+90,1)
    }
    prune(beds,visible);prune(flights,wings)
    if(!reduced.matches)for(const b of frame.falls)shower(b,Date.now())
    previous=-Infinity
    paint(performance.now())
  }
  reduced.onchange=()=>{if(frame)show({...frame,falls:[]})}
  window.paw.on('gardenFrame',show)
  return {get frame(){return frame},get bursts(){return showers.size},get busy(){return !!request}}
})()
