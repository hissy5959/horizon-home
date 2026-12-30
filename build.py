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
s=s.replace('assets/', 'https://hissy5959.github.io/horizon-home/preview/assets/')
s=s.replace('HORIZON HOME　/　テスト版','HORIZON HOME　/　V2')
s=s.replace('リビング　/　操作見本','リビング　/　電源のみ対応')
Path('dashboard.html').write_text(s)
