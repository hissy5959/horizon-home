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
const learnedKeys={
  "地上D": "tvDtv",
  "BS": "tvBS",
  "番組表": "tvGuide",
  "上": "tvUp",
  "左": "tvLeft",
  "決定": "tvOK",
  "右": "tvRight",
  "下": "tvDown",
  "戻る": "tvBack",
  "ホーム": "tvHome",
  "YouTube": "tvYouTube",
  "早戻し": "tvRewind",
  "再生": "tvPlay",
  "早送り": "tvForward",
  "前へ": "tvPrevious",
  "一時停止": "tvPause",
  "次へ": "tvNextTrack",
  "録画": "tvRecord",
  "停止": "tvStop",
  "録画リスト": "tvList",
  "入力切替": "tvInput",
  "消音": "tvMute"
}
const tvKeys={...learnedKeys,'CH ＋':'tvNext','CH −':'tvPrev','音量 ＋':'tvVolumeUp','音量 −':'tvVolumeDown'}
for(let i=1;i<=12;i++)tvKeys[i+'チャンネル']='tvChannel'+i
const allowed=new Set([...Object.values(tvKeys),'lightOn','lightOff','airconOn','airconOff','tvOn'])
let busy=false
// Drop blocked taps without moving the fixed post-response deadline.
let tvPending=false, tvReadyAt=0, tvTimer
const tvQuietMs=900
function updateTvLock(){
 clearTimeout(tvTimer)
 const delay=tvReadyAt-performance.now()
 const locked=tvPending||delay>0
 remote.classList.toggle('waiting',locked)
 remote.querySelectorAll('#keys button,.controls button').forEach(btn=>{
  if(locked)btn.setAttribute('aria-disabled','true')
  else btn.removeAttribute('aria-disabled')
 })
 if(locked&&!tvPending)tvTimer=setTimeout(updateTvLock,Math.ceil(delay))
}
function quietTv(){
 tvReadyAt=performance.now()+tvQuietMs
 updateTvLock()
}
function eventClock(e){
 return e.timeStamp>1e12?e.timeStamp-performance.timeOrigin:e.timeStamp
}
const pressedAt=new WeakMap()
remote.addEventListener('pointerdown',e=>{
 const key=e.target.closest('#keys button,.controls button')
 if(!connected||!key)return
 pressedAt.set(key,eventClock(e))

},true)
remote.addEventListener('click',e=>{
 const key=e.target.closest('#keys button,.controls button')
 if(!connected||!key)return
 const at=e.detail&&pressedAt.has(key)?pressedAt.get(key):eventClock(e)
 pressedAt.delete(key)
 if(tvPending||at<tvReadyAt||performance.now()-at>1200||document.hidden){
  e.stopImmediatePropagation()
  e.preventDefault()
  const status=el('#status')
  status.dataset.skipped='true'
  clearTimeout(status.skippedTimer)
  status.skippedTimer=setTimeout(()=>delete status.dataset.skipped,1200)
 }
},true)
function feedback(text){
 const target=remote.open?el('#status'):el('#notice')
 target.textContent=text
 clearTimeout(target.timer)
 target.timer=setTimeout(()=>target.textContent='',4500)
}
async function command(action,label,apply=()=>{}){
 if(busy)return feedback('送信中です。完了までお待ちください')
 if(!connected){
  apply()
  feedback('操作見本　'+label+'（未送信）')
  return
 }
 if(!allowed.has(action))return feedback(label+' は未接続です')
 const custom=Object.values(learnedKeys).includes(action)
 if(action==='tvRecord'&&!confirm('テレビに録画開始の命令を送りますか？'))return
 const isTv=action.startsWith('tv')
 if(isTv){
  if(tvPending||performance.now()<tvReadyAt)return
  delete el("#status").dataset.skipped
  tvPending=true
  updateTvLock()
 }
 busy=true
 const started=performance.now()
 const duration=()=>((performance.now()-started)/1000).toFixed(1)+'秒'
 const pendingText=()=>feedback(label+'　応答待ち '+duration())
 feedback(label+' 送信中')
 const progress=isTv?setInterval(pendingText,1000):null
 const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),24000)
 try{
  const r=await fetch('/device/control',{method:'POST',credentials:'same-origin',redirect:'error',cache:'no-store',signal:ctl.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({action})})
  if(r.status===401){location.replace('/setup');return}
  const d=await r.json()
  if(!r.ok||!d.ok||d.action!==action){
   if(custom)return feedback('送信未確認　学習名「'+(action==='tvOK'?'OK':action==='tvDtv'?'地上D':label)+'」を確認してください')
   throw Error()
  }
  if(d.mode==='dry-run')return feedback('テスト成功（未送信）')
  apply()
  feedback(label+' '+duration()+(custom?'　学習キー送信済み（反応は未確認）':' 送信済み（状態未確認）'))
 }catch{feedback('結果不明。実機を確認してください')}
 finally{
  clearInterval(progress);clearTimeout(timer);busy=false
  if(isTv){tvPending=false;quietTv()}
 }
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

let airSent=null
function prepareControls(){
 if(!connected)return
 if(devices[0]===null){
  el('#lamp span').textContent='照明・点灯する'
  el('#lamp').dataset.mode='2'
 }
 {
  const btn=el('#air')
  btn.removeAttribute('data-action')
  btn.removeAttribute('aria-pressed')
  btn.setAttribute('aria-haspopup','dialog')
  btn.lastChild.textContent='エアコン'+(airSent===null?'':'・'+(airSent?'ON':'OFF'))
  btn.setAttribute('aria-pressed',airSent===true)
  btn.onclick=()=>{
   if(busy)return
   const dlg=document.createElement('dialog')
   dlg.className='deviceChoice'
   dlg.innerHTML=`<div class=row><b>エアコン</b><button class=right aria-label="閉じる">×</button></div>
   <div class=choices><button>ON</button><button>OFF</button></div>
   <small>表示は最後の送信内容です。実際の状態は確認できません。</small>`
   dlg.querySelector('.right').onclick=()=>dlg.close()
   dlg.querySelectorAll('.choices button:enabled').forEach((key,n)=>{
    key.onclick=()=>{
     dlg.close()
     command(n?'airconOff':'airconOn','エアコン '+key.textContent,()=>{
      airSent=!n
      if(p===0)prepareControls()
     })
    }
   })
   dlg.onclose=()=>dlg.remove()
   document.body.append(dlg);dlg.showModal()
  }
 }
 const sleep=el('.devices > button:last-child')
 sleep.disabled=true
 sleep.setAttribute('aria-label','おやすみ 未接続')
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
