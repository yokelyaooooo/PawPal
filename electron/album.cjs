'use strict'
const fs=require('node:fs/promises')
const path=require('node:path')
const maxSize=10*1024*1024
const validDate=date=>typeof date==='string'&&/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(date)

function validCard(bytes){
  return Buffer.isBuffer(bytes)&&bytes.length>=33&&bytes.length<=maxSize&&
    bytes.readBigUInt64BE(0)===0x89504e470d0a1a0an&&bytes.readUInt32BE(8)===13&&
    bytes.toString('ascii',12,16)==='IHDR'&&bytes.readUInt32BE(16)===1600&&bytes.readUInt32BE(20)===1000
}
async function dates(folder){
  try{
    const entries=await fs.readdir(folder,{withFileTypes:true})
    return entries.filter(e=>e.isFile()&&e.name.endsWith('.png'))
      .map(e=>e.name.slice(0,-4)).filter(validDate).sort().reverse()
  }catch(e){return e.code==='ENOENT'?[]:null}
}
async function read(folder,date){
  if(!validDate(date))return null
  const file=path.join(folder,date+'.png')
  try{
    const entry=await fs.lstat(file)
    if(!entry.isFile()||entry.size>maxSize)return null
    const data=await fs.readFile(file)
    return validCard(data)?data:null
  }catch{return null}
}
module.exports={dates,read,validCard}
