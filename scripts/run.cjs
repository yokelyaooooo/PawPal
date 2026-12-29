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
  const framework=path.join(env.SystemRoot,'Microsoft.NET','Framework64','v4.0.30319')
  const compiler=path.join(framework,'csc.exe')
  run(compiler,
    ['/nologo','/optimize+','/target:exe','/out:'+path.join(root,'.generated','PawInput.exe'),'/reference:System.Windows.Forms.dll',path.join(root,'native','Mouse.cs'),path.join(root,'native','Garden.cs')])
  if(args.includes('nsis')||args.includes('wizard')){
    run(compiler,['/nologo','/optimize+','/target:winexe','/codepage:65001','/platform:x64',
      '/out:'+path.join(root,'.generated','PawPalSetup.exe'),'/win32icon:'+path.join(root,'assets','icon.ico'),'/reference:System.Xaml.dll','/reference:System.Windows.Forms.dll',
      ...['WindowsBase','PresentationCore','PresentationFramework'].map(lib=>'/reference:'+path.join(framework,'WPF',lib+'.dll')),
      '/resource:'+path.join(root,'build','Setup.xaml')+',Setup.xaml',
      '/resource:'+path.join(root,'build','meadow.png')+',meadow.png',path.join(root,'build','Setup.cs')])
  }
} else if(process.platform==='darwin'){
  fs.copyFileSync(path.join(root,'native/Mouse.swift'),path.join(root,'.generated/main.swift'))
  for(const arch of ['x86_64','arm64']){
    run('xcrun',['swiftc','-swift-version','5','-O','-target',arch+'-apple-macosx12.0','native/Activity.swift','.generated/main.swift','-o','.generated/'+arch])
  }
  run('xcrun',['lipo','-create','.generated/arm64','.generated/x86_64','-output','.generated/PawInput'])
  run('codesign',['--force','--sign','-','.generated/PawInput'])
  if(args.length && !env.CSC_NAME && !env.CSC_LINK && !env.PAWPAL_SIGN_MAC) args.push('-c.mac.identity=-')
} else throw Error('PawPal supports Windows and macOS.')
if(['helper','wizard'].includes(args[0])) process.exit(0)
if(args.length) run(process.execPath,[require.resolve('electron-builder/cli.js'),...args,'--publish','never'])
else run(require('electron'),[root])

