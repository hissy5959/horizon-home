"""Run from the repository root before publishing changes to preview/."""
from pathlib import Path
root=Path('preview')
s=(root/'index.html').read_text()
for name in ['data.js','integrations.js','news.js']:
    js=(root/name).read_text()
    assert '</script' not in js
    s=s.replace(f'<script src="{name}"></script>',f'<script>\n{js}\n</script>')
assert s.count('const enableDevices=false')==1
s=s.replace('const enableDevices=false','const enableDevices=true')
s=s.replace('const devices=[0,false,false]', 'const devices=[null,false,false]')
s=s.replace('assets/', 'https://hissy5959.github.io/horizon-home/preview/assets/')
s=s.replace('HORIZON HOME　/　テスト版','HORIZON HOME　/　V2.1.2')
s=s.replace('リビング　/　操作見本','リビング　/　● 学習キー')
# Cloudflare serveDashboard validates the source marker and hashes one script.
import re
scripts=re.findall(r'<script>(.*?)</script>',s,re.S)
s=re.sub(r'<script>.*?</script>','',s,flags=re.S)
s=s.replace('<!doctype html>', '''<!DOCTYPE html>
<!-- HORIZON HOME: private worker dashboard source v1 -->
''')
s=s.replace('</html>', '<script>\n'+'\n;\n'.join(scripts)+'\n</script></html>')
s=s.replace(' onclick="',' data-action="').replace(' onload="watchCamera(this)"',' data-camera="live"')
s=s.replace('</script></html>',r"""
document.addEventListener('load',e=>{
 if(e.target.matches?.('iframe[data-camera]'))watchCamera(e.target)
},true)
document.addEventListener('click',e=>{
 const button=e.target.closest('[data-action]')
 if(!button||button.disabled)return
 const action=button.dataset.action
 const simple={
  'location.reload()':()=>location.reload(),'cycle()':cycle,'showWeek()':showWeek,
  'week.close()':()=>week.close(),'reader.close()':()=>reader.close(),
  'remote.showModal()':()=>remote.showModal(),'remote.close()':()=>remote.close(),
  'picker.close()':()=>picker.close(),'nextPhoto()':nextPhoto,'openPicker()':openPicker,
  'nextCamera()':nextCamera,'pauseMovie()':pauseMovie,'togglePure()':togglePure,
  'updateNews()':updateNews,'chooseFilm(null)':()=>chooseFilm(null),
  'chooseFilm(fixed===null?playingId:null)':()=>chooseFilm(fixed===null?playingId:null),
  'air()':air,'light()':light
 }
 if(Object.hasOwn(simple,action))return simple[action]()
 const call=/^(go|panel|chooseFilm|readStory)\((\d+)\)$/.exec(action)
 if(call)return ({go,panel,chooseFilm,readStory})[call[1]](Number(call[2]))
 for(const k of categories)if(action==="selectCategory('"+k+"')")return selectCategory(k)
 if(action==="selectCategory('トップ');readStory("+homeId+")"){
  selectCategory('トップ');readStory(homeId)
 }
})
</script></html>""")
assert s.count('<script>')==1 and len(s)<250000
Path('dashboard.html').write_text(s)
