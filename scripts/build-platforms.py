#!/usr/bin/env python3
"""
Miroir local des logos officiels des plateformes (TMDB), nettoyés pour le site.

Problème réglé ici : les logos TMDB arrivent en carrés PLEINS — tantôt un mot
sur fond noir (Netflix, Max, Apple TV+), tantôt un bloc de couleur (Arte, Mubi,
Paramount+). Posés tels quels sur une tuile sombre, ils font 13 rectangles
disparates. Le script :

  1. détecte la couleur de fond (médiane du bord),
  2. la rend transparente (clé douce, sans bord cranté),
  3. mesure la luminance de ce qui reste : un logo sombre sur tuile sombre est
    invisible, donc il est basculé en silhouette blanche,
  4. rogne au contenu et ramène à une hauteur commune.

Sortie : public/platforms/<slug>.png + public/data/platforms.json + snippet config.
Usage  : python3 scripts/build-platforms.py
"""
import json
import os
import urllib.request

import numpy as np
from PIL import Image

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(BASE, "public", "platforms")
DATA_DIR = os.path.join(BASE, "public", "data")
API_KEY = "d648aedaf84faf02dc4e9c6edadb5e43"
IMG = "https://image.tmdb.org/t/p/original{}"
TARGET_H = 96          # hauteur peinte commune à toutes les tuiles
DARK_LIMIT = 118       # en dessous, le logo devient une silhouette blanche

# slug, nom, fournisseur TMDB, teinte d'ambiance, mode de rendu
#   'mask'  : silhouette peinte en couleur de marque (le cas général)
#   'image' : PNG d'origine montré tel quel — pour les logos dont la clé laisserait
#             un voile rectangulaire (Disney+ : le mot-clé est posé sur un aplatis)
PLATFORMS = [
    ("netflix", "Netflix", 8, "#e50914", "mask"),
    ("prime-video", "Prime Video", 119, "#00a8e1", "mask"),
    ("disneyplus", "Disney+", 337, "#1c3f94", "image"),
    ("max", "Max", 1899, "#a970ff", "mask"),
    ("apple-tv", "Apple TV+", 350, "#9aa0aa", "mask"),
    ("paramount", "Paramount+", 531, "#0064ff", "mask"),
    ("crunchyroll", "Crunchyroll", 283, "#f47521", "mask"),
    ("canalplus", "Canal+", 381, "#1f4fa8", "mask"),
    ("mubi", "MUBI", 11, "#6f7bd8", "mask"),
    ("arte", "Arte", 234, "#e4002b", "mask"),
    ("adn", "ADN", 415, "#f4b63f", "mask"),
    ("m6plus", "M6+", 147, "#f472b6", "mask"),
    ("pluto-tv", "Pluto TV", 300, "#2f7fd6", "mask"),
]


def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": "orion-stream/1.0"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        return resp.read()


def key_out(rgb):
    """Rend le fond transparent. Retourne (RGBA, fraction_peinte, luminance_moyenne)."""
    arr = rgb.astype(np.int16)
    frame = np.concatenate([arr[0, :], arr[-1, :], arr[:, 0], arr[:, -1]])
    bg = np.median(frame, axis=0)
    dist = np.sqrt(((arr - bg) ** 2).sum(axis=2))          # écart à la couleur de fond
    lo, hi = 26, 74
    alpha = np.clip((dist - lo) / (hi - lo), 0, 1)
    painted = alpha > 0.35
    if painted.mean() < 0.03:                              # fond == logo : clé impossible
        alpha = np.ones(arr.shape[:2], dtype=np.float32)
        painted = np.ones(arr.shape[:2], dtype=bool)
    lum = rgb[..., 0] * 0.299 + rgb[..., 1] * 0.587 + rgb[..., 2] * 0.114
    mean_lum = float(lum[painted].mean())
    # Fond dégradé (ADN) : la clé de couleur ne tranche rien → on passe à la
    # luminance, en gardant le côté le plus contrasté par rapport au bord.
    if alpha.mean() > 0.80:
        lum = rgb[..., 0] * 0.299 + rgb[..., 1] * 0.587 + rgb[..., 2] * 0.114
        med = float(np.median(lum))
        cand = []
        # Le logo est la minorité de l'image : on teste les deux polarités (marque
        # claire sur fond sombre, ou marque sombre sur fond clair) et on garde
        # celle qui laisse le moins de surface peinte.
        for base in (lum, 255 - lum):
            b = base.astype(np.float32)
            m = float(np.median(b))
            span = max(1.0, float(np.percentile(b, 99) - m))
            a = np.clip((b - m) / (span * 0.5), 0, 1)
            cand.append((float((a > 0.35).mean()), a, b))
        cov, a, b = min(cand, key=lambda c: (c[0] < 0.03, c[0]))
        alpha = a
        painted = alpha > 0.35
        mean_lum = float(lum[painted].mean()) if painted.any() else mean_lum
    # Durcissement : sous 40 % de matière, on devient franchement transparent.
    # Sans ça, certains logos (Disney+, Apple TV+) gardent un voile rectangulaire
    # semi-opaque que le masque peint en couleur de marque → un « fantôme » de tuile.
    alpha = np.clip((alpha - 0.40) / 0.30, 0, 1)
    painted = alpha > 0.5
    out = np.dstack([rgb, (alpha * 255).astype(np.uint8)])
    return out, float(painted.mean()), mean_lum


