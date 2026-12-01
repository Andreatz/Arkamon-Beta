"""Scheda di navigazione divisa per il ritaglio a nove parti (29 novembre 2026).

La cornice fornita (public/ui/reference-png/tab-frame.webp) ha uno stemma al centro del bordo
superiore: con `border-image` verrebbe stirato insieme al bordo. Lo script produce
- tab-frame-plain.webp: la stessa cornice con il bordo superiore dritto al posto dello stemma;
- tab-crest.webp: solo lo stemma, con bordi sfumati, da sovrapporre al centro in alto.
Le dimensioni restano quelle della cornice originale (1200×402) per lo stemma alla stessa scala.

Uso: python3 scripts/ui/derive-tab-frame.py
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / 'public/ui/reference-png/tab-frame.webp'
OUT = ROOT / 'public/ui/frames'
# Stemma tra x 481 e 718, fino a y ~155: la zona viene ricostruita sfumando le colonne ai due lati.
X0, X1, Y1 = 470, 731, 168

frame = np.array(Image.open(SOURCE).convert('RGBA'))
plain = frame.copy()
left, right = frame[:Y1, X0 - 1].astype(float), frame[:Y1, X1].astype(float)
weights = np.linspace(0, 1, X1 - X0)[None, :, None]
plain[:Y1, X0:X1] = (left[:, None] * (1 - weights) + right[:, None] * weights).round().astype(np.uint8)

diff = np.abs(frame[:Y1, X0:X1].astype(int) - plain[:Y1, X0:X1].astype(int)).max(axis=2) > 24
mask = Image.fromarray((diff * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(3))
crest = frame[:Y1, X0:X1].copy()
crest[..., 3] = (crest[..., 3].astype(float) * np.array(mask) / 255).astype(np.uint8)

OUT.mkdir(parents=True, exist_ok=True)
Image.fromarray(plain).save(OUT / 'tab-frame-plain.webp', quality=94, method=4)
Image.fromarray(crest).save(OUT / 'tab-crest.webp', quality=94, method=4)
print('tab-frame-plain', plain.shape[1], plain.shape[0], '· tab-crest', crest.shape[1], crest.shape[0])
