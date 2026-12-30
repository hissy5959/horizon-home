from playwright.sync_api import sync_playwright
from pathlib import Path
from json import loads
origin='https://horizon-home-control-test.hissy5599.workers.dev'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 a=b.new_page(viewport={'width':1024,'height':768})
 a.set_default_timeout(3500)
 errors=[];posts=[]
 a.on('pageerror',lambda e:errors.append(str(e)[:120]))
 def respond(r):
  url=r.request.url
  if url==origin+'/dashboard?entry=1':return r.fulfill(path='dashboard.html')
  if url==origin+'/device/control':
   action=loads(r.request.post_data)['action']
   posts.append(action)
   return r.fulfill(json={'ok':True,'action':action})
  if url.startswith('https://hissy5959.github.io/horizon-home/preview/assets/'):
   return r.fulfill(path='preview/assets/'+url.split('/')[-1])
  return r.abort()
 a.route('**/*',respond)
 a.goto(origin+'/dashboard?entry=1',wait_until='domcontentloaded')
 a.wait_for_timeout(500)
 print(errors,a.locator('body').inner_text()[:190])
 a.screenshot(path='/tmp/release.png')
 for i in range(4):
  a.locator('.switchBox button').nth(i).click()
  a.wait_for_function('!busy')
 a.locator('.devices button[aria-haspopup]').click()
 a.locator('.controls button').first.click()
 a.wait_for_function('!busy')
 assert posts==['lightOn','lightOff','airconOn','airconOff','tvOn'],posts
 a.evaluate('remote.close();go(1);go(2);nextCamera();go(3)')
 a.wait_for_timeout(1000)
 print(a.evaluate('[el("video").error?.message,el("video").readyState,el("video").currentTime,el("video").src]'))
 a.wait_for_function('el("video").currentTime>0',timeout=12000)
 assert a.evaluate('el("video").currentTime>0')
 print(posts,errors)
 assert not errors
