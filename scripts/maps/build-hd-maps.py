#!/usr/bin/env python3
"""Mappe locali nitide anche ingrandite (4 dicembre 2026, richiesta dell'utente).

Le pitture originali (1619 × 971) stanno in `data-source/maps/`. Lo script:

1. le ingrandisce 4 volte con Real-ESRGAN «x4plus-anime» (rete ncnn su CPU, nessuna GPU necessaria);
   il risultato resta in una cartella di lavoro fuori dal repository (`--work`), così si rigenera solo ciò che manca;
2. scrive in `public/maps/` la pittura base in WebP, alla risoluzione originale (è quella che si scarica per prima);
3. taglia i livelli ×2 e ×4 in tasselli WebP da 512 px: `public/maps/hd/<nome>/<livello>/<colonna>_<riga>.webp`;
4. aggiorna `src/data/mapTiles.json`, letto dalla mappa locale per caricare solo i tasselli visibili.

    pip install --break-system-packages ncnn pillow numpy
    python3 scripts/maps/build-hd-maps.py              # tutto
    python3 scripts/maps/build-hd-maps.py Napoli Roma  # solo alcune pitture (nome del file senza estensione)
    python3 scripts/maps/build-hd-maps.py --tiles-only # rifà WebP e tasselli dalle versioni ×4 già pronte

Il modello (`realesrgan-x4plus-anime.param/.bin`) viene scaricato dalla release ufficiale di Real-ESRGAN su GitHub.
"""
from __future__ import annotations

import argparse
import io
import json
import time
import urllib.request
import zipfile
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SOURCES = ROOT / 'data-source/maps'
PUBLIC = ROOT / 'public/maps'
MANIFEST = ROOT / 'src/data/mapTiles.json'
MODEL = 'realesrgan-x4plus-anime'
MODEL_ZIP = 'https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.5.0/realesrgan-ncnn-vulkan-20220424-ubuntu.zip'
SCALE = 4
LEVELS = (2, 4)           # ingrandimenti serviti a tasselli
TILE = 512                # lato del tassello, in pixel del livello
# Qualità WebP scelte per stare nel limite del pacchetto web (900 MB, `scripts/package-web-assets.mjs`):
# il livello ×4 si guarda da vicino ma pesa quattro volte il ×2.
BASE_QUALITY = 85
TILE_QUALITY = {2: 78, 4: 72}


def ensure_model(work: Path) -> Path:
    models = work / 'models'
    if not (models / f'{MODEL}.bin').exists():
        models.mkdir(parents=True, exist_ok=True)
        print('Scarico il modello Real-ESRGAN…')
        data = urllib.request.urlopen(MODEL_ZIP, timeout=300).read()
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            for name in (f'models/{MODEL}.param', f'models/{MODEL}.bin'):
                (work / name).write_bytes(archive.read(name))
    return models


def upscale(source: Path, target: Path, models: Path, threads: int) -> None:
    import ncnn
    net = ncnn.Net()
    net.opt.use_vulkan_compute = False
    net.opt.num_threads = threads
    net.load_param(str(models / f'{MODEL}.param'))
    net.load_model(str(models / f'{MODEL}.bin'))
    pixels = np.asarray(Image.open(source).convert('RGB')).astype(np.float32) / 255.0
    height, width, _ = pixels.shape
    out = np.zeros((height * SCALE, width * SCALE, 3), np.float32)
    step, pad = 192, 12  # tasselli di lavoro con bordo, per non vedere giunture
    for y in range(0, height, step):
        for x in range(0, width, step):
            y0, x0 = max(0, y - pad), max(0, x - pad)
            y1, x1 = min(height, y + step + pad), min(width, x + step + pad)
            tile = np.ascontiguousarray(pixels[y0:y1, x0:x1].transpose(2, 0, 1))
            extractor = net.create_extractor()
            extractor.input('data', ncnn.Mat(tile))
            _, result = extractor.extract('output')
            result = np.array(result).transpose(1, 2, 0)
            oy, ox = (y - y0) * SCALE, (x - x0) * SCALE
            h, w = min(step, height - y) * SCALE, min(step, width - x) * SCALE
            out[y * SCALE:y * SCALE + h, x * SCALE:x * SCALE + w] = result[oy:oy + h, ox:ox + w]
    target.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray((out.clip(0, 1) * 255 + 0.5).astype(np.uint8)).save(target)


def write_tiles(name: str, source: Path, big: Path) -> dict:
    original = Image.open(source).convert('RGB')
    width, height = original.size
    original.save(PUBLIC / f'{name}.webp', 'WEBP', quality=BASE_QUALITY, method=6)
    large = Image.open(big).convert('RGB')
    folder = PUBLIC / 'hd' / name
    for level in LEVELS:
        size = (width * level, height * level)
        image = large if large.size == size else large.resize(size, Image.LANCZOS)
        directory = folder / str(level)
        directory.mkdir(parents=True, exist_ok=True)
        for old in directory.glob('*.webp'):
            old.unlink()
        for row in range(0, (size[1] + TILE - 1) // TILE):
            for column in range(0, (size[0] + TILE - 1) // TILE):
                box = (column * TILE, row * TILE, min(size[0], (column + 1) * TILE), min(size[1], (row + 1) * TILE))
                image.crop(box).save(directory / f'{column}_{row}.webp', 'WEBP', quality=TILE_QUALITY[level], method=6)
    return {'width': width, 'height': height}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('names', nargs='*', help='pitture da elaborare (nome del file senza estensione)')
    parser.add_argument('--work', type=Path, default=Path.home() / '.cache/arkamon-hd-maps', help='cartella di lavoro')
    parser.add_argument('--threads', type=int, default=2)
    parser.add_argument('--upscale-only', action='store_true', help='solo le versioni ×4, senza toccare il repository')
    parser.add_argument('--tiles-only', action='store_true', help='solo WebP e tasselli dalle versioni ×4 già pronte')
    args = parser.parse_args()
    sources = sorted(SOURCES.glob('*.png'))
    if args.names:
        sources = [path for path in sources if path.stem in set(args.names)]
    manifest = json.loads(MANIFEST.read_text()) if MANIFEST.exists() else {}
    models = None if args.tiles_only else ensure_model(args.work)
    for index, source in enumerate(sources, 1):
        big = args.work / 'x4' / f'{source.stem}.png'
        if not args.tiles_only and not big.exists():
            started = time.time()
            upscale(source, big, models, args.threads)
            print(f'[{index}/{len(sources)}] {source.stem}: ×4 in {time.time() - started:.0f} s', flush=True)
        if args.upscale_only:
            continue
        if not big.exists():
            raise SystemExit(f'Manca la versione ×4 di {source.stem}: lancia lo script senza --tiles-only')
        manifest[source.stem] = write_tiles(source.stem, source, big)
        print(f'[{index}/{len(sources)}] {source.stem}: tasselli pronti', flush=True)
    if not args.upscale_only:
        MANIFEST.write_text(json.dumps({key: manifest[key] for key in sorted(manifest)}, indent=1) + '\n')
        print(f'Manifest: {len(manifest)} pitture in {MANIFEST.relative_to(ROOT)}')


if __name__ == '__main__':
    main()