MARKS = {
    'netflix': '#ff2937', 'prime-video': '#1ec6ff', 'disneyplus': '#eaf1ff', 'max': '#f4f1ff',
    'apple-tv': '#f5f5f7', 'paramount': '#eaf1ff', 'crunchyroll': '#ff933f', 'canalplus': '#f2f5ff',
    'mubi': '#f2f4ff', 'arte': '#ff1e56', 'adn': '#4dc8ff', 'm6plus': '#f2f5ff', 'pluto-tv': '#ffd45d',
}


def mix(hexc, k=0.10, add=(7, 8, 12)):
    r, g, b = (int(hexc[i:i + 2], 16) for i in (1, 3, 5))
    return '#%02x%02x%02x' % (min(255, round(r * k) + add[0]), min(255, round(g * k) + add[1]),
                              min(255, round(b * k) + add[2]))


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    os.makedirs(DATA_DIR, exist_ok=True)
    providers = json.loads(fetch(
        f"https://api.themoviedb.org/3/watch/providers/tv?api_key={API_KEY}&watch_region=FR"
    ))["results"]
    by_id = {r["provider_id"]: r["logo_path"] for r in providers}

    rows = []
    for slug, name, pid, tint, mode in PLATFORMS:
        path = by_id.get(pid)
        if not path:
            print(f"!! {name} : pas de logo TMDB (fournisseur {pid}) — ignoré")
            continue
        raw = np.array(Image.open(__import__("io").BytesIO(fetch(IMG.format(path)))).convert("RGB"))
        out, coverage, mean_lum = key_out(raw)
        img = Image.fromarray(out, "RGBA")

        box = img.getchannel("A").point(lambda v: 255 if v > 90 else 0).getbbox()
        if box:
            pad = max(2, round((box[3] - box[1]) * 0.06))
            box = (max(0, box[0] - pad), max(0, box[1] - pad),
                   min(img.width, box[2] + pad), min(img.height, box[3] + pad))
            img = img.crop(box)
        if img.height > TARGET_H:
            img = img.resize((max(1, round(img.width * TARGET_H / img.height)), TARGET_H), Image.LANCZOS)

        # Le rail peint la silhouette en couleur de marque (mask-image) : seule la
        # FORME compte. Mais si la clé a peint presque toute la surface, le logo est
        # un aplAT : la silhouette donnerait un rectangle, on le signale.
        invert = coverage > 0.80
        dest = os.path.join(OUT_DIR, f"{slug}.png")
        img.save(dest, "PNG", optimize=True)
        if mode == "image":
            # même rogne/même gabarit, mais pixels d'origine conservés
            plain = Image.fromarray(raw, "RGB")
            pbox = (0, 0, plain.width, plain.height)
            plain = plain.crop(box) if box and max(box[2], box[3]) <= plain.width else plain
            if plain.height > TARGET_H:
                plain = plain.resize((max(1, round(plain.width * TARGET_H / plain.height)), TARGET_H), Image.LANCZOS)
            plain.save(os.path.join(OUT_DIR, f"{slug}-raw.png"), "PNG", optimize=True)

        rows.append({"slug": slug, "name": name, "provider": pid, "tint": tint, "mode": mode,
                     "logo": f"/platforms/{slug}.png",
                     "raw": f"/platforms/{slug}-raw.png" if mode == "image" else None})
        print(f"   {name:<14} {img.width:>3}x{img.height:<3} peinture {coverage*100:4.0f}%  "
              f"luminance {mean_lum:5.1f}  {mode:<5} {'⚠ aplatis' if invert else ''}  "
              f"{os.path.getsize(dest) // 1024 + 1} Ko")

    with open(os.path.join(DATA_DIR, "platforms.json"), "w", encoding="utf-8") as fh:
        json.dump(rows, fh, ensure_ascii=False, indent=1)
    total = sum(os.path.getsize(os.path.join(OUT_DIR, r["slug"] + ".png")) for r in rows)
    print(f"\n{len(rows)} plateformes · {total // 1024} Ko")
    print("// à coller dans src/config.js")
    for r in rows:
        extra = f", raw: '{r['raw']}'" if r['raw'] else ''
        print(f"  {{ slug: '{r['slug']}', name: '{r['name']}', provider: {r['provider']}, "
              f"logo: '{r['logo']}'{{}}, tint: '{r['tint']}', bg: '{mix(r['tint'])}', "
              f"mark: '{MARKS[r['slug']]}', mode: '{r['mode']}'{{}} }},".format(extra, ''))


if __name__ == "__main__":
    main()
