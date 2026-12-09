#!/usr/bin/env python3
"""Guide di impaginazione per ridipingere le mappe locali da zero (9 dicembre 2026).

Ogni guida contiene soltanto ciò che il gioco deve ritrovare identico:
- le strade della rete (`roads` di `src/data/localMaps/*.ts`), come nastri color sabbia;
- i pallini (`nodes`), come dischi rossi pieni nello stesso punto e della stessa misura;
- facoltativamente l'acqua, ricavata dal colore della pittura originale, come campitura blu piatta.

Tutto il resto è un fondo neutro: edifici, vegetazione e dettagli li descrive il prompt.

Uso:
    python3 scripts/maps/build-layout-guides.py [Mappa ...] [--out cartella] [--width 3240] [--no-water]
"""
from __future__ import annotations

import argparse
import math
import pathlib
import re

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = pathlib.Path(__file__).resolve().parents[2]
MAPS = ROOT / 'src' / 'data' / 'localMaps'
SOURCES = ROOT / 'data-source' / 'maps'

BACKGROUND = (236, 233, 226)
ROAD = (205, 178, 128)
ROAD_EDGE = (150, 125, 85)
WATER = (64, 150, 205)
DOT = (225, 20, 20)

# Correzioni per mappa della maschera dell'acqua, controllate a occhio il 9 dicembre 2026:
# - `water: False` dove il blu non è acqua (neve, cielo notturno, cristalli, luci);
# - `sky`: percentuale alta della pittura in cui il blu è cielo, non acqua;
# - `clear`: rettangoli (x0, y0, x1, y1 in percentuale) dove il blu è vetro o luce;
# - `dark`: acqua notturna, più scura e meno satura.
WATER_RULES = {
    'Percorso_3': {'water': False},
    'Leggendario_Percorso_3': {'water': False},
    'Leggendario_Percorso_11': {'water': False},
    'Leggendario_Percorso_12': {'water': False},
    'Nascondiglio_Team_Towers': {'water': False},
    'Lega-1': {'water': False},
    'Lega-2': {'water': False},
    'Percorso_4': {'sky': 10},
    'Percorso_6': {'sky': 8},
    'Percorso_9': {'sky': 8},
    'Percorso_11': {'sky': 20, 'dark': True},
    'Percorso_12': {'sky': 15},
    'Grosseto': {'sky': 8},
    'Pescara': {'sky': 8, 'dark': True},
    'Milano': {'water': False},
    'Pordenone': {'clear': [(36, 0, 64, 26)]},
}


def read_network(path: pathlib.Path) -> dict:
    text = path.read_text()
    def field(name: str) -> str:
        match = re.search(rf"{name}:\s*((?:'[^']*'\s*\+?\s*)+)", text)
        return ''.join(re.findall(r"'([^']*)'", match.group(1))) if match else ''
    nodes = {}
    for entry in field('nodes').split('|'):
        parts = entry.split(',')
        nodes[parts[0]] = (int(parts[1]) / 1000, int(parts[2]) / 1000)
    roads = []
    for entry in field('roads').split('|'):
        parts = entry.split(',')
        inner = [(int(parts[i]) / 1000, int(parts[i + 1]) / 1000) for i in range(2, len(parts) - 1, 2)]
        roads.append([nodes[parts[0]], *inner, nodes[parts[1]]])
    image = re.search(r"image:\s*'/maps/([^']+)\.webp'", text).group(1)
    return {'id': path.stem, 'image': image, 'nodes': nodes, 'roads': roads}


def smooth(points: list[tuple[float, float]], steps: int = 12) -> list[tuple[float, float]]:
    """Catmull-Rom attraverso i vertici, così i nastri seguono le curve senza spigoli."""
    if len(points) < 3:
        return points
    padded = [points[0], *points, points[-1]]
    out = []
    for i in range(1, len(padded) - 2):
        p0, p1, p2, p3 = padded[i - 1], padded[i], padded[i + 1], padded[i + 2]
        for s in range(steps):
            t = s / steps
            t2, t3 = t * t, t * t * t
            out.append(tuple(0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2
                                    + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3) for k in range(2)))
    out.append(points[-1])
    return out


