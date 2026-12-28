'use strict'
const path=require('node:path')
const {BrowserWindow,ipcMain,screen}=require('electron')
const Play=require('../src/play.js')
const {radius:r}=Play
const mac=process.platform==='darwin'
const now=()=>performance.now()

// Keep the desktop overlay permanently click-through. Only the small toy
// accepts clicks. Pointer capture stays with the picker until release.
module.exports=function install({panel,overlay,webPreferences,passThrough,canPlay,send,test}){
  let win,toy,timer,ready,area,owner,playing=false,serial=0,token=0,last,grabPoint
  function dismiss(){
    clearInterval(timer)
    playing=false;toy=owner=last=null;token=0
    if(win&&!win.isDestroyed())win.destroy()
    win=null
    send(panel,'play',null)
  }
  function open(){
    ready=false
    const view=win=new BrowserWindow({
      width:2*r,height:2*r,frame:false,transparent:true,hasShadow:false,
      backgroundColor:'#00000000',resizable:false,focusable:false,skipTaskbar:true,
      show:false,fullscreenable:false,alwaysOnTop:true,type:mac?'panel':undefined,
      webPreferences:{...webPreferences,backgroundThrottling:false}
    })
    // Windows can impose a minimum track size on a frameless window at
    // fractional DPI. Keep the artwork square and centred in client bounds.
    view.setIgnoreMouseEvents(true)
    view.setMinimumSize(1,1)
    view.setSize(2*r,2*r)
    view.setAlwaysOnTop(true,'screen-saver',1)
    if(mac)view.setVisibleOnAllWorkspaces(true,{visibleOnFullScreen:true,skipTransformProcessType:true})
    view.webContents.once('did-finish-load',()=>{
      if(view!==win||!toy)return
      ready=true;last=null;paint(now())
      if(!test)view.showInactive()
    })
    view.webContents.once('render-process-gone',()=>{if(view===win)dismiss()})
    view.on('closed',()=>{if(view===win){win=null;dismiss()}})
    view.loadFile(path.resolve(__dirname,'../src/toy.html')).catch(()=>{if(view===win)dismiss()})
  }
  function paint(t){
    if(!ready)return
    const x=Math.round(toy.x),y=Math.round(toy.y)
    if(!last||x!==last.x||y!==last.y){
      const {width,height}=win.getBounds()
      win.setPosition(x-Math.round(width/2),y-Math.round(height/2),false)
      last={x,y}
    }
    send(win,'toy',toy.state(t))
  }
  function hold(p,t){
    area=screen.getDisplayNearestPoint(p).workArea
    toy.follow({x:Math.max(area.x+r,Math.min(area.x+area.width-r,p.x)),
      y:Math.max(area.y+r,Math.min(area.y+area.height-r,p.y))},t)
  }
  function tick(){
    if(!toy)return
    const t=now()
    if(toy.held){
      if(t-toy.at>60000)return dismiss()
      hold(screen.getCursorScreenPoint(),t)
    }else{
      toy.step(area,t)
      if(playing&&toy.rest!==null&&t-toy.rest>100&&toy.taps<2&&!token)token=++serial
      if(toy.rest!==null&&((toy.taps>=2&&t-toy.rest>550)||t-toy.rest>2600)){
        playing=false;token=0;clearInterval(timer)
      }
    }
    paint(t)
  }
  function start(){
    playing=true;token=0;last=null
    clearInterval(timer);timer=setInterval(tick,16)
    paint(now())
  }
  function choose(kind,drag){
    if(!Object.hasOwn(Play.types,kind)||typeof kind!=='string')return
    const reason=canPlay()
    if(reason){send(panel,'message',reason);return}
    if(!win)open()
    const p=screen.getCursorScreenPoint(),t=now()
    area=screen.getDisplayNearestPoint(p).workArea
    owner=drag?panel:null
    win.setIgnoreMouseEvents(drag||passThrough())
    if(!drag){
      // Toss towards the roomier side of the panel, even on a small display.
      const b=panel.getBounds()
      const side=b.x-area.x>area.x+area.width-b.x-b.width?-1:1
      p.x=side<0?Math.max(area.x+90,b.x-88):Math.min(area.x+area.width-90,b.x+b.width+88)
      p.y=area.y+area.height*.42
      toy=new Play.Toy(kind,p,t)
      toy.release(t)
      toy.vx=side*115;toy.vy=375
    }else{
      toy=new Play.Toy(kind,p,t)
      hold(p,t)
    }
    start()
    send(panel,'play',kind)
  }
  function release(){
    if(!owner||!toy?.held)return
    const t=now(),p=screen.getCursorScreenPoint()
    hold(p,t)
    toy.release(t)
    if(owner===win&&Math.hypot(p.x-grabPoint.x,p.y-grabPoint.y)<6){
      toy.vx=toy.x<area.x+area.width/2?545:-545
      toy.vy=-215
    }
    owner=null;win.setIgnoreMouseEvents(passThrough());paint(t)
  }
  function over(p){return toy&&Math.abs(p.x-toy.x)<=r&&Math.abs(p.y-toy.y)<=r}
  ipcMain.on('toy',(e,cmd,arg)=>{
    const source=e.sender
    if(source===overlay.webContents){
      if(cmd==='strike'&&playing&&token&&token===arg&&toy&&!toy.held){
        toy.strike(area,now());token=0
      }
      return
    }
    const fromPanel=source===panel.webContents
    if(!fromPanel&&source!==win?.webContents)return
    if(cmd==='dismiss')dismiss()
    else if(fromPanel&&['begin','toss'].includes(cmd))choose(arg,cmd==='begin')
    else if(!fromPanel&&cmd==='grab'&&toy&&!passThrough()){
      grabPoint=screen.getCursorScreenPoint()
      owner=win;toy.grab(now());start()
    }else if(cmd==='release'&&source===owner?.webContents)release()
  })
  return {
    dismiss,
    exists:()=>!!toy,
    syncInput(){
      if(!win||win.isDestroyed())return
      if(owner===win&&passThrough())release()
      win.setIgnoreMouseEvents(owner===panel||passThrough())
    },
    target(){return playing?{x:Math.round(toy.x),y:Math.round(toy.y),play:true,token}:null},
    input(name){
      if(!toy)return false
      if(owner){
        if(name==='up')release()
        return true
      }
      if(!['left','middle','right','up','wheel'].includes(name))return false
      if(!passThrough()&&name!=='up'&&over(screen.getCursorScreenPoint()))return true
      if(name!=='up'){playing=false;token=0}
      return false
    }
  }
}
