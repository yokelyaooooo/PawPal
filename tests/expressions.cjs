'use strict'
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const fs=require('node:fs')
;(async()=>{
  const browser=await chromium.launch({channel:'msedge'})
  try{
    const page=await browser.newPage()
    for(const file of ['core','rig','model','pet','character','pointer','expressions'])
      await page.addScriptTag({path:path.resolve('src',file+'.js')})
    const result=await page.evaluate(()=>{
      const sheet=document.createElement('canvas'),thumb=document.createElement('canvas')
      const side=142
      sheet.width=side*7;sheet.height=side*Object.keys(Expressions.list).length
      thumb.width=thumb.height=side
      const target=sheet.getContext('2d'),ctx=thumb.getContext('2d',{willReadFrequently:true})
      const margins={},problems=[]
      for(const [row,act] of Object.keys(Expressions.list).entries()){
        const frames=Expressions.cycle(act)
        margins[act]=side
        for(const [i,id] of Object.keys(Paw.species).entries()){
          const subject={id,f:{outfit:{hood:'bunny',coat:'sailor'}}}
          if(i===row){
            subject.f.outfit=[{hood:'bunny',coat:'sailor'},{hood:'frog',coat:'bee'},{hood:'bear',coat:'garden'},{hood:'berry',coat:'berry'},{hood:'chick',coat:'star'},{hood:'none',coat:'star'},{hood:'bunny',coat:'sailor'},{hood:'frog',coat:'garden'},{hood:'bear',coat:'bee'}][row]
            for(const [k,f] of [0,8,14,21,29,38,51].entries()){
              target.fillStyle=(row+k)%2?'#eeeaf5':'#fff1de'
              target.fillRect(k*side,row*side,side,side)
              Expressions.draw(ctx,subject,frames[f],side)
              target.drawImage(thumb,k*side,row*side)
            }
          }
          subject.f.outfit={hood:'bunny',coat:'sailor'}
          for(let n=0;n<frames.length;n++){
            Expressions.draw(ctx,subject,frames[n],side)
            const data=ctx.getImageData(0,0,side,side).data
            let edge=side
            for(let y=0;y<side;y++)for(let x=0;x<side;x++){
              if(data[(x+y*side)*4+3]>68)edge=Math.min(edge,x,y,side-x-1,side-y-1)
            }
            if((edge<2||edge===side)&&problems.length<15)problems.push({act,id,n,edge})
            margins[act]=Math.min(margins[act],edge)
          }
        }
      }
      const count=Object.keys(Paw.species).length*Object.keys(Expressions.list).reduce((n,k)=>n+Expressions.cycle(k).length,0)
      return {count,margins,problems,active:Model.active(),sheet:sheet.toDataURL()}
    })
    console.log('Margins across '+result.count+' animation frames',result.margins)
    fs.writeFileSync('docs/emotes.png',Buffer.from(result.sheet.split(',')[1],'base64'))
    assert.ok(result.active)
    assert.deepEqual(result.problems,[])
  }finally{await browser.close()}
})()
