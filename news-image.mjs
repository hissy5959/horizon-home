// Deploy as horizon-news-image on the same workers.dev account as the RSS proxy.
const google = 'https://news.google.com';
const headers = {'Access-Control-Allow-Origin':'*'};

async function publisher(id, signal) {
  const page = await fetch(google+'/rss/articles/'+id+'?hl=ja&gl=JP&ceid=JP:ja',
    {signal, redirect:'manual'});
  if (page.status >= 300 && page.status < 400) return page.headers.get('location');
  if (!page.ok) return null;
  // Google News wraps publisher URLs. Its internal RPC may change.
  const html = await page.text();
  const signature = html.match(/data-n-a-sg="([^"]+)"/)?.[1];
  const time = Number(html.match(/data-n-a-ts="(\d+)"/)?.[1]);
  if (!signature || !time) return null;
  const context = [['ja','JP',['FINANCE_TOP_INDICES','WEB_TEST_1_0_0'],null,null,1,1,'JP:ja',null,180,null,null,null,null,null,0,null,null,[1608992183,723341000]],'ja','JP',1,[2,3,4,8],1,0,'655000234',0,0,null,0];
  const request = JSON.stringify(['garturlreq',context,id,time,signature]);
  const res = await fetch(google+'/_/DotsSplashUi/data/batchexecute?rpcids=Fbv4je',{
    method:'POST',signal,redirect:'error',
    body:new URLSearchParams({'f.req':JSON.stringify([[['Fbv4je',request,null,'generic']]])})
  });
  if (!res.ok) return null;
  for (const line of (await res.text()).split('\n')) {
    if (!line.startsWith('[[')) continue;
    const row = JSON.parse(line).find(r=>r[1]==='Fbv4je');
    if (row?.[2]) return JSON.parse(row[2])[1];
  }
}

function external(value, base) {
  if (!value) return null;
  const u = new URL(value,base);
  if (u.protocol !== 'https:' || u.username || u.password || u.port ||
      !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(u.hostname) ||
      /(^|\.)(localhost|local|internal|google\.com|workers\.dev)$/.test(u.hostname)) return null;
  return u.href;
}

// Match the exact Google News ID and only use the image inside that record.
function thumbnails(html) {
  const images = Object.create(null);
  for (const match of html.matchAll(/\[13,\[13,"([\w-]+)"\]/g)) {
    const record = html.slice(match.index+match[0].length,match.index+4096).split('[12,[12,')[0].split('[13,[13,')[0];
    const field = record?.match(/\[\["\/attachments\/[^\[\]]{1,3000}\]\]/);
    if (!field) continue;
    try {
      const image = external(JSON.parse(field[0])[0][13]);
      if (image) images[match[1]] = image;
    } catch {}
  }
  return images;
}

async function homeImage(request,id,signal) {
  const key = new Request(new URL('/_index/home',request.url));
  const cached = await caches.default.match(key);
  if (cached) return Object.entries(await cached.json()).find(([key])=>key===id)?.[1];
  const res = await fetch(google+'/home?hl=ja&gl=JP&ceid=JP:ja',{signal});
  const images = res.ok ? thumbnails(await res.text()) : {};
  await caches.default.put(key,Response.json(images,{headers:{'Cache-Control':'public, max-age=300'}}));
  return images[id];
}

async function lookup(id, signal) {
  const url = external(await publisher(id,signal));
  if (!url) return null;
  return metadataImage(url,signal);
}

async function metadataImage(url,signal) {
  // Only request the publisher URL returned by Google. Never follow arbitrary redirects.
  const article = await fetch(url,{signal,redirect:'manual',headers:{Accept:'text/html'}});
  if (!article.ok || !article.headers.get('content-type')?.includes('text/html')) return null;
  let og, twitter;
  const reader = new HTMLRewriter().on('meta',{element(el){
    const key = (el.getAttribute('property') || el.getAttribute('name') || '').toLowerCase();
    if (key==='og:image' || key==='og:image:secure_url') og ||= el.getAttribute('content');
    if (key==='twitter:image') twitter ||= el.getAttribute('content');
  }}).transform(article).body.getReader();
  try {
    for (let size=0; !og && size<524288;) {
      const {done,value}=await reader.read();
      if (done) break;
      size+=value.byteLength;
    }
  } finally { await reader.cancel(); }
  return external(og,url) || external(twitter,url);
}

// Keep each headline and image together. Only fetch numeric Yahoo pickup pages.
async function topFeed(request,ctx) {
  const key = new Request(new URL('/top',request.url));
  const cached = await caches.default.match(key);
  if (cached) return cached;
  const ctl = new AbortController();
  const timer = setTimeout(()=>ctl.abort(),5500);
  try {
    const res = await fetch('https://news.yahoo.co.jp/rss/topics/top-picks.xml',{signal:ctl.signal});
    if (!res.ok) throw Error();
    const xml = await res.text();
    const items = await Promise.all((xml.match(/<item>[\s\S]*?<\/item>/g)||[]).slice(0,8).map(async item=>{
      const link = item.match(/<link>(https:\/\/news\.yahoo\.co\.jp\/pickup\/\d+)(?:\?source=rss)?<\/link>/)?.[1];
      if (!link) return '';
      const image = await metadataImage(link+'?source=rss',ctl.signal).catch(()=>null);
      if (!image || !image.startsWith('https://news-pctr.c.yimg.jp/')) return '';
      return item.replace('</item>',()=>'<enclosure type="image/jpeg" url="'+image.replaceAll('&','&amp;')+'"/></item>');
    }));
    if (!items.some(Boolean)) throw Error();
    const body = xml.slice(0,xml.indexOf('<item>'))+items.join('')+'</channel></rss>';
    const response = new Response(body,{headers:{...headers,'Content-Type':'application/rss+xml; charset=utf-8','Cache-Control':'public, max-age=600'}});
    ctx.waitUntil(caches.default.put(key,response.clone()));
    return response;
  } catch {
    return new Response(null,{status:503,headers});
  } finally { clearTimeout(timer); }
}

export default {
  async fetch(request,env,ctx) {
    const path = new URL(request.url).pathname;
    if (request.method==='GET' && path==='/top') return topFeed(request,ctx);
    if (request.method!=='GET' || !/^\/[a-zA-Z0-9_-]{12,2048}$/.test(path))
      return new Response(null,{status:404,headers});
    const key = new Request(new URL('/v2'+path,request.url));
    const cached = await caches.default.match(key);
    if (cached) return cached;
    const controller = new AbortController();
    const timer = setTimeout(()=>controller.abort(),6500);
    let image = null;
    try { image = await homeImage(request,path.slice(1),controller.signal).catch(()=>null) || await lookup(path.slice(1),controller.signal) || null; }
    catch { image = null; }
    finally { clearTimeout(timer); }
    const response = Response.json({image},{headers:{...headers,'Cache-Control':'public, max-age='+(image?21600:600)}});
    ctx.waitUntil(caches.default.put(key,response.clone()));
    return response;
  }
};