def water_mask(source: pathlib.Path, size: tuple[int, int], rules: dict | None = None) -> Image.Image:
    rules = rules or {}
    rgb = np.asarray(Image.open(source).convert('RGB').resize(size, Image.LANCZOS), dtype=np.float32) / 255
    hsv = np.asarray(Image.open(source).convert('RGB').resize(size, Image.LANCZOS).convert('HSV'), dtype=np.float32)
    hue, sat, val = hsv[..., 0] * 360 / 255, hsv[..., 1] / 255, hsv[..., 2] / 255
    if rules.get('dark'):
        blue = (hue > 170) & (hue < 250) & (sat > 0.3) & (val > 0.12) & (rgb[..., 2] > rgb[..., 0] + 0.08)
    else:
        blue = (hue > 165) & (hue < 240) & (sat > 0.3) & (val > 0.3) & (rgb[..., 2] > rgb[..., 0] + 0.12)
    h, w = blue.shape
    if rules.get('sky'):
        blue[: round(h * rules['sky'] / 100)] = False
    for x0, y0, x1, y1 in rules.get('clear', []):
        blue[round(h * y0 / 100):round(h * y1 / 100), round(w * x0 / 100):round(w * x1 / 100)] = False
    mask = Image.fromarray((blue * 255).astype(np.uint8)).filter(ImageFilter.MedianFilter(9))
    # tiene solo le macchie grandi (mare, laghi, fiumi), non tetti o vetri azzurri
    arr = np.asarray(mask) > 127
    from scipy import ndimage
    # chiusura con bordo riflesso: unisce i canali spezzati da riflessi e barche senza erodere i bordi
    grow = max(3, round(size[0] * 0.003))
    padded = np.pad(arr, grow * 2, mode='reflect')
    arr = ndimage.binary_closing(padded, iterations=grow)[grow * 2:-grow * 2, grow * 2:-grow * 2]
    # tiene solo le macchie d'acqua grandi (mare, canali, laghi), non tetti o vetri azzurri
    labels, count = ndimage.label(arr)
    if count:
        sizes = ndimage.sum(arr, labels, range(1, count + 1))
        arr = np.isin(labels, 1 + np.flatnonzero(sizes > arr.size * 0.0015))
    # le piccole macchie di terra dentro l'acqua sono barche: diventano acqua (le isole restano)
    land, n = ndimage.label(~arr)
    if n:
        areas = ndimage.sum(~arr, land, range(1, n + 1))
        arr |= np.isin(land, 1 + np.flatnonzero(areas < arr.size * 0.0008))
    return Image.fromarray((arr * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2)).point(lambda v: 255 if v > 127 else 0)


def dot_radius(source: pathlib.Path, nodes: dict, width: int) -> float:
    """Raggio medio dei pallini dipinti, misurato sulla pittura originale."""
    im = np.asarray(Image.open(source).convert('RGB'), dtype=np.int32)
    h, w = im.shape[:2]
    red = (im[..., 0] > 170) & (im[..., 1] < 90) & (im[..., 2] < 90)
    radii = []
    for x, y in nodes.values():
        cx, cy = int(x / 100 * w), int(y / 100 * h)
        r0 = int(w * 0.03)
        win = red[max(0, cy - r0):cy + r0, max(0, cx - r0):cx + r0]
        if win.sum() > 20:
            radii.append(math.sqrt(win.sum() / math.pi))
    radius = float(np.median(radii)) / w if radii else 0.011
    return max(0.008, min(radius, 0.016)) * width


def render(network: dict, width: int, water: bool) -> tuple[Image.Image, tuple[int, int]]:
    """Guida in 16:9 (il formato del generatore): la mappa 5:3 al centro, l'acqua prolungata nei margini."""
    source = SOURCES / f"{network['image']}.png"
    with Image.open(source) as original:
        sw, sh = original.size
    height = round(width * sh / sw)
    full_w, full_h = max(width, round(height * 16 / 9)), max(height, round(width * 9 / 16))
    ox, oy = (full_w - width) // 2, (full_h - height) // 2
    canvas = Image.new('RGB', (full_w, full_h), BACKGROUND)
    rules = WATER_RULES.get(network['image'], {})
    if water and rules.get('water', True):
        mask = np.asarray(water_mask(source, (width, height), rules))
        mask = np.pad(mask, ((oy, full_h - height - oy), (ox, full_w - width - ox)), mode='edge')
        canvas.paste(Image.new('RGB', canvas.size, WATER), mask=Image.fromarray(mask))
    draw = ImageDraw.Draw(canvas)
    radius = dot_radius(source, network['nodes'], width)
    road = max(6, round(radius * 1.5))
    to_px = lambda p: (ox + p[0] / 100 * width, oy + p[1] / 100 * height)
    # nastri stampati a dischi lungo la linea densificata: niente giunture spezzate
    for colour, half in ((ROAD_EDGE, road / 2 + max(2, road * 0.18)), (ROAD, road / 2)):
        for points in network['roads']:
            line = [to_px(p) for p in smooth(points)]
            for (x0, y0), (x1, y1) in zip(line, line[1:]):
                steps = max(1, int(math.hypot(x1 - x0, y1 - y0) / max(1, half / 3)))
                for k in range(steps + 1):
                    x, y = x0 + (x1 - x0) * k / steps, y0 + (y1 - y0) * k / steps
                    draw.ellipse((x - half, y - half, x + half, y + half), fill=colour)
    for x, y in network['nodes'].values():
        cx, cy = to_px((x, y))
        draw.ellipse((cx - radius, cy - radius, cx + radius, cy + radius), fill=DOT)
    return canvas, (ox, oy)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument('maps', nargs='*')
    parser.add_argument('--out', default='/tmp/guide-mappe')
    parser.add_argument('--width', type=int, default=3240)
    parser.add_argument('--no-water', action='store_true')
    args = parser.parse_args()
    out = pathlib.Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    files = [MAPS / f'{name}.ts' for name in args.maps] if args.maps else sorted(
        p for p in MAPS.glob('*.ts') if p.stem not in {'codec', 'types', 'artworkInventory', 'index'} and 'Percorso' in p.read_text() or p.stem[0].isupper())
    for path in files:
        if path.stem in {'codec', 'types', 'artworkInventory', 'index'}:
            continue
        network = read_network(path)
        image, offset = render(network, args.width, not args.no_water)
        target = out / f"{network['image']}-guida.png"
        image.save(target, optimize=True)
        print(target.name, image.size, 'margini', offset, len(network['nodes']), 'pallini', len(network['roads']), 'strade')


if __name__ == '__main__':
    main()
