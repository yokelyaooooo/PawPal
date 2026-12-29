'use strict'
function setupGardenAlbum(resume){
  const dialog=$('#gardenAlbum'),image=$('#albumImage'),empty=$('#albumEmpty')
  const earlier=$('#albumEarlier'),later=$('#albumLater'),date=$('#albumDate'),note=$('#albumNote')
  const copy=$('#albumCopy'),save=$('#albumSave')
  const mod=api.platform==='darwin'?'⌘':'Ctrl +'
  copy.title='复制到剪贴板 · '+mod+' C'
  save.title='另存为 PNG · '+mod+' S'
  $('#saveGarden').title='保存今日明信片 · '+mod+' S'
  let bytes=null,revision=0,busy=false
  function controls(){
    copy.disabled=save.disabled=busy||!bytes
    earlier.disabled=busy||date.selectedIndex>=date.length-1
    later.disabled=busy||date.selectedIndex<=0
    date.disabled=busy
    $('#gardenAlbum .cancel').disabled=busy
  }
  function placeholder(title,text=''){
    image.hidden=true;empty.hidden=false
    $('#albumEmpty strong').textContent=title
    $('#albumEmpty p').textContent=text
    const c=$('#albumEmpty canvas').getContext('2d')
    c.clearRect(0,0,320,196)
    c.save();c.scale(2,2);c.translate(80,55);c.rotate(-.10)
    const {path:p,oval:o}=Art.pen(c)
    o(0,34,47,4,'#6f543914')
    p('M-40 -10L-5 -37Q0 -41 5 -37L40 -10V28H-40Z','#e9ae64')
    Flora.flower(c,'sakura',-10,5,1.25,.2,-.42)
    Flora.flower(c,'daisy',9,-1,1.12,.3,.32)
    Flora.flower(c,'lavender',-6,-1,1.21,.5,.12)
    p('M-40 -10L0 10L40 -10V25Q40 30 35 30H-35Q-40 30 -40 25Z','#ffcb73')
    p('M-39 28L-4 1Q0 -2 4 1L39 28Q38 30 35 30H-35Q-39 30 -39 28','#ffe09a')
    Art.symbol(c,'heart',0,8,.65,0)
    c.restore()
  }
  async function read(){
    const id=++revision
    bytes=null;note.textContent=''
    controls()
    const selected=date.value
    try{
      const data=await api.garden('read',selected)
      if(id!==revision)return
      if(!data)throw Error()
      const bitmap=await createImageBitmap(new Blob([data],{type:'image/png'}))
      try{
        if(id!==revision)return
        image.width=1120;image.height=700
        const c=image.getContext('2d')
        c.imageSmoothingQuality='high'
        c.drawImage(bitmap,0,0,1120,700)
      }finally{bitmap.close()}
      image.setAttribute('aria-label',selected+' 花园明信片')
      bytes=data;empty.hidden=true;image.hidden=false
    }catch{
      if(id===revision)placeholder('这张明信片暂时打不开','文件可能已移动或损坏，可以切换日期查看其他明信片。')
    }
    if(id===revision)controls()
  }
  async function open(){
    if(dialog.open)return
    const id=++revision
    date.replaceChildren();note.textContent='';$('.albumDates').hidden=true
    placeholder('正在整理明信片…')
    controls()
    dialog.showModal()
    try{
      const days=await api.garden('dates')
      if(!dialog.open||revision!==id)return
      if(!days)throw Error()
      if(!days.length)return placeholder('等第一封花园来信','有植物后点「保存今日」，就能在这里看到明信片。')
      date.replaceChildren(...days.map(s=>new Option(s.replaceAll('-',' / '),s)))
      $('.albumDates').hidden=false
      await read()
    }catch{if(id===revision)placeholder('暂时无法打开相册','请检查花园相册文件夹的访问权限。')}
  }
  function move(delta){
    const i=date.selectedIndex+delta
    if(busy||i<0||i>=date.length)return
    date.selectedIndex=i
    read()
  }
  async function output(kind){
    if(!bytes||busy)return
    busy=true;controls()
    note.textContent=kind==='copy'?'正在复制…':'正在保存…'
    try{
      const result=await api.picture(kind,bytes)
      note.textContent=({cancel:'',copied:'已复制到剪贴板',saved:'图片已保存',extension:'请保留 .png 后缀'})[result]??'操作未完成，请重试'
    }catch{note.textContent='操作未完成，请重试'}
    finally{busy=false;controls()}
  }
  $('#album').onclick=open
  $('#albumFolder').onclick=async()=>{
    if(await api.garden('open')===false)note.textContent='无法打开文件夹'
  }
  date.onchange=read
  earlier.onclick=()=>move(1);later.onclick=()=>move(-1)
  copy.onclick=()=>output('copy');save.onclick=()=>output('save')
  dialog.addEventListener('keydown',e=>{
    if(e.altKey||e.shiftKey)return
    if(api.platform==='darwin'?e.metaKey:e.ctrlKey){
      if(!['KeyC','KeyS'].includes(e.code))return
      e.preventDefault()
      if(!e.repeat)output(e.code==='KeyC'?'copy':'save')
    }else if(e.target!==date&&['ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault()
      move(e.key==='ArrowLeft'?1:-1)
    }
  })
  dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault()})
  dialog.addEventListener('close',()=>{
    revision++;bytes=null;image.width=image.height=1;date.replaceChildren()
    resume()
  })
}
