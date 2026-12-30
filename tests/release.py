from playwright.sync_api import sync_playwright
from pathlib import Path
from json import loads
import hashlib,base64,re
html=Path('dashboard.html').read_text()
assert '<!-- HORIZON HOME: private worker dashboard source v1 -->' in html and len(html)<250000
script,=re.findall(r'<script>(.*?)</script>',html,re.S)
digest=base64.b64encode(hashlib.sha256(script.encode()).digest()).decode()
policy=f"default-src 'none'; script-src 'sha256-{digest}'; style-src 'unsafe-inline'; img-src https: data:; media-src https://hissy5959.github.io; connect-src 'self' https:; frame-src https://www.youtube.com; base-uri 'none'"
origin='https://horizon-home-control-test.hissy5599.workers.dev'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 a=b.new_page(viewport={'width':1024,'height':768})
 a.set_default_timeout(3500)
 errors=[];posts=[]
 a.on('pageerror',lambda e:errors.append(str(e)[:120]))
 def respond(r):
  url=r.request.url
  if url==origin+'/dashboard?entry=1':return r.fulfill(path='dashboard.html',headers={'Content-Security-Policy':policy})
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
  a.locator('#lamp' if i<2 else '#air').click()
  if i<2:assert not a.locator('dialog[open]').count()
  else:a.locator('.choices button:enabled').nth(i%2).click()
  a.wait_for_timeout(250);assert a.evaluate('!busy')
 a.locator('.devices button').nth(2).click()
 a.locator('.controls button').first.click()
 a.wait_for_timeout(250);assert a.evaluate('!busy')
 assert posts==['lightOn','lightOff','airconOn','airconOff','tvOn'],posts
 # Simulate real taps that ignore aria-disabled, including after closing.
 a.evaluate("for(let i=0;i<8;i++)el('.controls button:last-child').click()")
 a.wait_for_timeout(200)
 a.evaluate("el('.controls button:last-child').click();remote.close();remote.showModal()")
 assert a.locator('#status').get_attribute('data-skipped')=='true'
 assert len(posts)==5 and a.locator('.controls button').first.is_disabled()
 a.wait_for_timeout(650)
 assert len(posts)==5 and a.locator('.controls button').first.is_enabled()
 for name in ['音量 ＋','音量 −','CH ＋','CH −']+[str(n)+'チャンネル' for n in range(1,13)]:
  a.get_by_role('button',name=name,exact=True).click()
  a.wait_for_timeout(120)
 assert posts[5:]==['tvVolumeUp','tvVolumeDown','tvNext','tvPrev']+['tvChannel'+str(n) for n in range(1,13)],posts
 expected={'地デジ': 'tvDtv', 'BS': 'tvBS', '番組表': 'tvGuide', '上': 'tvUp', '左': 'tvLeft', '決定': 'tvOK', '右': 'tvRight', '下': 'tvDown', '戻る': 'tvBack', 'ホーム': 'tvHome', 'YouTube': 'tvYouTube', '早戻し': 'tvRewind', '再生': 'tvPlay', '早送り': 'tvForward', '前へ': 'tvPrevious', '一時停止': 'tvPause', '次へ': 'tvNextTrack', '録画': 'tvRecord', '停止': 'tvStop', '録画リスト': 'tvList', '入力切替': 'tvInput', '消音': 'tvMute'}
 a.on('dialog',lambda d:d.accept())
 for i in range(3):
  a.locator('.tabs button').nth(i).click()
  for btn in a.locator('#keys .learned'+(', .controls .learned' if i==0 else '')).all():
   label=btn.get_attribute('data-name') or btn.inner_text()
   btn.click()
   a.wait_for_timeout(150)
   assert '秒' in a.locator('#status').inner_text()
   assert posts[-1]==expected[label],(label,posts[-1])
 assert len(posts)==43 and set(posts[21:])==set(expected.values())
 a.locator('#closeTV').click()
 a.locator('nav button').nth(1).click()
 a.locator('nav button').nth(2).click()
 a.locator('.camera button').click()
 a.locator('nav button').nth(3).click()
 a.wait_for_timeout(1000)
 print(a.evaluate('[el("video").error?.message,el("video").readyState,el("video").currentTime,el("video").src]'))
 a.wait_for_timeout(3500)
 assert a.evaluate('el("video").currentTime>0')
 print(posts,errors)
 assert not errors
