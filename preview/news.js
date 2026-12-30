const feeds=new Map(), TOP_FEED='トップ'
let loading=false, pendingFeeds=new Set(categories)
function escapeNews(s){
 const span=document.createElement('span')
 span.textContent=s
 return span.innerHTML
}
function age(j){
 const mins=Math.max(0,Math.floor((Date.now()-stories[j][5])/60000))
 return mins<60?mins+'分前':Math.floor(mins/60)+'時間前'
}
async function feed(k){
 const query=k==='セール'?'Amazon セール when:7d':k+' when:1d'
 const google=k===TOP_FEED?'https://news.google.com/rss?hl=ja&gl=JP&ceid=JP:ja':
 'https://news.google.com/rss/search?q='+encodeURIComponent(query)+'&hl=ja&gl=JP&ceid=JP:ja'
 const urls=['https://horizon-home-proxy.hissy5599.workers.dev/rss?url=','https://api.allorigins.win/raw?url=','https://api.codetabs.com/v1/proxy?quest='].map(prefix=>prefix+encodeURIComponent(google))
 if(k===TOP_FEED)urls.unshift('https://horizon-news-image.hissy5599.workers.dev/top')
 for(const url of urls){
  const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),10000)
  try{
   const res=await fetch(url,{signal:ctl.signal,cache:'no-store'})
   if(!res.ok)continue
   const doc=new DOMParser().parseFromString(await res.text(),'application/xml')
   const entries=[]
   for(const item of doc.querySelectorAll('item')){
    const field=name=>item.querySelector(name)?.textContent.trim()
    const title=field('title'),link=field('link'),date=Date.parse(field('pubDate'))
    if(!title||!link||!Number.isFinite(date)||entries.some(e=>e.link===link||e.title===title))continue
    if(k==='ガジェット'&&title.includes('攻略'))continue
    const origin=new URL(link).origin
    if(!['https://news.yahoo.co.jp','https://news.google.com'].includes(origin))continue
    const src=item.querySelector('enclosure')?.getAttribute('url')||item.getElementsByTagNameNS('*','thumbnail')[0]?.getAttribute('url')
    const img=new Image()
    if(src?.startsWith('https://')&&!/[\s"'()<>\\]/.test(src))img.src=src
    entries.push({title,link,date,img,source:field('source')||(origin.includes('yahoo')?'Yahoo!ニュース':'Google ニュース')})
    if(entries.length===10)break
   }
   if(!entries.length)continue
   await Promise.race([Promise.allSettled(entries.map(e=>e.img.decode())),new Promise(done=>setTimeout(done,4000))])
   feeds.set(k,entries.sort((a,b)=>b.date-a.date))
   return
  }catch{ /* Retain the last successful response. */ }
  finally{clearTimeout(timer)}
 }
}
function publish(){
 stories.length=0;pics.length=13;order.length=0
 for(const k of categories){
  for(const e of feeds.get(k)||[]){
   const ok=e.img.naturalWidth>0
   const id=ok?pics.push(e.img.src)-1:[0,2,4,8,10,12,11][categories.indexOf(k)]
   if(k===TOP_FEED)order.push(stories.length)
   stories.push([k,e.title,id,e.source,e.link,e.date,ok?'':'・イメージ'])
  }
 }
 if(!order.length)order.push(...stories.map((_,i)=>i))
 homeId=order[0];shown=order.slice(0,5);nextIndex=5%Math.max(1,order.length)
 side=1;homeSeconds=0
 el('#ticker strong').textContent='NEWS'
 el('#track').innerHTML=stories.length?stories.map(([k,title],j)=>`<button onclick="readStory(${j})"><b>【${k}】</b>${escapeNews(title)}</button>`).join('').repeat(2):'ニュースを取得できません'
 if(p===0)el('.headline').outerHTML=homeCard()
 if(p===1)el('.press').outerHTML=magazine()
}
async function updateNews(){
 if(loading)return
 loading=true;pendingFeeds=new Set(categories)
 try{
  for(let i=0;i<categories.length;i+=i===0?1:2){
   await Promise.all(categories.slice(i,i+(i===0?1:2)).map(async k=>{await feed(k);pendingFeeds.delete(k)}))
   if(reader.open)await new Promise(done=>reader.addEventListener('close',done,{once:true}))
   publish()
  }
 }finally{loading=false}
}
setInterval(updateNews,600000)
