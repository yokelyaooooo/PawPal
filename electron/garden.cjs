'use strict'
const {app,BrowserWindow,screen,powerMonitor,ipcMain,shell}=require('electron')
const {spawn}=require('node:child_process')
const fs=require('node:fs')
const path=require('node:path')
const readline=require('node:readline')
const {Garden,day,fresh,visit}=require('./growth.cjs')
const album=require('./album.cjs')

module.exports=function({panel,overlay,webPreferences,settings,send,test,canVisit,petVisible=()=>false}){
  const root=path.resolve(__dirname,'..'),mac=process.platform==='darwin'
  const tool=path.join(app.isPackaged?process.resourcesPath:path.join(root,'.generated'),mac?'PawInput':'PawInput.exe')
  const folder=path.join(app.getPath('userData'),'WindowGarden')
  const file=path.join(app.getPath('userData'),'garden.json')
  const fixture=test&&path.join(test,'garden-fixture.json')
  const layers=new Map(),garden=new Garden()
  let journal={pending:[]},lastDisk='',lastInfo='',lastVisit='',info={},running=false,paused=false
  let proc,waiting=0,retry=0,interval,loaded=false,job,serial=0,lastGeometry='',fastUntil=0
  let previous='',idle=false
  try{
    const j=JSON.parse(fs.readFileSync(file,'utf8'))
    if(j.today?.counts&&Array.isArray(j.pending)&&j.pending.every(p=>p?.counts&&typeof p.date==='string'))journal=j
  }catch{}
  function report(message){send(panel,'message',message)}
  function persist(){
    const json=JSON.stringify(journal)
    if(json===lastDisk)return
    try{
      fs.writeFileSync(file+'.tmp',json,{mode:0o600})
      fs.renameSync(file+'.tmp',file)
      lastDisk=json
    }catch{report('花园记录保存失败，请检查目录权限')}
  }
  function rollover(now){
    const date=day(now),g=settings().garden
    if(journal.today?.date!==date){
      const prev=journal.today
      if(prev&&g.daily&&Object.keys(prev.counts).length)journal.pending.push(prev)
      journal.today=fresh(date)
      previous=''
    }
    const {pet,outfits}=settings()
    Object.assign(journal.today,{pet,outfit:outfits[pet]})
    if(g.daily&&journal.pending.length&&!job)request(journal.pending[0],false)
  }
  function request(data,manual){
    if(!loaded||job||!data||!Object.keys(data.counts).length||!/^\d{4}-\d\d-\d\d$/.test(data.date))return false
    job={id:++serial,date:data.date,manual,at:Date.now()}
    send(panel,'gardenCard',{id:job.id,data})
    return true
  }
  ipcMain.handle('gardenCard',async(e,id,bytes)=>{
    if(e.sender!==panel.webContents||!job||job.id!==id)return
    const task=job
    try{
      if(!(bytes instanceof Uint8Array)||bytes.length<33||bytes.length>10*1024*1024)throw Error()
      const buf=Buffer.from(bytes)
      if(!album.validCard(buf))throw Error()
      await fs.promises.mkdir(folder,{recursive:true})
      const name=path.join(folder,task.date+'.png')
      await fs.promises.writeFile(name+'.tmp',buf)
      await fs.promises.rename(name+'.tmp',name)
      if(!task.manual){
        journal.pending=journal.pending.filter(item=>item.date!==task.date)
        persist()
      }else report('今日明信片已保存到花园相册')
      job=null
    }catch{
      report('明信片生成失败，请检查存储空间')
      if(task.manual)job=null
    }
  })
  ipcMain.handle('garden',async(e,cmd,date)=>{
    if(e.sender!==panel.webContents)return
    if(cmd==='dates')return album.dates(folder)
    if(cmd==='read')return album.read(folder,date)
    if(cmd==='open'){
      try{
        await fs.promises.mkdir(folder,{recursive:true})
        if(!test&&await shell.openPath(folder))throw Error()
        return true
      }catch{return false}
    }else if(cmd==='save'){
      if(!request(journal.today,true))report(job?'正在绘制明信片':'今天还没有植物，先开启花园吧')
    }else if(cmd==='shuffle'&&settings().garden.mode==='random'){
      garden.shuffle(settings().garden)
      previous=''
    }else if(cmd==='info')return info
  })
  panel.webContents.on('did-finish-load',()=>{loaded=true;lastInfo='';job=null})
  function publish(state){
    info={...state,today:test||journal.today?.date===day(Date.now())?journal.today:null}
    const key=JSON.stringify(info)
    if(key!==lastInfo){lastInfo=key;send(panel,'gardenInfo',info)}
  }
  function target(spot){
    const key=JSON.stringify(spot)
    if(key!==lastVisit){lastVisit=key;send(overlay,'gardenVisit',spot)}
  }
  function detach(id){
    const layer=layers.get(id)
    if(!layer)return
    clearTimeout(layer.hide)
    layers.delete(id)
    if(!layer.shared){layer.win.destroy();return}
    send(overlay,'gardenFrame',null)
    if(!petVisible()&&!overlay.isDestroyed())overlay.hide()
  }
  function draw(display,frame,shared){
    const {id,bounds}=display
    let layer=layers.get(id)
    if(!layer&&!frame.plots.length&&!frame.falls.length)return
    if(!layer){
      if(shared){
        // The cursor surface already covers the screen. Reuse it even when
        // follow is paused. The pet and the garden have independent lifetimes.
        const screenBounds=display.screen
        overlay.setBounds({...screenBounds,height:screenBounds.height-1},false)
        overlay.setIgnoreMouseEvents(true)
        layer={win:overlay,ready:true,shared:true}
        layers.set(id,layer)
      }else{
        const win=new BrowserWindow({...bounds,show:false,frame:false,transparent:true,backgroundColor:'#00000000',
          hasShadow:false,skipTaskbar:true,focusable:false,fullscreenable:false,resizable:false,
          type:mac?'panel':undefined,webPreferences:{...webPreferences,backgroundThrottling:false}})
        win.setIgnoreMouseEvents(true)
        win.setAlwaysOnTop(true,'floating')
        if(mac)win.setVisibleOnAllWorkspaces(true,{visibleOnFullScreen:true,skipTransformProcessType:true})
        layer={win}
        layers.set(id,layer)
        win.webContents.on('did-finish-load',()=>{layer.ready=true;layer.key='';previous=''})
        win.on('closed',()=>{clearTimeout(layer.hide);if(layers.get(id)===layer){layers.delete(id);previous=''}})
        win.webContents.on('render-process-gone',()=>win.destroy())
        win.loadFile(path.join(root,'src/garden.html'))
      }
    }
    if(!layer.ready)return
    frame.area={x:shared?bounds.x-display.screen.x:0,y:shared?bounds.y-display.screen.y:0,width:bounds.width,height:bounds.height}
    const key=JSON.stringify(frame)
    if(key===layer.key)return
    layer.key=key
    send(layer.win,'gardenFrame',frame)
    if(frame.plots.length||frame.falls.length){
      clearTimeout(layer.hide);layer.hide=null
      if(!test&&!layer.win.isVisible())layer.win.showInactive()
    }
    if(!frame.plots.length&&!layer.hide)layer.hide=setTimeout(()=>detach(id),3300)
  }
  function clear(){
    target(null)
    previous=''
    for(const id of layers.keys())detach(id)
    garden.last.clear()
  }
  function update(line){
    const fixtureData=test?JSON.parse(line):null
    const now=fixtureData?.now||Date.now(),g=settings().garden
    rollover(now)
    const block=panel.isVisible()&&!panel.isMinimized()&&panel.isFocused()?panel.getBounds():null
    const seconds=fixtureData?.idle??powerMonitor.getSystemIdleTime()
    idle=seconds>=g.idle
    const visiting=idle&&g.visits&&settings().enabled&&(test||canVisit())
    const area=visiting?overlay.getBounds():null
    const key=line+JSON.stringify([block,idle,area])
    if(previous===key)return
    previous=key
    const data=fixtureData||JSON.parse(line)
    data.idle=seconds
    if(line!==lastGeometry){
      lastGeometry=line;fastUntil=Date.now()+510
      if(!test){clearTimeout(interval);interval=setTimeout(poll,g.eco?66:33)}
    }
    const displays=screen.getAllDisplays().map(d=>({id:d.id,screen:d.bounds,bounds:{...d.workArea,height:d.workArea.height-1}}))
    if(!mac&&!test)for(const w of data.windows){
      const {x,y,width,height}=w
      Object.assign(w,screen.screenToDipRect(null,{x,y,width,height}))
    }
    const frames=garden.step(data,displays,block,g,Date.now(),journal.today)
    for(const display of displays)draw(display,frames.get(display.id),displays.length===1)
    const monitor=area&&screen.getDisplayMatching(area).id
    const display=displays.find(d=>d.id===monitor)
    target(display&&visiting?
      visit(frames.get(display.id),display.bounds,area,settings().size):null)
    persist()
    publish({plots:[...frames.values()].reduce((n,f)=>n+f.plots.length,0)})
  }
  function disconnect(){
    const old=proc
    proc=null;waiting=0
    if(old){old.stdin.end();old.kill()}
  }
  function failed(child){
    if(child!==proc)return
    disconnect();clear();retry=Date.now()+5000
    publish({error:true})
  }
  function scan(){
    if(test){
      try{update(fs.readFileSync(fixture,'utf8'))}catch{publish({error:true})}
      return
    }
    if(Date.now()<retry)return
    if(!proc){
      const child=proc=spawn(tool,['--garden',String(process.pid)],{windowsHide:true,stdio:['pipe','pipe','ignore']})
      for(const stream of [child,child.stdin,child.stdout])stream.on('error',()=>failed(child))
      child.once('exit',()=>failed(child))
      readline.createInterface({input:child.stdout}).on('line',line=>{
        if(child!==proc)return
        waiting=0
        try{update(line)}catch{failed(child)}
      })
    }
    if(waiting){
      if(Date.now()-waiting>3500)failed(proc)
      return
    }
    waiting=Date.now()
    proc.stdin.write('scan\n')
  }
  function clock(){
    if(!settings().garden.enabled)return
    if(job&&Date.now()-job.at>60000)job=null
    if(!test){rollover(Date.now());persist()}
  }
  function poll(){
    if(!running)return
    scan()
    const eco=settings().garden.eco
    const delay=Date.now()<fastUntil?(eco?66:33):idle?(eco?1200:650):(eco?380:195)
    interval=setTimeout(poll,test?130:delay)
  }
  function pointerDown(){
    if(!running||test)return
    // Sample promptly at the start of a possible title-bar drag. Only a
    // geometry change sustains the higher rate.
    clearTimeout(interval)
    interval=setTimeout(poll,settings().garden.eco?75:42)
  }
  function sync(stop=false){
    paused=stop
    previous=''
    const enabled=settings().garden.enabled
    const should=enabled&&!paused
    if(!should){
      clearTimeout(interval);running=false;disconnect();clear()
      lastGeometry=''
      publish({paused:enabled})
    }else{
      if(!running){running=true;retry=0;clock()}
      clearTimeout(interval)
      poll()
    }
  }
  return {sync,clock,clear,pointerDown,sharing:()=>[...layers.values()].some(l=>l.shared),stop:()=>sync(true)}
}
