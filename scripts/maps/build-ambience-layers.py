#!/usr/bin/env python3
"""Livelli d'ambiente delle mappe locali (11 dicembre 2026, richiesta dell'utente).

Dalle pitture 8K (`data-source/maps-8k/*.jpg`) ricava tre tipi di livello trasparente a 1920×1080:

- `<pittura>-lava.webp`   bagliore della lava (pixel arancio-rossi accesi), pulsa in gioco;
- `<pittura>-falls.webp`  maschera delle cascate (schiuma chiara dentro i riquadri indicati qui sotto),
                          su cui il gioco fa scorrere strisce d'acqua;
- `<pittura>-lights-a/b.webp`  luci calde della città di notte, in due gruppi che tremolano sfasati.

I riquadri sono in percentuale della pittura (x0, y0, x1, y1). Scrive anche `src/data/mapAmbienceLayers.json`
con l'elenco dei livelli prodotti. Uso: python3 scripts/maps/build-ambience-layers.py
"""
import json
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / 'data-source/maps-8k'
OUT = ROOT / 'public/maps/ambience'
W, H = 1920, 1080

WHOLE = [(0, 0, 100, 100)]
LAVA = {
    'Nascondiglio': WHOLE,
    'Leggendario_Percorso_12': WHOLE,
    'Percorso_12': WHOLE,
    'Percorso_9': [(80, 0, 100, 12)],
    'Lega-2': [(4, 24, 27, 47)],
}
FALLS = {
    'Percorso_1': [(12, 2, 18, 19), (52, 74, 60, 87)],
    'Percorso_2': [(17, 2, 24, 21), (86, 78, 97, 97)],
    'Percorso_3': [(19, 38, 26, 58), (35, 77, 40, 98), (55, 25, 66, 57)],
    'Percorso_4': [(2, 15, 7, 25), (33, 13, 38, 30), (10, 42, 16, 60), (43, 47, 47, 62), (40, 78, 47, 95), (78, 63, 84, 80)],
    'Percorso_6': [(30, 17, 37, 33), (34, 45, 40, 58), (38, 63, 48, 88), (70, 32, 78, 48), (80, 68, 88, 88)],
    'Percorso_9': [(44, 38, 50, 48), (37, 80, 45, 98), (73, 70, 79, 86)],
    'Percorso_10': [(52, 17, 58, 42)],
    'Percorso_15-1': [(37, 18, 43, 38), (64, 22, 71, 46), (64, 52, 70, 68), (40, 78, 48, 98)],
    'Percorso_15-2': [(26, 6, 33, 40), (34, 78, 43, 93), (63, 35, 70, 48)],
    'Leggendario_Percorso_3': [(14, 36, 17, 48), (26, 24, 29, 32), (31, 78, 35, 95), (67, 66, 71, 80)],
    'Lega-2': [(4, 4, 11, 16), (23, 6, 29, 16), (23, 49, 28, 58)],
}
# Sulla neve la schiuma bianca si confonde col manto: lì conta solo l'acqua azzurrina.
SNOW = {'Percorso_3', 'Leggendario_Percorso_3'}
LIGHTS = {'Milano': WHOLE, 'Lega-1': WHOLE}


def load(name: str) -> np.ndarray:
    image = cv2.imread(str(SOURCE / f'{name}.jpg'))
    if image is None:
        raise SystemExit(f'Pittura mancante: {name}')
    return cv2.resize(image, (W, H), interpolation=cv2.INTER_AREA)


def box_mask(boxes) -> np.ndarray:
    mask = np.zeros((H, W), np.uint8)
    for x0, y0, x1, y1 in boxes:
        mask[int(y0 / 100 * H):int(y1 / 100 * H), int(x0 / 100 * W):int(x1 / 100 * W)] = 1
    return mask


