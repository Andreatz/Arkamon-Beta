#!/usr/bin/env python3
"""Mappe locali 8K (10 dicembre 2026, pitture nuove dell'utente).

Le pitture originali stanno in `data-source/maps-8k/` (JPG 10880 × 6120, fuori dal sito). Lo script:
1. scrive in `public/maps/<nome>.webp` la pittura base, larga un quarto dell'originale (è quella che si scarica per prima);
2. taglia il livello ×2 (metà dell'originale, 5440 px) in tasselli WebP da 512 px:
   `public/maps/hd/<nome>/<livello>/<colonna>_<riga>.webp`;
3. aggiorna `src/data/mapTiles.json`, letto dalla mappa locale per caricare solo i tasselli visibili.

Il dettaglio ingrandito viene dalle pitture 8K: niente più ingrandimenti artificiali (il vecchio Real-ESRGAN).

    python3 scripts/maps/build-map-images.py              # tutte
    python3 scripts/maps/build-map-images.py Napoli Roma  # solo alcune (nome del file senza estensione)
"""
from __future__ import annotations

import argparse
import json
import time
from pathlib import Path

import cv2

ROOT = Path(__file__).resolve().parents[2]
SOURCES = ROOT / 'data-source/maps-8k'
PUBLIC = ROOT / 'public/maps'
MANIFEST = ROOT / 'src/data/mapTiles.json'
BASE_DIVISOR = 4          # la base è un quarto dell'8K
# Solo ×2: allo zoom massimo su uno schermo 1080p–1440p basta; il ×4 (8K pieno) supererebbe il limite di Pages.
LEVELS = (2,)
TILE = 512
# Qualità WebP scelte per stare nel limite del pacchetto web (900 MB, `scripts/package-web-assets.mjs`).
BASE_QUALITY = 82
TILE_QUALITY = {2: 82}


def write_map(name: str, source: Path) -> dict:
    original = cv2.imread(str(source), cv2.IMREAD_COLOR)
    if original is None:
        raise SystemExit(f'Impossibile leggere {source}')
    height, width = original.shape[:2]
    base_width, base_height = round(width / BASE_DIVISOR), round(height / BASE_DIVISOR)
    base = cv2.resize(original, (base_width, base_height), interpolation=cv2.INTER_AREA)
    cv2.imwrite(str(PUBLIC / f'{name}.webp'), base, [cv2.IMWRITE_WEBP_QUALITY, BASE_QUALITY])
    folder = PUBLIC / 'hd' / name
    for level in LEVELS:
        size = (base_width * level, base_height * level)
        image = original if size == (width, height) else cv2.resize(original, size, interpolation=cv2.INTER_AREA)
        directory = folder / str(level)
        directory.mkdir(parents=True, exist_ok=True)
        for old in directory.glob('*.webp'):
            old.unlink()
        for row in range((size[1] + TILE - 1) // TILE):
            for column in range((size[0] + TILE - 1) // TILE):
                tile = image[row * TILE:min(size[1], (row + 1) * TILE), column * TILE:min(size[0], (column + 1) * TILE)]
                cv2.imwrite(str(directory / f'{column}_{row}.webp'), tile, [cv2.IMWRITE_WEBP_QUALITY, TILE_QUALITY[level]])
    return {'width': base_width, 'height': base_height}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('names', nargs='*', help='pitture da elaborare (default: tutte)')
    args = parser.parse_args()
    sources = sorted(SOURCES.glob('*.jpg'))
    if args.names:
        sources = [source for source in sources if source.stem in args.names]
    manifest = json.loads(MANIFEST.read_text()) if MANIFEST.exists() else {}
    if not args.names:
        manifest = {}
    PUBLIC.mkdir(parents=True, exist_ok=True)
    for source in sources:
        started = time.time()
        manifest[source.stem] = write_map(source.stem, source)
        MANIFEST.write_text(json.dumps(dict(sorted(manifest.items())), indent=1) + '\n')
        print(f'{source.stem}: {time.time() - started:.0f} s', flush=True)


if __name__ == '__main__':
    main()
