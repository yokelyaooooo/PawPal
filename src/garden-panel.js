'use strict'
const GardenPanel=(()=>{
  let info={},bursts=[],timer,background,animator,started=0,previous=0,offset=0,pattern='',bloom=0
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const change=values=>set({garden:{...settings.garden,...values}})
  const types=g=>g.mode==='same'?[g.flower]:g.flowers
  function status(){
    const g=settings.garden
    $('#gardenState').textContent=!g.enabled?'开启后，植物会跟随桌面窗口':info.paused?'专注或锁屏时，花园暂时休息':
      info.error?'正在重新连接窗口组件…':info.plots?'已开启 · '+info.plots+' 处窗台正在生长':'已开启 · 等待可见窗口'
    const today=info.today
    const sum=Object.values(today?.counts||{}).reduce((a,b)=>a+b,0)
    $('#saveGarden').disabled=!sum
    $('#gardenStats').textContent=sum?'今天种下 '+sum+' 株植物，连枝 '+today.bridges+' 次，蝴蝶来访 '+today.butterflies+' 次。':
      '用当天的植物和伙伴绘制，保存在本机，不截取桌面。'
  }
  function render(){
    const g=settings.garden,random=g.mode==='random'
    for(const b of $$('[data-garden]'))b.setAttribute('aria-checked',g[b.dataset.garden])
    for(const b of $$('[data-plant-mode]'))b.setAttribute('aria-pressed',b.dataset.plantMode===g.mode)
    for(const b of $$('[data-plant]'))b.setAttribute('aria-pressed',types(g).includes(b.dataset.plant))
    $('#density').value=g.density
    $('#gardenIdle').value=g.idle
    $('#gardenIdle').disabled=!g.butterflies&&!g.visits
    $('#plantHint').textContent=random?'已选 '+g.flowers.length+' 种 · 每扇窗口随机种一种':'选一种植物，所有窗口一起换'
    $('#shufflePlants').hidden=!random||g.flowers.length<2
    const current=JSON.stringify([g.mode,types(g),g.density,g.bridges])
    if(current!==pattern){bloom=performance.now();pattern=current}
    if(!$('#garden').hidden){
      if(background?.dataset.eco!==String(g.eco)||background?.dataset.scene!==String(settings.scene))preview()
      else paint(performance.now(),true)
    }
    $('#visitHint').textContent=settings.enabled?'移动鼠标，伙伴就会回来':'需要先开启桌面跟随'
    status()
  }
  function setup(){
    for(const b of $$('[data-garden]'))b.onclick=()=>{
      const key=b.dataset.garden
      change({[key]:!settings.garden[key]})
      if(key==='enabled')toast(settings.garden.enabled?'花园已开启 · 移开面板看看其他窗口':'花园已关闭')
    }
    for(const b of $$('[data-plant-mode]'))b.onclick=()=>change({mode:b.dataset.plantMode})
    for(const [key,name] of Object.entries(Paw.plants)){
      const b=button('#plantPicker',name,{plant:key})
      thumbnail(b,50,c=>Flora.flower(c,key,25,41,1.02,.1,.08),45)
      b.append(name)
      b.insertAdjacentHTML('beforeend','<i>'+icon('check',12)+'</i>')
      b.onclick=()=>{
        const g=settings.garden
        if(g.mode==='same')return change({flower:key})
        const list=g.flowers.includes(key)?g.flowers.filter(k=>k!==key):[...g.flowers,key]
        if(!list.length)return toast('请至少保留一种植物')
        change({flowers:list})
      }
    }
    $('#density').onchange=e=>change({density:Number(e.target.value)})
    $('#gardenIdle').onchange=e=>change({idle:Number(e.target.value)})
    $('#shufflePlants').onclick=()=>{
      offset++
      bloom=performance.now()
      api.garden?.('shuffle')
      paint(bloom,true)
    }
    $('#scatter').onclick=()=>{
      const list=types(settings.garden),at=performance.now()
      bursts=[78,149,239,352,452,537].map((x,i)=>({seeds:[x],y:i<3?210:186,plant:list[(offset+(i<3?0:1))%list.length],at}))
      paint(at,true)
    }
    document.addEventListener('visibilitychange',preview)
    reduced.onchange=preview
    $('#saveGarden').onclick=()=>api.garden('save')
    setupGardenAlbum(preview)
    api.on('gardenInfo',data=>{info=data;status()})
    api.garden?.('info').then(data=>{if(data){info=data;status()}})
    api.on('gardenCard',async({id,data})=>{
      try{
        const canvas=card(data)
        const blob=await new Promise(resolve=>canvas.toBlob(resolve))
        await api.gardenCard(id,new Uint8Array(await blob.arrayBuffer()))
      }catch{await api.gardenCard(id,null)}
    })
  }
  function paper(c,x,y,w,h,color,r=14){
    c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=color;c.fill()
  }
  function mock(c,x,y,w,night){
    c.save()
    c.translate(x,y)
    c.shadowColor='#24492646';c.shadowBlur=26;c.shadowOffsetY=14
    paper(c,0,0,w,127,'#fffaf0',16)
    c.shadowColor='transparent'
    for(let i=0;i<3;i++)paper(c,15+i*13,11,8,8,['#fa917c','#f2ca6b','#8acc91'][i])
    paper(c,w/2-26,12,52,6,'#eae5d8')
    c.beginPath();c.roundRect(5,27,w-10,95,[5,5,12,12]);c.clip()
    const sky=c.createLinearGradient(0,26,0,121)
    sky.addColorStop(0,night?'#5364a5':'#ffbeb0');sky.addColorStop(1,night?'#b8b5e5':'#ffe6a7')
    c.fillStyle=sky;c.fillRect(0,25,w,110)
    const {oval:o,path:p}=Art.pen(c)
    if(night){
      for(let i=0;i<25;i++)o((i*137)%w,33+i*47%52,i%3===0?1.4:.7,1,'#fffbd9')
      p('M159 41 A16 16 0 1 0 179 61 Q153 66 159 41Z','#ffecac')
    }else{
      o(75,73,29,29,'#fff8b855')
      o(75,73,21,21,'#fff8d0')
      for(const dx of [126,155,164]){
        const v=45+dx%19
        c.strokeStyle='#9b655a';c.lineWidth=1.7;c.beginPath()
        c.moveTo(dx-6,v);c.quadraticCurveTo(dx-2,v,dx,v+3);c.quadraticCurveTo(dx+2,v-1,dx+6,v-1);c.stroke()
      }
    }
    p('M0 96Q37 58 92 89T246 66V133H0Z',night?'#7477af':'#edaa77')
    p('M0 102Q60 119 138 91T236 106V134H0Z',night?'#545c97':'#d68069')
    p('M0 98Q70 78 139 110T237 97V136H0Z',night?'#424877':'#b65a5e')
    for(let i=0;i<12;i++)o(22+i*18,107+i*13%15,1.6,1.15,night?'#e4cfeb':'#ffdc98')
    c.restore()
  }
  function companion(c,anim,id,outfit,x,y,size,t,dt,print=false){
    const phase=t%8
    const wave=phase>1&&phase<3.15
    const f={name:wave?'wave':'sit',t,phase:wave?(phase-1)/2.15:t%1,lookX:.29*Math.sin(1.6*t),lookY:-.14,
      outfit,renderSize:size,print}
    f.pose=anim.frame(f,dt,0,0,0)
    Art.draw(c,id,x,y,size,f)
  }
  function preview(){
    cancelAnimationFrame(timer)
    if($('#gardenAlbum').open)return
    const canvas=$('#gardenPreview')
    if($('#garden').hidden||document.hidden){
      background=null
      canvas.width=canvas.height=1
      return
    }
    started=previous=bloom=performance.now()
    animator=new Rig.Animator()
    const scale=settings.garden.eco?1:Math.min(2,Math.max(1.5,devicePixelRatio))
    background=document.createElement('canvas')
    background.dataset.eco=settings.garden.eco
    background.dataset.scene=settings.scene
    canvas.width=background.width=Math.round(640*scale)
    canvas.height=background.height=Math.round(470*scale)
    const bg=background.getContext('2d')
    bg.scale(scale,scale);landscape(bg,settings.scene===2?2:0)
    mock(bg,57,218,231,true);mock(bg,353,186,225,false)
    paint(started,true)
  }
  function paint(now,force=false){
    cancelAnimationFrame(timer)
    if(!background||$('#garden').hidden||document.hidden||$('#gardenAlbum').open)return
    const g=settings.garden,calm=reduced.matches
    if(!force&&now-previous<(g.eco?48:30)){timer=requestAnimationFrame(paint);return}
    const c=$('#gardenPreview').getContext('2d')
    const t=calm?0:(now-started)/1000
    c.setTransform(1,0,0,1,0,0);c.drawImage(background,0,0)
    c.scale(background.width/640,background.height/470)
    const list=types(g),pick=i=>list[(offset+i)%list.length]
    const plots=[{x:57,seeds:[68,109,228,277],plant:pick(0),root:218,height:125,width:231,born:bloom-180},
      {x:353,seeds:[365,427,500,566],plant:pick(1),root:186,height:125,width:225,born:bloom-90}]
    const links=g.bridges?[{line:[277,218,365,186],plant:pick(1),born:bloom}]:[]
    Flora.draw(c,{plots,links,density:g.density,butterflies:g.butterflies},now,t,calm)
    if(g.visits)companion(c,animator,settings.pet,settings.outfits[settings.pet],170,168,123,t,Math.min(.065,(now-previous)/1000))
    previous=now
    for(let i=0;i<18;i++){
      if(i%[0,3,2,1][g.density])continue
      Flora.flower(c,pick(i),14+i*36,403+19*Math.sin(i*1.4),1.24+.32*Math.cos(i*2),t,Math.cos(i)*.29)
    }
    if(g.butterflies)Flora.butterfly(c,312+30*Math.sin(1.7*t),121+13*Math.cos(t*1.8),t,1.28)
    bursts=bursts.filter(b=>now-b.at<3000)
    Flora.petals(c,bursts,now)
    if(!calm||bursts.length)timer=requestAnimationFrame(paint)
  }
  function card(data){
    const canvas=document.createElement('canvas')
    canvas.width=1600;canvas.height=1000
    const c=canvas.getContext('2d')
    c.fillStyle='#fffaf0';c.fillRect(0,0,1600,1000)
    c.save();c.beginPath();c.roundRect(34,34,1532,752,32);c.clip()
    c.translate(34,-128);c.scale(1532/640,1532/640)
    landscape(c,0)
    const plants=Object.keys(Paw.plants).filter(k=>data.counts[k]>0)
    const n=plants.reduce((total,k)=>total+data.counts[k],0)
    const seed=Number(data.date.replaceAll('-',''))%127
    const pick=i=>plants[(i+seed)%plants.length]
    const pet=Object.hasOwn(Paw.species,data.pet)?data.pet:'coal'
    companion(c,new Rig.Animator(),pet,data.outfit,320,245,205,1.81,.2,true)
    for(let i=0;i<24;i++){
      const x=i*28
      if(Math.abs(x-320)<87)continue
      Flora.flower(c,pick(i),x,331+21*Math.sin(seed+i*1.7),1.23+.71*Math.cos(i*1.6),seed+i,.34*Math.cos(i))
    }
    for(let i=0;i<18;i++)Flora.flower(c,pick(i),16+i*36,391+7*Math.sin(i),1.5,i,.2*Math.cos(i))
    if(data.bridges)Flora.bridge(c,{line:[380,80,678,87],plant:pick(1),born:0},2500,1)
    for(let i=0;i<Math.min(5,data.butterflies);i++)Flora.butterfly(c,113+i*108,179+42*Math.cos(i*2),.37*i,1.34,i%2)
    c.restore()
    c.fillStyle='#334d3e';c.font='900 64px Nunito, "Microsoft YaHei UI", sans-serif'
    c.fillText('窗台花园',65,885)
    c.font='800 36px Nunito, sans-serif';c.fillStyle='#64816d'
    c.fillText(data.date.replaceAll('-','  /  '),363,884)
    c.fillText('今天种下 '+n+' 株植物，连枝 '+data.bridges+' 次，蝴蝶来访 '+data.butterflies+' 次。',68,950,1160)
    c.font='1000 65px Nunito, sans-serif';c.fillText('PawPal',1298,918)
    return canvas
  }
  return {setup,render,preview,card}
})()
