const ICONS = {
  sun: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5" fill="#ffd76a"/><g stroke="#ffd76a" stroke-width="2" stroke-linecap="round"><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M19.1 4.9l-1.8 1.8M6.7 17.3l-1.8 1.8"/></g></svg>',
  sunCloud: '<svg viewBox="0 0 24 24"><circle cx="8" cy="7" r="3.4" fill="#ffd76a"/><path d="M8 21a4.5 4.5 0 1 1 .7-8.93A5.5 5.5 0 0 1 19.2 13 3.9 3.9 0 0 1 18.5 21H8z" fill="#cfd8e3"/></svg>',
  cloud: '<svg viewBox="0 0 24 24"><path d="M7 19a5 5 0 1 1 .8-9.92A6 6 0 0 1 19.5 11 4.25 4.25 0 0 1 18.5 19H7z" fill="#cfd8e3"/></svg>',
  fog: '<svg viewBox="0 0 24 24"><path d="M7 13a5 5 0 1 1 .8-9.92A6 6 0 0 1 19.5 5 4.25 4.25 0 0 1 18.5 13H7z" fill="#cfd8e3"/><g stroke="#9fb6cc" stroke-width="1.8" stroke-linecap="round"><path d="M5 17h14M7 21h10"/></g></svg>',
  drizzle: '<svg viewBox="0 0 24 24"><path d="M7 15a5 5 0 1 1 .8-9.92A6 6 0 0 1 19.5 7 4.25 4.25 0 0 1 18.5 15H7z" fill="#cfd8e3"/><g stroke="#6ec3ff" stroke-width="1.8" stroke-linecap="round"><path d="M9 18.5h.01M13 18.5h.01M17 18.5h.01M11 21.5h.01M15 21.5h.01"/></g></svg>',
  rain: '<svg viewBox="0 0 24 24"><path d="M7 15a5 5 0 1 1 .8-9.92A6 6 0 0 1 19.5 7 4.25 4.25 0 0 1 18.5 15H7z" fill="#cfd8e3"/><path d="M8 17.5l-1.2 2.5M13 17.5l-1.2 2.5M18 17.5l-1.2 2.5" stroke="#6ec3ff" stroke-width="1.8" stroke-linecap="round"/></svg>',
  snow: '<svg viewBox="0 0 24 24"><path d="M7 15a5 5 0 1 1 .8-9.92A6 6 0 0 1 19.5 7 4.25 4.25 0 0 1 18.5 15H7z" fill="#cfd8e3"/><g fill="#eaf4ff"><circle cx="8.5" cy="19" r="1.3"/><circle cx="13" cy="21" r="1.3"/><circle cx="17.5" cy="19" r="1.3"/></g></svg>',
  thunder: '<svg viewBox="0 0 24 24"><path d="M7 14a5 5 0 1 1 .8-9.92A6 6 0 0 1 19.5 6 4.25 4.25 0 0 1 18.5 14H7z" fill="#cfd8e3"/><path d="M12.5 13.5L9.8 18h2.4l-1.5 4 4.3-5.4h-2.5l1.7-3.1h-1.7z" fill="#ffd76a"/></svg>',
};
function iconFor(code){
  if (code === 0) return ICONS.sun;
  if (code === 1) return ICONS.sunCloud;
  if (code === 2 || code === 3) return ICONS.cloud;
  if (code === 45 || code === 48) return ICONS.fog;
  if (code >= 51 && code <= 57) return ICONS.drizzle;
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return ICONS.rain;
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return ICONS.snow;
  if (code >= 95) return ICONS.thunder;
  return ICONS.cloud;
}

