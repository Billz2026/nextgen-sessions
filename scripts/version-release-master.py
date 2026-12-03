import json,re
from pathlib import Path
root=Path(__file__).resolve().parents[1]
items=json.loads((root/'releases.json').read_text())['releases']
for item in items:
    p=root/item['url'].strip('/')/'index.html'
    text=p.read_text()
    text,n=re.subn(r'/release-detail\.css\?v=[^"\']+', '/release-detail.css?v=2027-master',text)
    text,m=re.subn(r'/release-player\.js\?v=[^"\']+', '/release-player.js?v=2027-master',text)
    if n!=1 or m!=1: raise RuntimeError(f'Unexpected asset references: {p}')
    p.write_text(text)
print(f'Versioned {len(items)} release pages')
