'use strict'
// Only locally packaged code and offscreen images from the character renderer.
self.exports={}
importScripts('../node_modules/gifenc/dist/gifenc.js')
const frames=[]
function finish(){
  const {GIFEncoder,quantize,applyPalette}=self.exports
  const {size,delay}=frames[0]
  // One palette for the whole action prevents colour flicker on the fur.
  // Reserve index 0 for the transparent background; preserve solid black.
  const sample=new Uint32Array(Math.ceil(size*size/29)*frames.length)
  let used=0
  for(const [i,{rgba}] of frames.entries()){
    const pixels=new Uint32Array(rgba.buffer)
    for(let p=i%29;p<pixels.length;p+=29)if(rgba[4*p+3]>=128)sample[used++]=pixels[p]
  }
  if(!used)throw Error('Empty frames')
  const palette=quantize(new Uint8Array(sample.slice(0,used).buffer),255)
  const gif=GIFEncoder()
  for(const [i,{rgba}] of frames.entries()){
    const indices=applyPalette(rgba,palette)
    for(let j=0;j<indices.length;j++)indices[j]=rgba[j*4+3]>=128?indices[j]+1:0
    gif.writeFrame(indices,size,size,{
      palette:i===0?[[0,0,0],...palette]:null,delay,transparent:true,
      transparentIndex:0,dispose:2,repeat:0
    })
    if(i%4===0)postMessage({percent:65+Math.round(i/frames.length*34)})
  }
  gif.finish()
  const bytes=gif.bytes()
  postMessage({bytes},[bytes.buffer])
}
self.onmessage=({data})=>{
  try{
    if(data.done)finish()
    else{frames.push(data);postMessage({ready:true})}
  }catch(e){postMessage({error:e.message})}
}