const forecastURL='https://api.open-meteo.com/v1/forecast?latitude=35.0116&longitude=135.7681&timezone=Asia%2FTokyo&wind_speed_unit=ms&forecast_days=8&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&hourly=temperature_2m,weather_code,is_day'
const readings={weather:null,room:null}
const messages={weather:'取得中',room:'取得中'}
const labels={sun:'晴れ',sunCloud:'晴れ',cloud:'曇り',fog:'霧',drizzle:'霧雨',rain:'雨',snow:'雪',thunder:'雷雨'}
function condition(code,day=1){
 if(!Number.isFinite(code))return ['—','']
 const icon=iconFor(code)
 const label=labels[Object.keys(ICONS).find(k=>ICONS[k]===icon)]||'曇り'
 return [label,!day&&code<=1?'<svg viewBox="0 0 24 24"><path fill="#ffe89c" d="M19 17A10 10 0 0 1 8 2a10.5 10.5 0 1 0 11 15Z"/></svg>':icon]
}
function val(n,suffix='°',digits=0){return Number.isFinite(n)?n.toFixed(digits)+suffix:'—'}
function renderData(){
 const room=readings.room,w=readings.weather
 const roomEl=el('#roomReading')
 if(roomEl)roomEl.textContent=room?'室温 '+val(room.temperature,'°C',1)+'　湿度 '+val(room.humidity,'%'):'室内 '+messages.room
 const card=el('.weather'),rows=week.querySelector('tbody')
 if(!w){
  el('#mini').textContent='京都　'+messages.weather
  rows.innerHTML='<tr><td colspan="5">'+messages.weather+'</td></tr>'
  if(card){card.classList.add('pending');el('#conditions').textContent=messages.weather;el('.stats').replaceChildren();el('.hours').replaceChildren()}
  return
 }
 const {current:c,daily:d,hourly:h}=w
 const [label,icon]=condition(c.weather_code,c.is_day)
 el('#mini').innerHTML=icon+' 京都 '+val(c.temperature_2m)
 rows.innerHTML=d.time.slice(1,8).map((date,j)=>{
  const i=j+1,day=new Date(date+'T00:00:00Z'),[desc,svg]=condition(d.weather_code[i])
  return `<tr><td>${day.getUTCMonth()+1}/${day.getUTCDate()}（${'日月火水木金土'[day.getUTCDay()]}）${j?'':'<b>明日</b>'}</td><td>${svg}${desc}</td><td>${val(d.temperature_2m_max[i])}</td><td>${val(d.temperature_2m_min[i])}</td><td>${val(d.precipitation_probability_max[i],'%')}</td></tr>`
 }).join('')
 if(!card)return
 card.classList.remove('pending')
 card.style.backgroundImage=c.is_day&&c.weather_code<=1?'':'linear-gradient(90deg,#0a213ac9,#0d274791),url('+pics[c.is_day?0:5]+')'
 el('#conditions').innerHTML=`<span class=temp>${val(c.temperature_2m,'')}<sup>°C</sup></span><span style="font-size:2vw">${label}</span><dl class=outside><dt>体感温度</dt><dd>${val(c.apparent_temperature,'°C')}</dd><dt>湿度</dt><dd>${val(c.relative_humidity_2m,'%')}</dd><dt>風速</dt><dd>${val(c.wind_speed_10m,' m/s',1)}</dd></dl>`
 el('.stats').innerHTML=`<span>最高 <em style="color:#ffcb9f">${val(d.temperature_2m_max[0])}</em></span><span>最低 <em style="color:#a2ddff">${val(d.temperature_2m_min[0])}</em></span><span>降水確率 <em>${val(d.precipitation_probability_max[0],'%')}</em></span>`
 const first=h.time.findIndex(x=>x>=c.time)
 el('.hours').innerHTML=Array.from({length:5},(_,k)=>{
  const i=first+k*3
  return `<div><small>${Number(h.time[i].slice(11,13))}時</small>${condition(h.weather_code[i],h.is_day[i])[1]}${val(h.temperature_2m[i])}</div>`
 }).join('')
}
async function loadReading(key,url){
 const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),12000)
 try{
  const response=await fetch(url,{signal:ctl.signal,credentials:'omit',cache:'no-store'})
  if(!response.ok)throw Error()
  const data=await response.json()
  if(key==='weather'){
   if(!Number.isFinite(data.current?.temperature_2m)||data.daily.time.length<8||!data.hourly.time.length||data.current_units.wind_speed_10m!=='m/s')throw Error()
  }else if(!Number.isFinite(data.temperature))throw Error()
  readings[key]=data
  renderData()
 }catch{
  readings[key]=null
  messages[key]='取得できません'
  renderData()
 }finally{clearTimeout(timer)}
}
function startData(){
 const weather=()=>loadReading('weather',forecastURL)
 const room=()=>loadReading('room','https://horizon-home-proxy.hissy5599.workers.dev/')
 weather();room()
 setInterval(weather,900000);setInterval(room,300000)
}
