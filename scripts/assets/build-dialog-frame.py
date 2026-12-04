#!/usr/bin/env python3
"""Cornice della finestra delle interazioni (4 dicembre 2026).

Riusa la cornice dipinta dei messaggi di battaglia (`public/ui/game-art/battle-message-frame.webp`) come
9-slice: toglie le due gemme al centro dei lati lunghi, così il bordo si allunga senza deformarle, e le salva a
parte per sovrapporle al centro. Uscite in `public/ui/dialog/`.

    python3 scripts/assets/build-dialog-frame.py
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / 'public/ui/game-art/battle-message-frame.webp'
OUT = ROOT / 'public/ui/dialog'

GEM_X = (680, 920)     # gemma centrale, lato lungo
TOP = (0, 160)         # fascia della gemma in alto
BOTTOM = (600, 767)    # fascia della gemma in basso
PATCH_X = 440          # tratto liscio del bordo da copiare al posto della gemma
CROP = (4, 68, 1595, 707)  # cornice senza il margine trasparente: le gemme sporgono di 68 px sopra e 60 px sotto


def main() -> None:
    frame = Image.open(SOURCE).convert('RGBA')
    gem_top = frame.crop((GEM_X[0], TOP[0], GEM_X[1], TOP[1]))
    gem_bottom = frame.crop((GEM_X[0], BOTTOM[0], GEM_X[1], BOTTOM[1]))
    width = GEM_X[1] - GEM_X[0]
    for y0, y1 in (TOP, BOTTOM):
        strip = frame.crop((PATCH_X, y0, PATCH_X + width, y1))
        frame.paste(strip, (GEM_X[0], y0))
    frame = frame.crop(CROP)
    OUT.mkdir(parents=True, exist_ok=True)
    frame.save(OUT / 'frame.webp', 'WEBP', quality=88, method=6)
    gem_top.save(OUT / 'gem-top.webp', 'WEBP', quality=90, method=6)
    gem_bottom.save(OUT / 'gem-bottom.webp', 'WEBP', quality=90, method=6)
    print('Cornice:', frame.size, '· gemme:', gem_top.size)


if __name__ == '__main__':
    main()
