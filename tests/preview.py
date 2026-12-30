from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 a=b.new_page(viewport={'width':1024,'height':768});a.set_default_timeout(10000)
 errors=[];posts=[]
 a.on('pageerror',lambda e:errors.append(str(e)[:100]))
 xml='<rss><channel>'+''.join(f'<item><title>記事{i}</title><link>https://news.google.com/articles/{i}</link><pubDate>Wed, 30 Dec 2026 02:18:51 GMT</pubDate></item>' for i in range(8))+'</channel></rss>'
 def respond(r):
  url=r.request.url
  if r.request.method=='POST':posts.append(url)
  if url=='http://localhost/':return r.fulfill(path=str(Path(__file__).resolve().parents[1]/'preview'/'index.html'))
  if url in ['http://localhost/'+f for f in ['integrations.js','data.js','news.js']]:return r.fulfill(path=str(Path(__file__).resolve().parents[1]/'preview'/url.split('/')[-1]))
  if url.startswith('http://localhost/assets/') and '..' not in url:return r.fulfill(path=str(Path(__file__).resolve().parents[1]/'preview'/'assets'/url.split('/')[-1]))
  if 'rss?' in url or url.endswith('/top'):return r.fulfill(body=xml,headers={'Access-Control-Allow-Origin':'*'})
  return r.abort()
 a.route('**/*',respond)
 a.goto('http://localhost/',wait_until='domcontentloaded')
 a.wait_for_timeout(1000)
 print(errors,a.evaluate("Array.from(feeds.keys())"))
 assert a.evaluate("feeds.size===7")
 a.evaluate("el('#lamp').click();el('#air').click();remote.showModal();panel(1);el('#keys button').click();remote.close();go(1);for(let i=0;i<70;i++)advanceNews()")
 assert a.evaluate('devices[0]===1&&devices[1]&&new Set(shown).size===5')
 a.evaluate("selectCategory('AI');el('.spread button').click()")
 assert a.evaluate("reader.open&&reader.innerText.includes('AI')")
 a.evaluate('reader.close();go(2);nextCamera()')
 assert a.evaluate("el('iframe').src.includes(cameras[1].id)")
 a.evaluate("go(3)")
 a.wait_for_timeout(1200)
 print(a.evaluate('el("video")?.currentTime'),errors,posts)
 assert not errors and not posts
