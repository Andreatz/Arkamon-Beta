#!/usr/bin/env python3
"""Converte i ritratti degli NPC consegnati dall'utente in `public/ui/npc/<id>.webp` (le cartelle copiate nel sito sono quelle di `STATIC_DIRS`) (4 dicembre 2026).

    python3 scripts/assets/import-npc-portraits.py [--inbox asset-inbox/lotto-2]

L'elenco dei file e degli id è in `scripts/data/interazioni-documento/portraits.py`. Ogni immagine (PNG o JPG con
trasparenza) viene ritagliata sul personaggio, ripulita dagli aloni quasi invisibili e ridotta a 640 px d'altezza.
Un file mancante viene segnalato senza fermare gli altri.
"""
import pathlib, sys
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts/data/interazioni-documento'))
from portraits import FILES  # noqa: E402

HEIGHT = 640
args = sys.argv[1:]
inbox = ROOT / (args[args.index('--inbox') + 1] if '--inbox' in args else 'asset-inbox/lotto-2')
out = ROOT / 'public/ui/npc'
out.mkdir(parents=True, exist_ok=True)

missing = []
for portrait, name in sorted(FILES.items()):
    source = inbox / name
    if not source.exists():
        missing.append(name)
        continue
    image = Image.open(source).convert('RGBA')
    # Gli sfondi trasparenti hanno aloni con alfa di poche unità: li azzera prima del ritaglio.
    alpha = image.getchannel('A').point(lambda value: 0 if value < 10 else value)
    image.putalpha(alpha)
    box = alpha.point(lambda value: 255 if value > 24 else 0).getbbox()
    if box: image = image.crop(box)
    if image.height > HEIGHT: image = image.resize((round(image.width * HEIGHT / image.height), HEIGHT), Image.LANCZOS)
    target = out / f'{portrait}.webp'
    image.save(target, 'WEBP', quality=84, method=6)
    print(f'{name} -> public/ui/npc/{target.name} ({image.width}×{image.height}, {target.stat().st_size // 1024} KB)')

if missing: print('Mancano:', ', '.join(missing))
