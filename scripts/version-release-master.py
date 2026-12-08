import json,re
from pathlib import Path
root=Path(__file__).resolve().parents[1]
items=json.loads((root/'releases.json').read_text())['releases']
for item in items:
    p=root/item['url'].strip('/')/'index.html'
    text=p.read_text()
    text,n=re.subn(r'/release-detail\.css\?v=[^"\']+', '/release-detail.css?v=2027-master',text)
    player_version = "20261208-watch-pilot" if item["id"] == "p1H92T9rwzg" else "2027-master"
    text,m=re.subn(r'/release-player\.js\?v=[^"\']+', f'/release-player.js?v={player_version}',text)
    if n!=1 or m!=1: raise RuntimeError(f'Unexpected asset references: {p}')
    p.write_text(text)
print(f'Versioned {len(items)} release pages')
