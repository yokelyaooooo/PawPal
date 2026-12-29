'use strict'
const {app,BrowserWindow,screen,powerMonitor,ipcMain,shell}=require('electron')
const {spawn}=require('node:child_process')
const fs=require('node:fs')
const path=require('node:path')
const readline=require('node:readline')
const {Garden,day,fresh,visit}=require('./growth.cjs')

module.exports=function({panel,overlay,webPreferences,settings,send,test,canVisit}){
  const root=path.resolve(__dirname,'..'),mac=process.platform==='darwin'
  const tool=path.join(app.isPackaged?process.resourcesPath:path.join(root,'.generated'),mac?'PawInput':'PawInput.exe')
  const folder=path.join(app.getPath('userData'),'WindowGarden')
  const file=path.join(app.getPath('userData'),'garden.json')
  const fixture=test&&path.join(test,'garden-fixture.json')
  const layers=new Map(),garden=new Garden()
  let journal={pending:[]},lastDisk='',lastInfo='',lastVisit='',info={},running=false,paused=false
  let proc,waiting=0,retry=0,interval,loaded=false,job,serial=0,lastGeometry='',fastUntil=0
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
      if(buf.readBigUInt64BE(0)!==0x89504e470d0a1a0an||buf.readUInt32BE(16)!==1600||buf.readUInt32BE(20)!==1000)throw Error()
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
  ipcMain.handle('garden',async(e,cmd)=>{
    if(e.sender!==panel.webContents)return
    if(cmd==='open'){
      try{
        await fs.promises.mkdir(folder,{recursive:true})
        if(!test&&await shell.openPath(folder))throw Error()
      }catch{report('无法打开花园相册')}
    }else if(cmd==='save'){
      if(!request(journal.today,true))report(job?'正在绘制明信片':'今天还没有植物，先开启花园吧')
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
  function draw(display,frame){
    const {id,bounds}=display
    let layer=layers.get(id)
    if(!layer&&!frame.plots.length&&!frame.falls.length)return
    if(!layer){
      const win=new BrowserWindow({...bounds,show:false,frame:false,transparent:true,backgroundColor:'#00000000',
        hasShadow:false,skipTaskbar:true,focusable:false,fullscreenable:false,resizable:false,
        type:mac?'panel':undefined,webPreferences:{...webPreferences,backgroundThrottling:false}})
      win.setIgnoreMouseEvents(true)
      win.setAlwaysOnTop(true,'floating')
      if(mac)win.setVisibleOnAllWorkspaces(true,{visibleOnFullScreen:true,skipTransformProcessType:true})
      layer={win}
      layers.set(id,layer)
      win.webContents.on('did-finish-load',()=>{layer.ready=true;layer.key=''})
      win.on('closed',()=>{clearTimeout(layer.hide);if(layers.get(id)===layer)layers.delete(id)})
      win.webContents.on('render-process-gone',()=>win.destroy())
      win.loadFile(path.join(root,'src/garden.html'))
    }
    if(!layer.ready)return
    const key=JSON.stringify(frame)
    if(key===layer.key)return
    layer.key=key
    send(layer.win,'gardenFrame',frame)
    if(frame.plots.length||frame.falls.length){
      clearTimeout(layer.hide);layer.hide=null
      if(!test&&!layer.win.isVisible())layer.win.showInactive()
    }
    if(!frame.plots.length&&!layer.hide)layer.hide=setTimeout(()=>layer.win.destroy(),3300)
  }
  function clear(){
    target(null)
    for(const l of layers.values())l.win.destroy()
    layers.clear()
    garden.last.clear()
  }
  function update(data){
    const now=data.now||Date.now(),g=settings().garden
    rollover(now)
    const displays=screen.getAllDisplays().map(d=>({id:d.id,bounds:{...d.workArea,height:d.workArea.height-1}}))
    if(!mac&&!test)for(const w of data.windows){
      const {x,y,width,height}=w
      Object.assign(w,screen.screenToDipRect(null,{x,y,width,height}))
    }
    const block=panel.isVisible()&&!panel.isMinimized()&&panel.isFocused()?panel.getBounds():null
    data.idle??=powerMonitor.getSystemIdleTime()
    const frames=garden.step(data,displays,block,g,Date.now(),journal.today)
    for(const display of displays)draw(display,frames.get(display.id))
    const area=overlay.getBounds()
    const monitor=screen.getDisplayMatching(area).id
    const display=displays.find(d=>d.id===monitor)
    target(display&&g.visits&&settings().enabled&&data.idle>=g.idle&&(test||canVisit())?
      visit(frames.get(display.id),display.bounds,area,settings().size):null)
    persist()
    publish({apps:[...new Set(data.windows.map(w=>w.app))].sort(),plots:[...frames.values()].reduce((n,f)=>n+f.plots.length,0)})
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
      try{update(JSON.parse(fs.readFileSync(fixture,'utf8')))}catch{publish({error:true})}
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
        try{
          const snapshot=JSON.parse(line)
          const geometry=JSON.stringify(snapshot.windows.map(w=>[w.id,w.x,w.y,w.width,w.height]))
          if(geometry!==lastGeometry){lastGeometry=geometry;fastUntil=Date.now()+700}
          update(snapshot)
        }catch{failed(child)}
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
    interval=setTimeout(poll,!test&&Date.now()<fastUntil?55:230)
  }
  function sync(stop=false){
    paused=stop
    const enabled=settings().garden.enabled
    const should=enabled&&!paused
    if(!should){
      clearTimeout(interval);running=false;disconnect();clear()
      lastGeometry=''
      publish({paused:enabled})
    }else if(!running){
      running=true;retry=0;clock();poll()
    }
  }
  return {sync,clock,clear,stop:()=>sync(true)}
}