def save(name: str, kind: str, bgr: np.ndarray, alpha: np.ndarray) -> str:
    OUT.mkdir(parents=True, exist_ok=True)
    rgba = np.dstack([bgr, alpha])
    path = OUT / f'{name}-{kind}.webp'
    cv2.imwrite(str(path), rgba, [cv2.IMWRITE_WEBP_QUALITY, 82])
    return f'/maps/ambience/{path.name}'


def lava(name: str, boxes) -> str:
    image = load(name)
    hsv = cv2.cvtColor(image, cv2.COLOR_BGR2HSV)
    h, s, v = [channel.astype(np.int16) for channel in cv2.split(hsv)]
    mask = (((h <= 24) | (h >= 172)) & (s >= 140) & (v >= 190)).astype(np.uint8) * box_mask(boxes)
    alpha = cv2.GaussianBlur(cv2.dilate(mask * 255, np.ones((3, 3), np.uint8)), (0, 0), 2.2)
    glow = cv2.convertScaleAbs(image, alpha=1.35, beta=20)
    return save(name, 'lava', glow, alpha)


def falls(name: str, boxes) -> str:
    image = load(name)
    hsv = cv2.cvtColor(image, cv2.COLOR_BGR2HSV)
    h, s, v = [channel.astype(np.int16) for channel in cv2.split(hsv)]
    if name in SNOW:
        foam = ((h >= 84) & (h <= 112) & (s >= 28) & (s < 170) & (v >= 150)).astype(np.uint8)
    else:
        foam = (((s < 90) & (v >= 175)) | ((h >= 78) & (h <= 108) & (s < 170) & (v >= 160))).astype(np.uint8)
    mask = cv2.morphologyEx(foam * box_mask(boxes), cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    alpha = cv2.GaussianBlur(mask * 255, (0, 0), 1.6)
    return save(name, 'falls', np.full((H, W, 3), 255, np.uint8), alpha)


def lights(name: str, boxes) -> list[str]:
    image = load(name)
    hsv = cv2.cvtColor(image, cv2.COLOR_BGR2HSV)
    h, s, v = [channel.astype(np.int16) for channel in cv2.split(hsv)]
    mask = ((h >= 10) & (h <= 36) & (s >= 80) & (v >= 205)).astype(np.uint8) * box_mask(boxes)
    count, labels = cv2.connectedComponents(mask, connectivity=8)
    # Gruppi stabili: ogni luce cade nel gruppo a o b secondo il suo numero (pittura fissa → risultato fisso).
    group = (np.arange(count) * 2654435761 % 7) % 2
    paths = []
    for index, kind in enumerate(('lights-a', 'lights-b')):
        selected = ((labels > 0) & (group[labels] == index)).astype(np.uint8) * 255
        alpha = cv2.GaussianBlur(cv2.dilate(selected, np.ones((5, 5), np.uint8)), (0, 0), 3.2)
        color = np.zeros((H, W, 3), np.uint8)
        color[:] = (120, 215, 255)  # BGR: giallo caldo
        paths.append(save(name, kind, color, alpha))
    return paths


def main() -> None:
    result: dict[str, dict[str, object]] = {}
    for name, boxes in LAVA.items():
        result.setdefault(name, {})['lava'] = lava(name, boxes)
    for name, boxes in FALLS.items():
        result.setdefault(name, {})['falls'] = falls(name, boxes)
    for name, boxes in LIGHTS.items():
        result.setdefault(name, {})['lights'] = lights(name, boxes)
    data = {'_descrizione': 'Livelli d’ambiente delle mappe locali, generati da scripts/maps/build-ambience-layers.py: non modificare a mano.', 'maps': result}
    (ROOT / 'src/data/mapAmbienceLayers.json').write_text(json.dumps(data, ensure_ascii=False, indent=1) + '\n')
    total = sum(path.stat().st_size for path in OUT.glob('*.webp'))
    print(f'{len(list(OUT.glob("*.webp")))} livelli, {total / 1024:.0f} KiB')


if __name__ == '__main__':
    main()
