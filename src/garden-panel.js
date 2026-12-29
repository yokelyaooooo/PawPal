'use strict'
const GardenPanel=(()=>{
  let info={},bursts=[],timer,background,animator,started=0,previous=0
  const change=values=>set({garden:{...settings.garden,...values}})
  const choices=select=>{
    for(const [id,name] of Object.entries({...Paw.plants,none:'不种植'}))select.add(new Option(name,id))
  }
  function rules(){
    const list=$('#ruleList')
    list.replaceChildren()
    for(const [i,rule] of settings.garden.rules.entries()){
      const row=document.createElement('div')
      row.className='row'
      const name=document.createElement('label'),select=document.createElement('select'),remove=document.createElement('button')
      name.textContent=name.title=rule.app
      name.htmlFor=select.id='rule-'+i
      choices(select);select.value=rule.plant
      select.onchange=()=>change({rules:settings.garden.rules.map((r,index)=>index===i?{...r,plant:select.value}:r)})
      remove.className='round';remove.innerHTML=icon('close',16)
      remove.setAttribute('aria-label','移除 '+rule.app)
      remove.onclick=()=>{change({rules:settings.garden.rules.filter((_,index)=>i!==index)});rules()}
      row.append(name,select,remove)
      list.append(row)
    }
  }
  function status(){
    const g=settings.garden
    $('#gardenState').textContent=!g.enabled?'开启后，植物会跟随桌面窗口':info.paused?'专注或锁屏时，花园暂时休息':
      info.error?'正在重新连接窗口组件…':info.plots?'已开启 · '+info.plots+' 处窗台正在生长':'已开启 · 等待可见窗口'
    const today=info.today
    const sum=Object.values(today?.counts||{}).reduce((a,b)=>a+b,0)
    $('#saveGarden').disabled=!sum
    $('#gardenStats').textContent=sum?'今天种下 '+sum+' 株植物，连枝 '+today.bridges+' 次，蝴蝶来访 '+today.butterflies+' 次。':
      '用当天的植物和伙伴绘制，保存在本机，不截取桌面。'
    const apps=[...new Set(['VS Code','PDF',...(info.apps||[])])]
    $('#gardenApps').replaceChildren(...apps.map(name=>new Option(name,name)))
  }
  function render(){
    const g=settings.garden
    for(const b of $$('[data-garden]'))b.setAttribute('aria-checked',g[b.dataset.garden])
    for(const b of $$('[data-plant]'))b.setAttribute('aria-pressed',g.flower===b.dataset.plant)
    $('#density').value=g.density
    $('#gardenIdle').value=g.idle
    $('#gardenIdle').disabled=!g.butterflies&&!g.visits
    $('#rulesCount').textContent=g.rules.length+' 条规则'
    $('#visitHint').textContent=settings.enabled?'移动鼠标，伙伴就会回来':'需要先开启桌面跟随'
    status()
  }
  function setup(){
    for(const b of $$('[data-garden]'))b.onclick=()=>{
      const key=b.dataset.garden
      change({[key]:!settings.garden[key]})
      if(key==='enabled')toast(settings.garden.enabled?'花园已开启 · 移开面板看看其他窗口':'花园已关闭')
    }
    for(const [key,name] of Object.entries(Paw.plants)){
      const b=button('#plantPicker',name,{plant:key})
      thumbnail(b,50,c=>Flora.flower(c,key,25,41,1.02,.1,.08),45)
      b.append(name)
      b.onclick=()=>change({flower:key})
    }
    $('#density').onchange=e=>change({density:Number(e.target.value)})
    $('#gardenIdle').onchange=e=>change({idle:Number(e.target.value)})
    $('#mapGarden').onclick=()=>{
      rules()
      $('#ruleError').textContent=''
      $('#appPlant').value=settings.garden.flower
      $('#gardenRules').showModal()
    }
    choices($('#appPlant'))
    $('#gardenRules form').onsubmit=e=>{
      e.preventDefault()
      const app=$('#appName').value.trim().replace(/\.(exe|app)$/i,'')
      const rest=settings.garden.rules.filter(r=>r.app.toLowerCase()!==app.toLowerCase())
      const error=$('#ruleError')
      if(!app||/[\\/\x00-\x1f]/.test(app)){error.textContent='请填写应用名，无需文件路径';return}
      if(rest.length>=48){error.textContent='最多添加 48 条规则';return}
      change({rules:[{app,plant:$('#appPlant').value},...rest]})
      error.textContent='';$('#appName').value='';rules()
      $('#ruleList').scrollTop=0
    }
    $('#scatter').onclick=()=>{bursts=[{seeds:[78,149,239,352,452,537],y:185,plant:settings.garden.flower,at:performance.now()}]}
    $('#saveGarden').onclick=()=>api.garden('save')
    $('#album').onclick=()=>api.garden('open')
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
  function mock(c,x,y,w,code){
    c.save()
    c.translate(x,y)
    c.shadowColor='#18453242';c.shadowBlur=26;c.shadowOffsetY=12
    paper(c,0,0,w,131,code?'#30435b':'#fffdf5')
    c.shadowColor='transparent'
    for(let i=0;i<3;i++)paper(c,15+i*14,13,9,9,['#ff927f','#ffd06d','#81ce95'][i])
    c.fillStyle=code?'#fbfaf1':'#7a6c5f';c.font='900 15px Nunito, sans-serif'
    c.textAlign='center';c.fillText(code?'VS Code':'PDF',w/2,23)
    paper(c,0,34,w,1,code?'#526075':'#ebeadf')
    if(code){
      for(let i=0;i<5;i++){
        const x=i%3===0?24:43
        paper(c,x,48+i*15,38,6,['#f2b1cc','#91cecb','#b8a0de'][i%3])
        paper(c,x+48,48+i*15,42+i*10,6,i%2?'#fbd484':'#95adcc')
      }
    }else{
      paper(c,19,51,61,58,'#ffebde',8)
      Flora.flower(c,'tulip',49,101,1.13,1,-.14)
      for(let i=0;i<4;i++)paper(c,97,52+i*16,i===3?58:w-121,6,i?'#e9e2d3':'#cbad98')
    }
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
    clearTimeout(timer)
    if($('#garden').hidden)return
    started=previous=performance.now()
    animator=new Rig.Animator()
    background=document.createElement('canvas')
    background.width=1280;background.height=940
    const bg=background.getContext('2d')
    bg.scale(2,2);landscape(bg,settings.scene===2?2:0)
    mock(bg,58,212,228,true);mock(bg,358,181,218,false)
    paint()
  }
  function paint(){
    if($('#garden').hidden)return
    const c=$('#gardenPreview').getContext('2d'),now=performance.now(),g=settings.garden
    const calm=matchMedia('(prefers-reduced-motion: reduce)').matches
    const t=calm?0:(now-started)/1000
    c.setTransform(1,0,0,1,0,0);c.drawImage(background,0,0)
    c.scale(2,2)
    const rule=app=>g.rules.find(r=>r.app.toLowerCase()===app)?.plant||g.flower
    const plots=[{seeds:[71,116,232,272],plant:rule('vs code'),root:212,height:131,width:228,born:started-350},
      {seeds:[374,424,511,561],plant:rule('pdf'),root:181,height:131,width:218,born:started-280}].filter(p=>p.plant!=='none')
    const links=g.bridges&&plots.length===2?[{line:[272,212,374,181],plant:g.flower,born:started-50}]:[]
    Flora.draw(c,{plots,links,density:g.density,butterflies:g.butterflies},now,t,calm)
    if(g.visits)companion(c,animator,settings.pet,settings.outfits[settings.pet],171,165,119,t,Math.min(.06,(now-previous)/1000))
    previous=now
    for(let i=0;i<18;i++){
      if(i%[0,3,2,1][g.density])continue
      Flora.flower(c,g.flower,14+i*36,399+19*Math.sin(i*1.4),1.24+.32*Math.cos(i*2),t,Math.cos(i)*.29)
    }
    if(g.butterflies)Flora.butterfly(c,315+22*Math.sin(1.7*t),121+13*Math.cos(t*1.8),t,1.28)
    bursts=bursts.filter(b=>now-b.at<3000)
    Flora.petals(c,bursts,now)
    timer=setTimeout(paint,calm&&!bursts.length?400:42)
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
