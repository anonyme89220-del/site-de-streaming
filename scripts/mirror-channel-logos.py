#!/usr/bin/env python3
"""
Miroir local des logos de chaînes TV.

Pourquoi : la table `src/data/channel-logos.json` pointait 517 logos sur
i.imgur.com, qui REFUSE le hotlink — le navigateur reçoit un 403 et la tuile
retombe sur son badge typographique. Vu depuis le site publié, ces chaînes
n'affichaient donc jamais leur vrai logo. Télécharger les fichiers une fois,
les réduire, les servir nous-mêmes règle le problème définitivement.

Le script :
  · télécharge chaque URL distante (parallelité 8, 3 tentatives),
  · rogne / ramène à 160 px, sauvegarde en WebP (qualité 82, alpha conservé),
  · réécrit src/data/channel-logos.json avec des chemins locaux /logos/<slug>.webp,
  · garde la table d'origine intacte dans scripts/data/channel-logos-remote.json
    (source de vérité pour re-mirorer un jour).

Usage : python3 scripts/mirror-channel-logos.py [limit]
"""
import io
import json
import os
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor

from PIL import Image, ImageOps

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TABLE = os.path.join(BASE, "src", "data", "channel-logos.json")
BACKUP = os.path.join(BASE, "scripts", "data", "channel-logos-remote.json")
OUT_DIR = os.path.join(BASE, "public", "logos")
SIDE = 160
UA = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) orion-stream/1.0", "Referer": "https://iptv-org.github.io/"}


def fetch(url):
    last = None
    for _ in range(3):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=25) as resp:
                return resp.read()
        except Exception as exc:                                  # noqa: BLE001
            last = exc
    raise last


def shrink(raw):
    img = Image.open(io.BytesIO(raw))
    img = ImageOps.exif_transpose(img)
    if img.mode not in ("RGB", "RGBA"):
        img = img.convert("RGBA")
    elif img.info.get("transparency") is not None and img.mode == "RGB":
        img = img.convert("RGBA")
    img.thumbnail((SIDE, SIDE), Image.LANCZOS)
    buf = io.BytesIO()
    img.save(buf, "WEBP", quality=82, method=6)
    return buf.getvalue()


def main():
    limit = int(sys.argv[1]) if len(sys.argv) > 1 else 0
    os.makedirs(OUT_DIR, exist_ok=True)
    os.makedirs(os.path.dirname(BACKUP), exist_ok=True)
    if not os.path.exists(BACKUP):                                 # première exécution
        json.dump(json.load(open(TABLE, encoding="utf-8")), open(BACKUP, "w", encoding="utf-8"),
                  ensure_ascii=False, indent=0)
    remote = json.load(open(BACKUP, encoding="utf-8"))
    items = list(remote.items())
    if limit:
        items = items[:limit]

    done, failed, skipped = 0, [], 0

    def one(entry):
        nonlocal done, skipped
        slug, url = entry
        dest = os.path.join(OUT_DIR, f"{slug}.webp")
        if os.path.exists(dest) and os.path.getsize(dest) > 0:
            skipped += 1
            return slug, True
        try:
            with open(dest, "wb") as fh:
                fh.write(shrink(fetch(url)))
            done += 1
            return slug, True
        except Exception as exc:                                    # noqa: BLE001
            failed.append((slug, url, str(exc)[:60]))
            return slug, False

    with ThreadPoolExecutor(max_workers=8) as pool:
        results = dict(pool.map(one, items))

    table = json.load(open(TABLE, encoding="utf-8"))
    for slug, ok in results.items():
        if ok:
            table[slug] = f"/logos/{slug}.webp"
    json.dump(table, open(TABLE, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    total = sum(os.path.getsize(os.path.join(OUT_DIR, f)) for f in os.listdir(OUT_DIR))
    local = sum(1 for v in table.values() if str(v).startswith("/logos/"))
    print(f"nouveaux : {done} · déjà en place : {skipped} · échecs : {len(failed)}")
    print(f"table : {local}/{len(table)} chemins locaux · {total // 1024} Ko dans public/logos")
    for slug, url, err in failed[:6]:
        print(f"   ✗ {slug}  {url[:56]}  {err}")


if __name__ == "__main__":
    main()
