const {contextBridge,ipcRenderer}=require('electron')
const allowed=new Set(['play','toy','settings','point','reset','event','action','quiet','health','timer','message','preferences','gardenFrame','gardenVisit','gardenInfo','gardenCard'])
contextBridge.exposeInMainWorld('paw',{
  platform:process.platform,
  init:()=>ipcRenderer.invoke('init'),
  garden:(cmd,date)=>ipcRenderer.invoke('garden',cmd,date),
  gardenCard:(id,bytes)=>ipcRenderer.invoke('gardenCard',id,bytes),
  picture:(kind,bytes)=>ipcRenderer.invoke('picture',kind,bytes),
  on:(channel,fn)=>{if(allowed.has(channel))ipcRenderer.on(channel,(_,value)=>fn(value))},
  save:value=>ipcRenderer.send('save',value),
  toy:(cmd,value)=>ipcRenderer.send('toy',cmd,value),
  timer:(cmd,minutes)=>ipcRenderer.send('timer',cmd,minutes),
  window:cmd=>ipcRenderer.send('window',cmd)
})
