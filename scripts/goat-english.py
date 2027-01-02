"""Generate the English edition from the shared game and its translation catalog."""
from pathlib import Path
import re,json
base=Path(__file__).resolve().parents[1]
game=base/'just-goat'
en=game/'en'
en.mkdir(exist_ok=True)
def read(p):return p.read_text(encoding='utf8')
def put(p,s):p.write_bytes(s.encode('utf8'))
jp=read(game/'index.html')
catalog=json.loads(read(base/'scripts/goat-en.json'))
css=read(base/'scripts/goat-lang.css')
ja=re.compile('[ぁ-ヿ一-鿿々]')
def once(s,k,v):
    assert s.count(k)==1,k
    return s.replace(k,v,1)
def translate(match):
    token=match[0]
    if not ja.search(token):return token
    if token not in catalog:raise ValueError('Missing English string: '+token[:100])
    return catalog[token]

jp=re.sub('<!-- locale-start -->.*?<!-- locale-end -->','',jp,flags=re.S)
assert 'goatLang' not in jp
eng=re.sub(r"""[^<>"'$\x60\n{}]+""",translate,jp)
assert not ja.search(eng)
eng=eng.replace('<html lang="ja">','<html lang="en">').replace("toLocaleString('ja-JP')","toLocaleString('en-US')")
eng=eng.replace('https://silentcoastasset.com/just-goat/','https://silentcoastasset.com/just-goat/en/')
eng=eng.replace('href="/#games"','href="/?lang=en#games"')
eng=eng.replace("t='Level '+(cleared+1)","t='Ravine '+(cleared+1)")
eng=eng.replace("change+' places up'","'Up '+change").replace("abs(change)+' places'","abs(change)+(abs(change)===1?' place':' places')")
eng=eng.replace("+(best-count)+' moves.'","+(best-count)+((best-count)===1?' move.':' moves.')")
eng=eng.replace("+(best-count)+' moves!'","+(best-count)+((best-count)===1?' move!':' moves!')")
eng=eng.replace("+' ledges':wall?", "+((levels-cleared)===1?' ledge':' ledges'):wall?").replace("+' ledges':'To the meadow:", "+((levels-cleared)===1?' ledge':' ledges'):'To the meadow:")
eng=eng.replace('　',' ')

eng=eng.replace("'+m.en+'</small>","'+['MAZE','ICE','DUO'][i]+'</small>")
def mark(content):return '<!-- locale-start -->'+content+'<!-- locale-end -->'
def add(s,english):
    # Original game source remains the only place to edit gameplay.
    langs='<link rel="alternate" hreflang="ja" href="https://silentcoastasset.com/just-goat/"><link rel="alternate" hreflang="en" href="https://silentcoastasset.com/just-goat/en/">'
    s=once(s,'</style>','</style>'+mark(langs+'<style>'+css+'</style>'))
    tag=('<a href="/just-goat/" lang="ja" hreflang="ja" title="Play in Japanese" aria-label="Play in Japanese" id="goatLang">日本語</a>' if english else '<a href="/just-goat/en/" lang="en" hreflang="en" title="English" aria-label="English" id="goatLang">EN</a>')

    return once(s,'<div class="brand"',mark(tag)+'<div class="brand"')
put(game/'index.html',add(jp,False))
put(en/'index.html',add(eng,True))
print('English edition built. Strings:',len(catalog))