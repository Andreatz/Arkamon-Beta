#!/usr/bin/env python3
"""Pupazzetti degli NPC (5 dicembre 2026): figure intere consegnate dall'utente su sfondo magenta.

    python3 scripts/assets/import-npc-figures.py [--inbox asset-inbox/lotto-2] [--only npc-aut,...]

Per ogni ritratto di `scripts/data/interazioni-documento/portraits.py` cerca il pupazzetto in `<inbox>/pupazzetti`
tramite `<inbox>/Stato-Lotto-2.csv` (ritratto sorgente -> pupazzetto) o, in mancanza, con lo stesso nome del
ritratto. Lo sfondo magenta diventa trasparente:

1. il colore della chiave è la mediana del bordo dell'immagine;
2. è sfondo tutto ciò che è vicino alla chiave e collegato al bordo, più le zone chiuse quasi identiche alla
   chiave (gli spazi fra braccia e corpo) e, dal 6 dicembre 2026, le lenti degli occhiali (`glass`). Il rosa e il
   viola dei vestiti, chiusi dal contorno scuro, restano;
3. nella fascia di pochi pixel attorno allo sfondo l'opacità segue la distanza dalla chiave e il colore viene
   «smescolato» dal magenta, così il bordo non resta rosa.

Il risultato, ritagliato e ridotto a `HEIGHT` px d'altezza, va in `public/ui/npc-figure/<id>.webp`.
"""
import csv, pathlib, sys
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts/data/interazioni-documento'))
from portraits import FILES  # noqa: E402

HEIGHT = 360
QUALITY = 82
NEAR_KEY = 78      # distanza dalla chiave entro cui un pixel collegato al bordo è sfondo
HOLE_KEY = 34      # zone chiuse: sfondo solo se quasi identiche alla chiave
EDGE_PX = 3        # larghezza della fascia di transizione
SOLID = 150        # oltre questa distanza dalla chiave il pixel è pieno

LENS_SEED = 80     # lenti: pixel chiusi vicini alla chiave da cui parte la lente (come NEAR_KEY, più un margine per i riflessi)
LENS_MIN = 8       # semi più piccoli sono rumore


def glass(rgb: np.ndarray, dist: np.ndarray, background: np.ndarray) -> np.ndarray:
    """Lenti degli occhiali (6 dicembre 2026, pupazzetti nuovi del lotto 2): dentro la montatura si vede il magenta
    dello sfondo, schiarito dai riflessi. È vetro: parte dai pixel chiusi quasi identici alla chiave e si allarga
    sui pixel di tinta magenta vicini, se la zona nel complesso ha ancora il colore della chiave. Il rosa e il viola
    dei vestiti, i cristalli e le aure restano."""
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    seeds = (dist < LENS_SEED) & ~background
    tint = (r > 120) & (b > 120) & (g < r - 60) & (g < b - 60) & ~background
    regions, count = ndimage.label(tint | seeds)
    if not count: return np.zeros_like(background)
    index = np.arange(1, count + 1)
    seeded = ndimage.sum(seeds, regions, index=index)
    # Il vetro lascia vedere il magenta della chiave (rosso ≈ blu, verde basso, rosso alto); cristalli, aure e
    # bagliori viola dei personaggi hanno il blu sopra il rosso o un rosso più scuro e restano.
    mean_r, mean_g, mean_b = (ndimage.mean(channel, regions, index=index) for channel in (r, g, b))
    keep = (seeded >= LENS_MIN) & (mean_r > 200) & (mean_g < 100) & (mean_r - mean_b > -10)
    return np.isin(regions, index[keep])


def cut_out(image: Image.Image, lenses: bool = False) -> Image.Image:
    rgb = np.asarray(image.convert('RGB')).astype(np.float32)
    h, w, _ = rgb.shape
    border = np.concatenate([rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]])
    key = np.median(border, axis=0)
    dist = np.sqrt(((rgb - key) ** 2).sum(axis=2))

    near, count = ndimage.label(dist < NEAR_KEY)
    edge_labels = np.unique(np.concatenate([near[0], near[-1], near[:, 0], near[:, -1]]))
    background = np.isin(near, edge_labels[edge_labels > 0])
    holes, hole_count = ndimage.label((dist < HOLE_KEY) & ~background)
    if hole_count:
        sizes = ndimage.sum(np.ones_like(dist), holes, index=np.arange(1, hole_count + 1))
        background |= np.isin(holes, np.flatnonzero(sizes >= 24) + 1)
    if lenses: background |= glass(rgb, dist, background)

    band = ndimage.binary_dilation(background, iterations=EDGE_PX) & ~background
    alpha = np.where(background, 0.0, 1.0)
    ramp = np.clip((dist - HOLE_KEY) / (SOLID - HOLE_KEY), 0, 1)
    alpha[band] = ramp[band]

    # Smescola il magenta: colore = a·primo piano + (1 − a)·chiave.
    safe = np.maximum(alpha, 0.05)[..., None]
    unmixed = np.clip((rgb - (1 - safe) * key) / safe, 0, 255)
    color = np.where(band[..., None], unmixed, rgb)
    # Residuo di magenta sui pixel di bordo: il rosso e il blu non superano il verde più del necessario.
    spill = np.clip(np.minimum(color[..., 0], color[..., 2]) - color[..., 1] - 40, 0, None)
    color[..., 0] -= np.where(band, spill, 0)
    color[..., 2] -= np.where(band, spill, 0)

    color[background] = 0
    rgba = np.dstack([np.clip(color, 0, 255), alpha * 255]).astype(np.uint8)
    result = Image.fromarray(rgba, 'RGBA')
    box = Image.fromarray((alpha > 0.1).astype(np.uint8) * 255).getbbox()
    return result.crop(box) if box else result


def main() -> None:
    args = sys.argv[1:]
    inbox = ROOT / (args[args.index('--inbox') + 1] if '--inbox' in args else 'asset-inbox/lotto-2')
    only = set(args[args.index('--only') + 1].split(',')) if '--only' in args else None
    figures = inbox / 'pupazzetti'
    out = ROOT / 'public/ui/npc-figure'
    out.mkdir(parents=True, exist_ok=True)

    by_source = {}
    status = inbox / 'Stato-Lotto-2.csv'
    if status.exists():
        for row in csv.DictReader(status.open(encoding='utf-8-sig')):
            by_source[pathlib.Path(row['Ritratto sorgente']).name] = row['Pupazzetto PNG']


    missing = []
    for portrait, source in sorted(FILES.items()):
        if only and portrait not in only: continue
        name = by_source.get(source, pathlib.Path(source).with_suffix('.png').name)
        path = figures / name
        if not path.exists():
            missing.append(f'{portrait} ({name})')
            continue
        image = cut_out(Image.open(path), lenses=True)
        if image.height > HEIGHT: image = image.resize((round(image.width * HEIGHT / image.height), HEIGHT), Image.LANCZOS)
        target = out / f'{portrait}.webp'
        image.save(target, 'WEBP', quality=QUALITY, method=6)
        print(f'{name} -> public/ui/npc-figure/{target.name} ({image.width}×{image.height}, {target.stat().st_size // 1024} KB)')

    if missing: print('Pupazzetti mancanti:', ', '.join(missing))


if __name__ == '__main__':
    main()
