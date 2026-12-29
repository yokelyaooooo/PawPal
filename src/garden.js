'use strict'
const canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let frame,bursts=[],timer,dirty=[]
function paint(){
  clearTimeout(timer)
  const now=Date.now(),calm=reduced.matches
  const scale=Math.min(1.5,devicePixelRatio)
  if(canvas.width!==Math.round(innerWidth*scale)||canvas.height!==Math.round(innerHeight*scale)){
    canvas.width=Math.round(innerWidth*scale);canvas.height=Math.round(innerHeight*scale)
    ctx.scale(scale,scale)
  }
  // Only erase the bands touched on the previous frame, including old
  // window positions. Keep an idle 4K desktop out of the repaint loop.
  for(const [top,height] of dirty)ctx.clearRect(0,top,innerWidth,height)
  dirty=frame.plots.map(p=>[p.root-91,216])
  for(const {line:[,y,,v]} of frame.links)dirty.push([Math.min(y,v)-40,Math.abs(y-v)+94])
  Flora.draw(ctx,frame,now,now/1000,calm)
  bursts=bursts.filter(b=>now-b.at<3000&&!calm)
  for(const b of bursts)dirty.push([b.y-21,232])
  Flora.petals(ctx,bursts,now)
  if(!calm&&(frame.plots.length||bursts.length)){
    const moving=bursts.length||frame.butterflies||[...frame.plots,...frame.links].some(p=>now-p.born<1800)
    timer=setTimeout(paint,moving?37:100)
  }
}
reduced.onchange=()=>{if(frame)paint()}
window.paw.on('gardenFrame',value=>{
  frame=value
  for(const fall of frame.falls)bursts.push({...fall,at:Date.now()})
  paint()
})
