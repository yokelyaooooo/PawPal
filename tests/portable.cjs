const {chromium}=require('playwright')
const {spawn}=require('node:child_process')
const {setTimeout:wait}=require('node:timers/promises')
const fs=require('node:fs')
const path=require('node:path')
const assert=require('node:assert/strict')
const folder=path.resolve(__dirname,'../release')
const exe='PawPal-Portable-'+require('../package.json').version+'-x64.exe'
const temp=path.resolve(__dirname,'../.test')
fs.mkdirSync(temp,{recursive:true})
const env={...process.env,PAWPAL_TEST_DIR:fs.mkdtempSync(path.join(temp,'portable-'))}
delete env.ELECTRON_RUN_AS_NODE
;(async()=>{
  // NSIS does not forward Electron's inspector output. Read the port from this temporary profile.
  const proc=spawn(path.join(folder,exe),['--remote-debugging-port=0'],{windowsHide:true,env})
  const active=path.join(env.PAWPAL_TEST_DIR,'DevToolsActivePort')
  for(let i=0;i<600&&!fs.existsSync(active)&&proc.exitCode===null;i++)await wait(100)
  const port=Number(fs.readFileSync(active,'utf8').split(/\s+/)[0])
  const client=await chromium.connectOverCDP('http://127.0.0.1:'+port)
  const pages=()=>client.contexts()[0].pages()
  for(let i=0;i<100&&!pages().some(w=>w.url().endsWith('index.html'));i++)await wait(100)
  const ui=pages().find(w=>w.url().endsWith('index.html'))
  try{
    await ui.waitForFunction(()=>document.querySelector('#status')?.textContent==='桌面互动已连接',null,{timeout:6000})
    assert.equal(await ui.locator('#pets canvas').count(),13)
    assert.equal(await ui.locator('#hoods button').count(),6)
    assert.equal(await ui.locator('#coats button').count(),7)
    console.log('Portable EXE started, native mouse helper connected.')
  }finally{
    if(ui)await ui.evaluate(()=>window.paw.window('quit')).catch(()=>{})
    await client.close()
  }
})()
