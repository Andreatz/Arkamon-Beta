#!/usr/bin/env python3
"""Ritratti e pedine dei due giocatori (5 dicembre 2026, consegna dell'utente in asset-inbox/lotto-2).

    python3 scripts/assets/import-player-art.py

- Ritratti `payer-1.png` (sic) e `player-2.png`, già trasparenti: ritagliati e ridotti a 1400 px di lato,
  diventano `portrait-player-1` e `portrait-player-2` di `public/ui/game-art`.
- Pedine `pupazzetti/player-N.png` (ferma) e `pupazzetti/player-N-jump.png` (in salto), su fondo magenta:
  sfondo tolto come per i pupazzetti degli NPC (`import-npc-figures.py`), 700 px d'altezza, diventano
  `pawn-player-N-idle` e `pawn-player-N-jump`.

Aggiorna dimensioni e sorgente delle voci in `src/data/gameArt.json`.
"""
import importlib.util
import json
import pathlib
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[2]
INBOX = ROOT / 'asset-inbox/lotto-2'
OUT = ROOT / 'public/ui/game-art'
CATALOG = ROOT / 'src/data/gameArt.json'

spec = importlib.util.spec_from_file_location('npc_figures', ROOT / 'scripts/assets/import-npc-figures.py')
figures = importlib.util.module_from_spec(spec)
spec.loader.exec_module(figures)

PORTRAITS = {'portrait-player-1': 'payer-1.png', 'portrait-player-2': 'player-2.png'}
PAWNS = {f'pawn-player-{n}-{pose}': f'pupazzetti/player-{n}{"-jump" if pose == "jump" else ""}.png' for n in (1, 2) for pose in ('idle', 'jump')}


def clear_lens(image: Image.Image) -> Image.Image:
    """La lente degli occhiali del giocatore 1 sporge dal viso: il magenta visto attraverso il vetro è più chiaro
    della chiave e resta dopo `cut_out`. I pixel ancora magenta (rosso e blu ben sopra il verde) diventano trasparenti,
    con un pixel di margine sulle sfumature rosa attorno."""
    import numpy as np
    from scipy import ndimage
    rgba = np.asarray(image).copy()
    r, g, b = (rgba[..., i].astype(int) for i in range(3))
    lens = (rgba[..., 3] > 0) & (r > 120) & (b > 120) & (g < r - 60) & (g < b - 60)
    tint = (g < np.minimum(r, b) - 30)
    rgba[..., 3][lens | (ndimage.binary_dilation(lens, iterations=2) & tint)] = 0
    return Image.fromarray(rgba, 'RGBA')


def fit(image: Image.Image, max_side: int) -> Image.Image:
    scale = max_side / max(image.size)
    return image.resize((round(image.width * scale), round(image.height * scale)), Image.LANCZOS) if scale < 1 else image


def save(art_id: str, image: Image.Image, source: str, entries: dict) -> None:
    file = f'{art_id}.webp'
    image.save(OUT / file, 'WEBP', quality=90, method=6)
    entries[art_id] = {'id': art_id, 'file': file, 'width': image.width, 'height': image.height, 'source': f'inbox/{source}'}
    print(f'{source} -> public/ui/game-art/{file} ({image.width}×{image.height}, {(OUT / file).stat().st_size // 1024} KB)')


entries: dict = {}
for art_id, source in PORTRAITS.items():
    image = Image.open(INBOX / source).convert('RGBA')
    box = image.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox()
    save(art_id, fit(image.crop(box) if box else image, 1400), source, entries)
for art_id, source in PAWNS.items():
    save(art_id, fit(clear_lens(figures.cut_out(Image.open(INBOX / source))), 700), source, entries)

catalog = json.loads(CATALOG.read_text())
assets = catalog['assets'] if isinstance(catalog, dict) and 'assets' in catalog else catalog
for index, entry in enumerate(assets):
    if entry.get('id') in entries: assets[index] = {**entry, **entries.pop(entry['id'])}
assets.extend(entries.values())
CATALOG.write_text(json.dumps(catalog, ensure_ascii=False, indent=2) + '\n')
