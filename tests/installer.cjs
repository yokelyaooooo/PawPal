'use strict'
// Run the actual NSIS path resolver in a silent test executable. No app files,
// shortcuts or registry entries are installed.
const {execFileSync}=require('node:child_process')
const {getMakeNsisPath}=require('app-builder-lib/out/toolsets/windows')
const fs=require('node:fs')
const path=require('node:path')

const cases=[
  ['D:\\','D:\\PawPal'],
  ['D:\\Apps','D:\\Apps\\PawPal'],
  ['D:\\软件 目录\\','D:\\软件 目录\\PawPal'],
  ['D:\\Apps\\PawPal','D:\\Apps\\PawPal'],
  ['D:\\Apps\\pawpal\\','D:\\Apps\\pawpal'],
  ['D:\\PawPal Tools','D:\\PawPal Tools\\PawPal'],
  ['D:\\PawPal\\Apps','D:\\PawPal\\Apps\\PawPal'],
  ['D:\\Custom Install','D:\\Custom Install',true],
  ['D:\\','D:\\PawPal',true]
]
async function check(){
  const nsis=await getMakeNsisPath()
  const root=path.resolve(__dirname,'..')
  fs.mkdirSync(path.join(root,'.test'),{recursive:true})
  const dir=fs.mkdtempSync(path.join(root,'.test','installer-'))
  const exe=path.join(dir,'check.exe')
  const script=`Unicode true
RequestExecutionLevel user
Name "PawPal folder test"
OutFile "${exe}"
SilentInstall silent
!include MUI2.nsh
!define APP_FILENAME PawPal
Var updating
!define isUpdated '$updating = 1'
!macro skipPageIfUpdated
!macroend
!include "build\\installer.nsh"
!insertmacro customPageAfterChangeDir
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
!insertmacro MUI_LANGUAGE "SimpChinese"
!insertmacro MUI_LANGUAGE "TradChinese"
!insertmacro customHeader
Section
${cases.map(([input,expected,update],index)=>`
  StrCpy $updating ${update?1:0}
  StrCpy $INSTDIR "${input}"
  Call PawPalSetDestination
  Call PawPalSetDestination
  StrCmpS $INSTDIR "${expected}" +3
  SetErrorLevel ${index+10}
  Quit`).join('\n')}
SectionEnd`
  try {
    execFileSync(nsis.path,['-WX','-V2','-INPUTCHARSET','UTF8','-'],{
      cwd:root,input:script,encoding:'utf8',windowsHide:true,env:{...process.env,...nsis.env}
    })
    try {execFileSync(exe,[],{windowsHide:true,timeout:10000})}
    catch(e){
      const failed=cases[e.status-10]
      if(failed)throw new Error('Unexpected install directory for '+failed[0]+', expected '+failed[1])
      throw e
    }
    console.log(cases.length+' NSIS installation path checks passed')
  }finally{
    if(fs.existsSync(exe))fs.unlinkSync(exe)
    fs.rmdirSync(dir)
  }
}
check().catch(error=>{console.error(error);process.exitCode=1})
