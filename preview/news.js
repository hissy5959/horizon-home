const liveStart=stories.length, imageStart=pics.length
function escapeNews(s){
 const span=document.createElement('span')
 span.textContent=s
 return span.innerHTML
}
function age(j){
 if(j<liveStart)return '見本'
 const mins=Math.max(0,Math.floor((Date.now()-stories[j][5])/60000))
 return mins<60?mins+'分前':Math.floor(mins/60)+'時間前'
}
async function fetchTop(){
 const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),12000)
 try{
  const res=await fetch('https://horizon-news-image.hissy5599.workers.dev/top',{signal:ctl.signal,cache:'no-store'})
  if(!res.ok)return
  const doc=new DOMParser().parseFromString(await res.text(),'application/xml')
  const entries=[]
  for(const item of doc.querySelectorAll('item')){
   const field=k=>item.querySelector(k)?.textContent.trim()
   const title=field('title'),link=field('link'),date=Date.parse(field('pubDate'))
   if(!title||!link?.startsWith('https://news.yahoo.co.jp/')||!Number.isFinite(date)||entries.some(e=>e.link===link))continue
   const src=item.querySelector('enclosure')?.getAttribute('url')
   const img=new Image()
   if(src?.startsWith('https://')&&!/[\s"'()<>\\]/.test(src))img.src=src
   entries.push({title,link,date,img})
   if(entries.length===12)break
  }
  if(!entries.length)return
  await Promise.race([Promise.allSettled(entries.map(e=>e.img.decode())),new Promise(done=>setTimeout(done,4000))])
  while(reader.open)await new Promise(done=>reader.addEventListener('close',done,{once:true}))
  stories.length=liveStart
  pics.length=imageStart
  order.length=0
  for(const {title,link,date,img} of entries){
   const ok=img.naturalWidth>0
   const id=ok?pics.push(img.src)-1:0
   order.push(stories.length)
   stories.push([ok?'トップ':'トップ・イメージ',title,id,'Yahoo!ニュース',link,date])
  }
  homeId=order[0];shown=order.slice(0,5);nextIndex=5%order.length
  homeSeconds=0;side=1
  el('#ticker strong').textContent='NEWS'
  el('#track').innerHTML=order.map(j=>`<button onclick="readStory(${j})"><b>【トップ】</b>${escapeNews(stories[j][1])}</button>`).join('').repeat(2)
  if(p===0)el('.headline').outerHTML=homeCard()
  if(p===1&&category==='トップ')el('.press').outerHTML=magazine()
 }catch{ /* Keep the last feed or labelled examples. */ }
 finally{clearTimeout(timer)}
}
fetchTop()
setInterval(fetchTop,600000)
