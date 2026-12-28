'use strict'
const canvas=document.querySelector('canvas')
const ctx=canvas.getContext('2d')
let state
function paint(){
  if(!state)return
  const pixels=Math.round(64*devicePixelRatio)
  if(canvas.width!==pixels||canvas.height!==pixels)canvas.width=canvas.height=pixels
  ctx.setTransform(pixels/64,0,0,pixels/64,0,0)
  ctx.clearRect(0,0,64,64)
  Play.draw(ctx,32,31,1,state)
}
window.paw.on('toy',v=>{state=v;paint()})
window.addEventListener('resize',paint)
canvas.onpointerdown=e=>{
  if(e.button===0){
    canvas.setPointerCapture(e.pointerId)
    window.paw.toy('grab')
  }
}
canvas.onlostpointercapture=()=>window.paw.toy('release')
canvas.onpointerup=e=>{if(e.button===0)window.paw.toy('release')}
canvas.oncontextmenu=e=>{e.preventDefault();window.paw.toy('dismiss')}
