const cameras=[
      { name: '嵐山・渡月橋（京都）',           id: '2WB7nCKjijg' },
      { name: '竹林の小径（京都）',             id: 'JLlY6Cg17cc' },
      { name: '京都駅前（京都）',               id: 'ABJKHT5ZrF4' },
      { name: '伏見稲荷（京都）',               id: 'evMpyQnPwxQ' },
      { name: '浅草・宝蔵門（東京）',           id: 'NsFHt76uwh8' },
      { name: '東京駅・丸の内（東京）',         id: 'ZN4gh5IOowM' },
      { name: 'お台場・レインボーブリッジ（東京）', id: 'V1rDmWK4Dd8' },
]
function cameraCard(full){
 const cam=cameras[c]
 const url='https://www.youtube.com/embed/'+cam.id+'?enablejsapi=1&autoplay=1&mute=1&playsinline=1&rel=0&origin='+encodeURIComponent(location.origin)
 const player=location.protocol==='file:'?'ライブ映像はWeb版で再生できます':
  `<iframe onload="watchCamera(this)" title="${cam.name}" src="${url}" referrerpolicy="strict-origin-when-cross-origin" allow="autoplay; fullscreen" allowfullscreen></iframe>`
 return `<div class="camera ${full?'scene':'tile'}">${player}
 <button onclick="${full?'nextCamera()':'go(2)'}">${cam.name}　${c+1}/${cameras.length}　${full?'次へ →':'↗'}</button></div>`
}
function nextCamera(){
 c=(c+1)%cameras.length
 if(el('.camera'))el('.camera').outerHTML=cameraCard(p===2)
}
setInterval(nextCamera,600000)

// Only the authenticated dashboard build may send commands. Previews stay inert.
const enableDevices=false
const connected=enableDevices&&location.origin==='https://horizon-home-control-test.hissy5599.workers.dev'&&location.pathname==='/dashboard'
const allowed=new Set(['lightOn','lightOff','airconOn','airconOff','tvOn'])
let busy=false
function feedback(text){
 const target=remote.open?el('#status'):el('#notice')
 target.textContent=text
 clearTimeout(target.timer)
 target.timer=setTimeout(()=>target.textContent='',4500)
}
async function command(action,label,apply=()=>{}){
 if(busy)return
 if(!connected){
  apply()
  feedback('操作見本　'+label+'（未送信）')
  return
 }
 if(!allowed.has(action))return feedback(label+' は未接続です')
 busy=true
 feedback(label+' 送信中')
 const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),24000)
 try{
  const r=await fetch('/device/control',{method:'POST',credentials:'same-origin',redirect:'error',cache:'no-store',signal:ctl.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({action})})
  if(r.status===401){location.replace('/setup');return}
  const d=await r.json()
  if(!r.ok||!d.ok||d.action!==action)throw Error()
  if(d.mode==='dry-run')return feedback('テスト成功（未送信）')
  apply()
  feedback(label+' 送信済み（状態未確認）')
 }catch{feedback('結果不明。実機を確認してください')}
 finally{clearTimeout(timer);busy=false}
}
function light(){
 const next=connected?(devices[0]===0?2:0):(devices[0]+1)%3
 command(['lightOn',null,'lightOff'][next],'照明・'+modes[next],()=>{
  devices[0]=next
  if(el('#lamp')){
   el('#lamp').dataset.mode=next
   el('#lamp span').textContent='照明・'+modes[next]
  }
 })
}
function air(){
 const next=!devices[1]
 command(next?'airconOn':'airconOff',next?'エアコン ON':'エアコン OFF',()=>{
  devices[1]=next
  el('#air')?.setAttribute('aria-pressed',next)
 })
}
if(connected){
 const logout=document.createElement('button')
 logout.textContent='ログアウト'
 logout.onclick=async()=>{
  if(busy||!confirm('この端末の登録を解除しますか？'))return
  try{
   const r=await fetch('/device/logout',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:'{}'})
   if(!r.ok)throw Error()
   location.replace('/setup')
  }catch{feedback('登録解除を確認できません')}
 }
 el('header').append(logout)
}
function watchCamera(frame){
 const deadline=Date.now()+12000
 function finish(failed){
  clearInterval(timer)
  window.removeEventListener('message',receive)
  if(failed&&frame.isConnected){
   const message=document.createElement('span')
   message.textContent='映像を開けません　'+(p===2?'次のカメラをお試しください':'タップしてカメラを選択')
   frame.replaceWith(message)
  }
 }
 function receive(e){
  if(e.source!==frame.contentWindow||e.origin!=='https://www.youtube.com')return
  try{
   const data=JSON.parse(e.data)
   if(data.event==='onError')finish(true)
   if(data.event==='onReady'||data.event==='initialDelivery')finish(false)
  }catch{}
 }
 window.addEventListener('message',receive)
 const timer=setInterval(()=>{
  if(!frame.isConnected||Date.now()>deadline)return finish(true)
  frame.contentWindow.postMessage(JSON.stringify({event:'listening',id:'camera'}),'https://www.youtube.com')
 },500)
}

function prepareControls(){
 if(!connected)return
 const options=[['#lamp','照明','点灯','消灯','light'],['#air','エアコン','ON','OFF','aircon']]
 for(const [selector,label,on,off,action] of options){
  const old=el(selector)
  const box=document.createElement('div')
  box.className='switchBox'
  box.innerHTML=`<span>${label}</span><div><button>${on}</button><button>${off}</button></div>`
  box.querySelectorAll('button').forEach((btn,i)=>{
   btn.setAttribute('aria-label',label+btn.textContent)
   btn.onclick=()=>command(action+(i?'Off':'On'),label+' '+btn.textContent)
  })
  old.replaceWith(box)
 }
 const sleep=el('.devices > button:last-child')
 sleep.disabled=true
 sleep.lastChild.textContent='未接続'
}
if(connected){
 const shade=document.createElement('div')
 shade.style.cssText='position:fixed;inset:0;pointer-events:none;background:black;z-index:30'
 document.body.append(shade)
 function dim(){
  const [h,m]=time().split(':').map(Number)
  const min=h*60+m
  shade.style.opacity=.42*Math.min(1,Math.max(0,(min-1320)/30,(360-min)/30))
 }
 dim();setInterval(dim,60000)
 const draft=document.createElement('button')
 draft.hidden=true
 draft.style.cssText='position:fixed;top:12%;z-index:12;padding:1em;background:#125365;border-radius:1em'
 document.body.append(draft)
 async function checkDraft(first){
  try{
   const res=await fetch('https://horizon-home-proxy.hissy5599.workers.dev/note-draft')
   if(!res.ok)return
   const d=await res.json()
   if(!d?.id)return
   if(first){localStorage.setItem('noteDraftSeenId',d.id);return}
   if(localStorage.getItem('noteDraftSeenId')===String(d.id))return
   draft.textContent='noteの下書きができました　'+d.title
   draft.hidden=false
   draft.onclick=()=>{
    localStorage.setItem('noteDraftSeenId',d.id)
    draft.hidden=true
    window.open(/^https:\/\/note\.com\//.test(d.url)?d.url:'https://note.com/','_blank','noopener,noreferrer')
   }
  }catch{}
 }
 checkDraft(true);setInterval(()=>checkDraft(false),900000)
}
