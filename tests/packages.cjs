'use strict'
// Inspect both NSIS archives without installing the app or changing the desktop.
const {execFileSync}=require('node:child_process')
const fs=require('node:fs')
const path=require('node:path')
const assert=require('node:assert/strict')
const asar=require('@electron/asar')
const version=require('../package.json').version
const exe=path.resolve('node_modules/electron-winstaller/vendor/7z-x64.exe')
const run=(...args)=>execFileSync(exe,args,{windowsHide:true,maxBuffer:260*1024*1024})
const root=path.resolve('release/win-unpacked')
const archive=path.join(root,'resources/app.asar')
assert.equal(JSON.parse(asar.extractFile(archive,'package.json')).version,version)
for(const key of ['node_modules/gifenc/dist/gifenc.js','assets/gifenc-LICENSE.md']){
  assert.ok(asar.extractFile(archive,path.normalize(key)).equals(fs.readFileSync(key)),key)
}
for(const dir of ['src','electron','assets']){
  for(const file of fs.readdirSync(dir,{recursive:true})){
    const key=dir+'/'+file.replaceAll('\\','/')
    if(fs.statSync(key).isFile())assert.ok(asar.extractFile(archive,path.normalize(key)).equals(fs.readFileSync(key)),key)
  }
}
fs.mkdirSync('.test',{recursive:true})
const temp=fs.mkdtempSync(path.resolve('.test/check-packages-'))
const payload=path.join(temp,'app-64.7z')
try{
  const read=type=>run('x','-so','release/PawPal-'+type+'-'+version+'-x64.exe','*app-64.7z','-r')
  const setup=read('Setup')
  assert.ok(setup.length>1024*1024)
  assert.ok(setup.equals(read('Portable')),'NSIS payloads differ')
  fs.writeFileSync(payload,setup)
  run('t',payload)
  for(const file of ['resources/app.asar','resources/PawInput.exe','PawPal.exe']){
    assert.ok(run('x','-so',payload,file.replaceAll('/','\\')).equals(fs.readFileSync(path.join(root,file))),file)
  }
  console.log('Both Windows packages match the tested application, native helper and sources for '+version)
}finally{
  if(fs.existsSync(payload))fs.unlinkSync(payload)
  fs.rmdirSync(temp)
}
