'use strict'
const fs=require('node:fs')
const path=require('node:path')
const {clean}=require('../src/core.js')

function read(file){
  try{
    const value=JSON.parse(fs.readFileSync(file,'utf8'))
    if(value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length)return clean(value)
  }catch{}
  return null
}
function loadPreferences(file){
  const current=read(file)
  if(current)return {settings:current,recovered:false}
  const fallback=read(file+'.bak')
  return {settings:fallback||clean(),recovered:!!fallback}
}
function replace(file,settings){
  fs.writeFileSync(file+'.tmp',JSON.stringify(settings,null,2),{mode:0o600})
  fs.renameSync(file+'.tmp',file)
}
function savePreferences(file,value){
  fs.mkdirSync(path.dirname(file),{recursive:true})
  const previous=read(file)
  const next=clean(value)
  // Never rotate a corrupted primary over the last readable copy.
  if(previous)replace(file+'.bak',previous)
  else if(!read(file+'.bak'))replace(file+'.bak',next)
  replace(file,next)
}
module.exports={loadPreferences,savePreferences}
