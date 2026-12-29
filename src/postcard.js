'use strict'
const views=['晴日花田','落日山丘','星月草原','浅灰摄影棚','樱花海岸','初雪木屋']

// Freeze the pose, then re-render the animal separately from the playground.
// Fit by actual alpha so ears, paws and coats stay inside both paper formats.
function renderMoment(c,frame,x,y,size,sticker,full=false){
  const {id,f,tap,ball}=frame,scale=size/220
  const mark=f.target
  const spot=mark&&{x:x+Paw.clamp(mark.x,-142,142)*scale,y:y+Paw.clamp(mark.y,-131,130)*scale}
  if(tap&&spot&&f.phase<.68){
    c.save();c.globalAlpha=1-Rig.smooth(f.phase,.51,.68)
    PointerArt.draw(c,tap.type,spot.x,spot.y,Math.min(43,tap.diameter)*scale,tap.color,f.t,f.pose.tap.pin)
    c.restore()
  }
  Art.draw(c,id,x,y,size,{...f,renderSize:size,print:full,sticker})
  if(tap?.impact&&spot){
    c.save();c.translate(spot.x,spot.y);c.scale(scale,scale)
    PointerArt.feedback(c,{x:0,y:0},f.phase,220,tap.color);c.restore()
  }
  if(ball&&!f.drag){
    const bx=x+Paw.clamp(ball.x,-142,142)*scale,by=y+Paw.clamp(ball.y,-113,113)*scale
    Art.symbol(c,'yarn',bx,by,scale*ball.r/22,ball.turn)
  }
}
function printPet(canvas,frame,nickname,date,sticker,caption=true,preview=false){
  const {id,f,scene}=frame
  const sprite=document.createElement('canvas')
  const unit=preview?440:1100
  sprite.width=sprite.height=2*unit
  const ink=sprite.getContext('2d',{willReadFrequently:true})
  renderMoment(ink,frame,unit,unit,unit,sticker,!preview)
  const side=sprite.width
  const rgba=ink.getImageData(0,0,side,side).data
  let l=side,r=0,t=side,b=0
  for(let y=0;y<side;y++){
    for(let x=0,index=y*side*4+3;x<side;x++,index+=4){
      if(rgba[index]<4)continue
      if(x<l)l=x
      if(x>r)r=x
      if(y<t)t=y
      b=y
    }
  }
  if(l>=r||t>=b)throw Error('Empty pose')
  canvas.width=preview?800:1600;canvas.height=canvas.width*(sticker?1:.875)
  const c=canvas.getContext('2d')
  if(preview)c.scale(.5,.5)
  c.imageSmoothingQuality='high'
  const fit=(x,y,w,h)=>{
    const k=Math.min(w/(r-l+1),h/(b-t+1))
    c.drawImage(sprite,x-(l+r)*k/2,y-(t+b)*k/2,side*k,side*k)
  }
  if(sticker){fit(800,800,1450,1450);return}
  c.fillStyle='#fffdf6';c.fillRect(0,0,1600,1400)
  c.save()
  c.beginPath();c.roundRect(32,32,1536,1128,30);c.clip()
  c.translate(32,32);c.scale(2.4,2.4)
  landscape(c,scene)
  if(frame.ambient)atmosphere(c,scene,frame.time)
  c.restore()
  fit(800,628,1070,850)
  const {oval:o,path:p,group:g}=Art.pen(c)
  const day=[date.getFullYear(),date.getMonth()+1,date.getDate()].map(n=>String(n).padStart(2,'0')).join(' · ')
  c.textBaseline='middle'
  c.fillStyle='#332c30';c.font='900 68px Nunito,"Microsoft YaHei UI",sans-serif'
  c.fillText(caption?nickname:views[scene],73,caption?1248:1284,990)
  c.fillStyle='#7d6961';c.font='700 34px Nunito,"Microsoft YaHei UI",sans-serif'
  if(caption)c.fillText(views[scene]+'   /   '+day,77,1331)
  c.font='1000 66px Nunito,sans-serif';c.fillStyle='#30262f';c.fillText('PawPal',1104,1285)
  g(1453,1275,.16,()=>{
    const red='#c25948'
    c.setLineDash([6,7]);o(0,0,80,80,null,red,5);c.setLineDash([])
    o(0,0,68,68,null,red,3)
    g(0,-3,-.41,()=>{
      p('M-32 20Q-32 12 -18 1Q0 -15 17 1Q42 22 28 32Q21 38 3 32Q-12 31 -20 35Q-33 36 -32 20',red)
      for(const [x,y] of [[-34,-9],[-13,-29],[13,-29],[34,-9]])o(x,y,9.5,14,red,null,0,x*.015)
    })
  })
}
function setupPostcards(){
  const paper=$('#photo'),canvas=$('#print canvas'),message=$('#photoResult')
  for(const i of [4,0,1,2,5,3]){
    const el=button('#views',views[i],{view:i})
    const thumb=document.createElement('canvas')
    thumb.width=320;thumb.height=235
    const c=thumb.getContext('2d')
    c.scale(.5,.5);landscape(c,i)
    el.append(thumb,views[i])
    el.insertAdjacentHTML('beforeend','<i>'+icon('check',14)+'</i>')
    el.onclick=()=>{set({scene:i});$('#scenery').close()}
  }
  $('#change').onclick=()=>$('#scenery').showModal()
  let shots=[],frame,name,date,opening=false,saving=false,format='card',action='love'
  let animation=0,previewRequest=0,clip=[],playing=false,position=0,previous=0
  const seek=$('#seek'),age=$('#age'),pause=$('#loopPause')
  const context=canvas.getContext('2d')
  const newest=()=>shots.at(-1)
  const caption=()=>$('#caption').getAttribute('aria-checked')==='true'
  function drawStill(){
    cancelAnimationFrame(previewRequest)
    previewRequest=0
    printPet(canvas,frame,name,date,format==='sticker',caption(),true)
  }
  function select(index){
    const i=Paw.clamp(index,0,shots.length-1)
    seek.value=i
    frame=shots[i].frame
    $('#earlier').disabled=i===0
    $('#later').disabled=i===shots.length-1
    seek.style.setProperty('--fill',(shots.length>1?100*i/(shots.length-1):100)+'%')
    const when=i===shots.length-1?'快门时刻':((newest().at-shots[i].at)/1000).toFixed(2)+' 秒前'
    age.textContent=when
    seek.setAttribute('aria-valuetext',when+' · '+Paw.acts[frame.f.name])
    const near=$$('#frames button').sort((a,b)=>Math.abs(a.dataset.index-i)-Math.abs(b.dataset.index-i))[0]
    for(const el of $$('#frames button'))el.setAttribute('aria-pressed',el===near)
    message.textContent=''
    if(!previewRequest)previewRequest=requestAnimationFrame(drawStill)
  }
  function strip(){
    const last=shots.length-1
    $('#frames').replaceChildren()
    seek.max=last
    seek.disabled=last===0
    for(let j=0;j<Math.min(6,shots.length);j++){
      const index=Math.round(j*last/Math.min(5,last||1))
      const shot=shots[index],delta=(newest().at-shot.at)/1000
      const title=Paw.acts[shot.frame.f.name]+' · '+(delta?delta.toFixed(2)+' 秒前':'快门时刻')
      const el=button('#frames',title,{index})
      const thumb=document.createElement('canvas')
      thumb.width=202;thumb.height=134
      renderMoment(thumb.getContext('2d'),shot.frame,101,70,103,false)
      el.append(thumb)
      el.onclick=()=>select(index)
    }
    $('#rewind').classList.toggle('single',last===0)
  }
  seek.oninput=()=>select(+seek.value)
  $('#earlier').onclick=()=>select(+seek.value-1)
  $('#later').onclick=()=>select(+seek.value+1)
  $('#caption').onclick=()=>{
    $('#caption').setAttribute('aria-checked',!caption())
    message.textContent='';drawStill()
  }
  function stopAnimation(){
    cancelAnimationFrame(animation)
    playing=false;animation=0
  }
  function play(value){
    stopAnimation()
    playing=value
    pause.innerHTML=icon(playing?'pause':'play',17)
    pause.title=playing?'暂停预览':'继续预览'
    pause.setAttribute('aria-label',pause.title)
    previous=performance.now()
    if(value)animation=requestAnimationFrame(tick)
  }
  function tick(now){
    if(!playing||!paper.open)return
    const elapsed=now-previous
    if(elapsed>=Expressions.delay){
      const step=Math.floor(elapsed/Expressions.delay)
      previous+=step*Expressions.delay
      position=(position+step)%clip.length
      Expressions.draw(context,frame,clip[position],canvas.width)
    }
    animation=requestAnimationFrame(tick)
  }
  pause.onclick=()=>play(!playing)
  function chooseAction(id){
    action=id;clip=Expressions.cycle(action)
    position=id==='both'?12:22
    canvas.width=canvas.height=Expressions.size
    Expressions.draw(context,frame,clip[position],canvas.width)
    for(const b of $$('[data-emote]'))b.setAttribute('aria-pressed',b.dataset.emote===id)
    message.textContent=''
    play(!stage.calm)
  }
  function emotes(){
    const selection=[frame.id,frame.f.outfit.hood,frame.f.outfit.coat,!!frame.f.outfit.charm].join('-')
    if($('#expressions').dataset.selection===selection)return
    $('#expressions').replaceChildren()
    $('#expressions').dataset.selection=selection
    for(const [id,title] of Object.entries(Expressions.list)){
      const el=button('#expressions',title,{emote:id})
      const thumb=document.createElement('canvas')
      thumb.width=thumb.height=148
      Expressions.draw(thumb.getContext('2d'),frame,Expressions.cycle(id)[id==='both'?12:22],148)
      el.append(thumb,title)
      el.onclick=()=>chooseAction(id)
    }
  }
  function redraw(){
    const animated=format==='gif'
    cancelAnimationFrame(previewRequest);previewRequest=0
    stopAnimation()
    $('#print').classList.toggle('sticker',format!=='card')
    for(const el of $$('[data-print]'))el.setAttribute('aria-pressed',el.dataset.print===format)
    $('#dimensions').textContent=animated?'GIF · 384 × 384':format==='card'?'PNG · 1600 × 1400':'PNG · 1600 × 1600'
    $('#loops').hidden=pause.hidden=!animated
    $('#rewind').hidden=$('#copy').hidden=animated
    $('#captionRow').hidden=format!=='card'
    $('#stickerNote').hidden=format!=='sticker'
    $('#download span').textContent=animated?'保存 GIF':'保存图片'
    message.textContent=''
    if(animated){emotes();chooseAction(action)}
    else drawStill()
  }
  $('#snap').title='时光相机 · '+(api.platform==='darwin'?'⌘ S':'Ctrl + S')
  document.addEventListener('keydown',e=>{
    if(e.code!=='KeyS'||!(api.platform==='darwin'?e.metaKey:e.ctrlKey)||e.altKey||e.shiftKey||$('dialog[open]'))return
    e.preventDefault()
    if(e.repeat)return
    if($('#garden').hidden)$('#snap').click()
    else if($('#saveGarden').disabled)toast('今天还没有种植记录')
    else $('#saveGarden').click()
  })
  function release(){
    stage.frozen=false
    stopAnimation()
    cancelAnimationFrame(previewRequest)
    previewRequest=0;clip=[];shots=[];frame=null
    stage.moments.reset()
  }
  paper.addEventListener('close',release)
  $('#snap').onclick=async()=>{
    if(paper.open||opening||saving)return
    const outfit=settings.outfits[settings.pet]
    shots=stage.moments.take()
    frame=newest()?.frame
    if(!frame||frame.id!==settings.pet||frame.scene!==settings.scene||
        frame.f.outfit.hood!==outfit.hood||frame.f.outfit.coat!==outfit.coat||frame.f.outfit.charm!==outfit.charm)
      return toast('伙伴正在赶来，请稍后再拍')
    opening=true;stage.frozen=true
    name=settings.names[frame.id];date=new Date()
    try{
      await document.fonts.ready
      strip();select(shots.length-1);redraw()
      paper.showModal()
    }catch(e){release();toast('这张没有拍好，请再试一次');console.warn(e)}
    finally{opening=false}
  }
  for(const el of $$('[data-print]'))el.onclick=()=>{
    if(format===el.dataset.print||saving)return
    format=el.dataset.print
    redraw()
  }
  async function exportPicture(kind){
    if(saving)return
    saving=true
    const buttons=$$('#photo button,#photo input').filter(el=>!el.disabled)
    buttons.forEach(b=>b.disabled=true)
    const animated=format==='gif',resume=playing
    if(animated)stopAnimation()
    message.textContent=animated?'正在准备表情…':kind==='save'?'正在准备图片…':'正在复制…'
    try{
      let data
      if(animated){
        data=await Expressions.encode(frame,clip,p=>message.textContent='制作中 '+p+'%')
        message.textContent='正在保存…'
      }else{
        const output=document.createElement('canvas')
        printPet(output,frame,name,date,format==='sticker',caption())
        const blob=await new Promise(resolve=>output.toBlob(resolve,'image/png'))
        data=new Uint8Array(await blob.arrayBuffer())
      }
      const result=await api.picture(animated?'gif':kind,data)
      message.textContent=({cancel:'',copied:'已复制，可以直接粘贴了',saved:animated?'表情已保存':'图片已保存',extension:'请保留 .'+(animated?'gif':'png')+' 扩展名'})[result]??'操作未完成，请重试'
    }catch(e){message.textContent='导出失败，请重试';console.warn(e)}
    finally{
      saving=false
      buttons.forEach(b=>b.disabled=false)
      if(resume&&paper.open)play(true)
    }
  }
  paper.addEventListener('cancel',e=>{if(saving)e.preventDefault()})
  $('#copy').onclick=()=>exportPicture('copy')
  $('#download').onclick=()=>exportPicture('save')
}
