#!/usr/bin/env python3
"""Sfondi di battaglia (10 dicembre 2026, pitture 8K dell'utente).

Le pitture originali stanno in `data-source/backgrounds-8k/` (JPG 10880 × 6120, fuori dal sito). Lo script scrive in
`public/backgrounds/<nome>.webp` la versione per la battaglia, larga 1920 px (la scena è 16:9 e non si ingrandisce; il limite di Pages non lascia spazio a di più).
Le mappe di profondità per la parallasse si rifanno poi con `scripts/depth/generate-depth-maps.py`.

    python3 scripts/assets/build-battle-backgrounds.py              # tutti
    python3 scripts/assets/build-battle-backgrounds.py Roma Napoli  # solo alcuni
"""
from __future__ import annotations

import argparse
from pathlib import Path

import cv2

ROOT = Path(__file__).resolve().parents[2]
SOURCES = ROOT / 'data-source/backgrounds-8k'
PUBLIC = ROOT / 'public/backgrounds'
WIDTH = 1920
QUALITY = 85


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('names', nargs='*')
    args = parser.parse_args()
    for source in sorted(SOURCES.glob('*.jpg')):
        if args.names and source.stem not in args.names:
            continue
        image = cv2.imread(str(source), cv2.IMREAD_REDUCED_COLOR_2)
        height = round(WIDTH * image.shape[0] / image.shape[1])
        small = cv2.resize(image, (WIDTH, height), interpolation=cv2.INTER_AREA)
        cv2.imwrite(str(PUBLIC / f'{source.stem}.webp'), small, [cv2.IMWRITE_WEBP_QUALITY, QUALITY])
        print(source.stem, flush=True)


if __name__ == '__main__':
    main()
