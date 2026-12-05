#!/usr/bin/env python3
"""Toglie il bordo chiaro attorno al contorno nero di alcune creature (5 dicembre 2026, Cellgon).

    python3 scripts/arkamon-rim-cleanup.py 79 80 81
    node scripts/build-arkamon-pages.mjs --species 79,80,81

Nei video originali di Cellgon il contorno nero è circondato da un filo bianco o grigio chiaro (parte del
disegno, non dello schermo verde): sul fondo scuro della battaglia si vede come un bordo bianco. Sugli
atlas già convertiti (`public/sprites/arkamon/<id>/front/<azione>.webp`), cella per cella, i pixel chiari e
poco saturi che toccano il trasparente (e quelli chiari collegati a loro, entro tre pixel dal bordo) prendono
il colore del pixel pieno più vicino; l'alfa non cambia. Artigli, riflessi e fiamme viola restano: sono
dentro il contorno o saturi. Aggiorna atlas, poster e metadati (anche `animation-set.metadata.json`); le
pagine si rigenerano dopo con `build-arkamon-pages.mjs` e la release dei media va ripinnata.
"""
from __future__ import annotations

import hashlib
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[1]
ACTIONS = ('idle', 'attack', 'hit', 'victory', 'ko')
BAND, LIGHT, SATURATION = 3, 95, 60


def clean_cell(rgba: np.ndarray) -> tuple[np.ndarray, int]:
    a = rgba.astype(np.int32)
    alpha = a[..., 3]
    solid = alpha > 0
    if not solid.any():
        return rgba, 0
    depth = ndimage.distance_transform_cdt(solid, metric='chessboard')
    lum = 0.3 * a[..., 0] + 0.59 * a[..., 1] + 0.11 * a[..., 2]
    saturation = a[..., :3].max(-1) - a[..., :3].min(-1)
    light = solid & (depth <= BAND) & (lum > LIGHT) & (saturation < SATURATION)
    labels, _ = ndimage.label(light, structure=np.ones((3, 3)))
    touching = np.unique(labels[light & (depth == 1)])
    rim = np.isin(labels, touching[touching > 0])
    core = solid & ~rim & (alpha >= 200)
    if not rim.any() or not core.any():
        return rgba, 0
    _, (iy, ix) = ndimage.distance_transform_edt(~core, return_indices=True)
    out = rgba.copy()
    out[rim, :3] = rgba[iy[rim], ix[rim], :3]
    return out, int(rim.sum())


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def save(image: Image.Image, path: Path, method: int) -> None:
    image.save(path, format='WEBP', lossless=True, quality=100, method=method, exact=True)


def clean_action(front: Path, action: str) -> int:
    meta_path = front / f'{action}.metadata.json'
    meta = json.loads(meta_path.read_text(encoding='utf-8'))
    sheet = meta['sheet']
    atlas = np.array(Image.open(front / sheet['file']).convert('RGBA'))
    w, h, cols = sheet['cellWidth'], sheet['cellHeight'], sheet['columns']
    changed = 0
    for index in range(sheet['frameCount']):
        y, x = (index // cols) * h, (index % cols) * w
        cell, count = clean_cell(atlas[y:y + h, x:x + w])
        atlas[y:y + h, x:x + w] = cell
        changed += count
    method = sheet.get('compressionMethod', 1)
    save(Image.fromarray(atlas, 'RGBA'), front / sheet['file'], method)
    if not np.array_equal(np.array(Image.open(front / sheet['file']).convert('RGBA')), atlas):
        raise RuntimeError(f'{front / sheet["file"]}: la WebP lossless non coincide')
    poster = meta['poster']
    frame = poster.get('frameIndex', 0)
    py, px = (frame // cols) * h, (frame % cols) * w
    save(Image.fromarray(atlas[py:py + h, px:px + w], 'RGBA'), front / poster['file'], method)
    sheet.update(sizeBytes=(front / sheet['file']).stat().st_size, sha256=sha256(front / sheet['file']))
    poster.update(sizeBytes=(front / poster['file']).stat().st_size, sha256=sha256(front / poster['file']))
    meta.setdefault('qa', {})['rimCleanup'] = {'date': '2026-12-05', 'band': BAND, 'lightLuminance': LIGHT, 'maxSaturation': SATURATION, 'pixels': changed}
    meta_path.write_text(json.dumps(meta, indent=2) + '\n', encoding='utf-8')
    return changed


def main() -> None:
    species = [int(arg) for arg in sys.argv[1:]]
    if not species:
        sys.exit(__doc__)
    for sid in species:
        front = ROOT / 'public/sprites/arkamon' / str(sid) / 'front'
        set_path = front / 'animation-set.metadata.json'
        animation_set = json.loads(set_path.read_text(encoding='utf-8'))
        for action in ACTIONS:
            if not (front / f'{action}.metadata.json').exists():
                continue
            count = clean_action(front, action)
            animation_set['actions'][action] = json.loads((front / f'{action}.metadata.json').read_text(encoding='utf-8'))
            print(f'{sid} {action}: {count} pixel del bordo ricolorati', flush=True)
        set_path.write_text(json.dumps(animation_set, indent=2) + '\n', encoding='utf-8')


if __name__ == '__main__':
    main()
