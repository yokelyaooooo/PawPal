const path = require('node:path')
const fs = require('node:fs')
const {spawnSync} = require('node:child_process')
const env = {...process.env}
delete env.ELECTRON_RUN_AS_NODE
const root=path.resolve(__dirname,'..')
const args=process.argv.slice(2)
function run(file,params) {
  const p=spawnSync(file, params, {cwd:root,stdio:'inherit',env,windowsHide:true})
  if(p.error) throw p.error
  if(p.status!==0) process.exit(p.status||1)
}
if(args.includes('--mac') && process.platform!=='darwin') throw Error('DMG 构建需要在 macOS 上运行，详见 README。')
if(args.includes('--win') && process.platform!=='win32') throw Error('请在 Windows 上构建 EXE。')
fs.mkdirSync(path.join(root,'.generated'),{recursive:true})
if(process.platform==='win32'){
  run(path.join(env.SystemRoot,'Microsoft.NET','Framework64','v4.0.30319','csc.exe'),
    ['/nologo','/optimize+','/target:exe','/out:'+path.join(root,'.generated','PawInput.exe'),'/reference:System.Windows.Forms.dll',path.join(root,'native','Mouse.cs')])
} else if(process.platform==='darwin'){
  for(const arch of ['x86_64','arm64']){
    run('xcrun',['swiftc','-swift-version','5','-O','-target',arch+'-apple-macosx12.0','native/Mouse.swift','-o','.generated/'+arch])
  }
  run('xcrun',['lipo','-create','.generated/arm64','.generated/x86_64','-output','.generated/PawInput'])
  run('codesign',['--force','--sign','-','.generated/PawInput'])
  if(args.length && !env.CSC_NAME && !env.CSC_LINK && !env.PAWPAL_SIGN_MAC) args.push('-c.mac.identity=-')
} else throw Error('PawPal supports Windows and macOS.')
if(args[0]==='helper') process.exit(0)
if(args.length) run(process.execPath,[require.resolve('electron-builder/cli.js'),...args])
else run(require('electron'),[root])

