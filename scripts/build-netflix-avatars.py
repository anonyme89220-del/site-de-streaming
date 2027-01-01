#!/usr/bin/env python3
"""
Construit le jeu d'avatars Netflix du site.

Entrée : src/data/netflix-catalog-raw.json  (catalogue communauté : shows + uuid -> URL CDN)
Sorties: public/avatars/<uuid>.webp         (vignettes 160px, ~5 Ko pièce)
         src/data/netflix-avatars.json      (table normalisée consommée par l'app)

Usage : python3 scripts/build-netflix-avatars.py [max]
"""
import json, os, re, sys, io, time, collections
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, 'scripts', 'data', 'netflix-catalog-raw.json')
CATS = os.path.join(ROOT, 'scripts', 'data', 'avatar-categories.json')
CAT_ORDER = ['Séries cultes', 'Animation & mangas', 'Science-fiction & fantastique', 'Humour',
             'Enfants & famille', 'Blockbusters & films', 'Musique & pop', 'Nature & documentaires',
             'Classiques Netflix']
OUT_DIR = os.path.join(ROOT, 'public', 'avatars')
OUT_JSON = os.path.join(ROOT, 'public', 'data', 'netflix-avatars.json')
OUT_DEFAULTS = os.path.join(ROOT, 'src', 'data', 'default-avatars.json')
SIZE = 160
LIMIT = int(sys.argv[1]) if len(sys.argv) > 1 else 10 ** 9

os.makedirs(OUT_DIR, exist_ok=True)
raw = json.load(open(RAW, encoding='utf-8'))
images = raw['images']

# 1) on ne garde que les avatars qui ont un NOM et une image (sinon aucune utilité UI)
cats = json.load(open(CATS, encoding='utf-8'))
unmatched = set()
rows = []
seen = set()
for show, entries in raw['shows'].items():
    for e in entries:
        m = re.search(r'AVATAR\|([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\|([a-z]{2})\|([A-Z]{2})\|(\d+)', e['key'] or '')
        if not m:
            continue
        uid, locale, region, series = m.groups()
        if uid in seen or uid not in images:
            continue
        seen.add(uid)
        cat = cats.get(show)
        if cat is None:
            unmatched.add(show)
            cat = 'Séries cultes'
        rows.append({'id': uid, 'name': e['name'], 'show': show, 'category': cat, 'locale': locale,
                     'region': region, 'seriesId': series, 'url': images[uid]})
rows = rows[:LIMIT]
print(f'{len(rows)} avatars nommés avec image CDN', flush=True)
if unmatched:
    print('⚠ séries sans catégorie (repli « Séries cultes ») :', ', '.join(sorted(unmatched)))

UA = {'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/126 Safari/537.36'}
fail = []


def make(row):
    dst = os.path.join(OUT_DIR, row['id'] + '.webp')
    if os.path.exists(dst) and os.path.getsize(dst) > 512:
        row['file'] = 'avatars/%s.webp' % row['id']
        return True
    try:
        req = urllib.request.Request(row['url'], headers=UA)
        data = urllib.request.urlopen(req, timeout=30).read()
        im = Image.open(io.BytesIO(data)).convert('RGBA')
        im = im.resize((SIZE, SIZE), Image.LANCZOS)
        im.save(dst, 'WEBP', quality=82, method=4)
        row['file'] = 'avatars/%s.webp' % row['id']
        return True
    except Exception as ex:  # noqa: BLE001
        fail.append((row['id'], row['name'], repr(ex)[:120]))
        return False


t0 = time.time()
with ThreadPoolExecutor(max_workers=12) as pool:
    ok = sum(1 for _ in pool.map(make, rows) if _)
    print(f'  … {ok}/{len(rows)} téléchargés ({time.time()-t0:.0f}s)', flush=True)

kept = [r for r in rows if r.get('file')]
for r in kept:
    r.pop('url', None)
json.dump(kept, open(OUT_JSON, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
# Liste courte embarquée dans le bundle : les avatars « classiques » Netflix,
# servant d'avatars par défaut quand un nouveau profil est créé.
json.dump([r for r in kept if r['show'] == 'Netflix Classic Icons'] or kept[:24],
          open(OUT_DEFAULTS, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))

total = sum(os.path.getsize(os.path.join(OUT_DIR, f)) for f in os.listdir(OUT_DIR) if f.endswith('.webp'))
shows = sorted({r['show'] for r in kept})
by_cat = collections.Counter(r['category'] for r in kept)
print('catégories :', ', '.join(f'{c} {by_cat[c]}' for c in CAT_ORDER if by_cat[c]))
print(f'✓ {len(kept)} avatars · {len(shows)} séries · {total/1e6:.1f} Mo sur disque')
print(f'✓ {OUT_JSON} ({os.path.getsize(OUT_JSON)/1024:.0f} Ko)')
if fail:
    print(f'✗ {len(fail)} échecs :')
    for f in fail[:6]:
        print('   ', f)
