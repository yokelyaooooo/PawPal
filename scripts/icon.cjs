const {chromium}=require('playwright')
const fs=require('node:fs')
const path=require('node:path')
;(async()=>{
  const browser=await chromium.launch({channel:'msedge',headless:true})
  try {
    const page=await browser.newPage()
    const mark=fs.readFileSync(path.resolve('assets/mark.svg'),'utf8')
    const buffers=[]
    const sizes=[16,24,32,48,64,128,256,1024]
    for(const size of sizes){
      await page.setViewportSize({width:size,height:size})
      await page.setContent('<style>body{margin:0}svg{width:100%;height:100%;display:block}</style><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="1" y="1" width="98" height="98" fill="#ffcd53" rx="23"/><g transform="translate(8 10) scale(.84 .80)">'+mark+'</g></svg>')
      buffers.push(await page.screenshot({omitBackground:true}))
    }
    fs.writeFileSync('assets/icon.png',buffers.pop())
    const header=Buffer.alloc(6+buffers.length*16)
    header.writeUInt16LE(1,2); header.writeUInt16LE(buffers.length,4)
    let offset=header.length
    buffers.forEach((b,i)=>{
      let a=6+16*i
      header[a]=header[a+1]=sizes[i]%256
      header.writeUInt16LE(1,a+4);header.writeUInt16LE(32,a+6)
      header.writeUInt32LE(b.length,a+8);header.writeUInt32LE(offset,a+12)
      offset+=b.length
    })
    fs.writeFileSync('assets/icon.ico',Buffer.concat([header,...buffers]))
  }finally{await browser.close()}
})()
