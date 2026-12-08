#!/usr/bin/env python3
"""
Centra gli emblemi dei tipi (8 dicembre 2026, segnalazione dell'utente: «i simboli dei tipi non sono centrati nella cornice»).

Le tessere `public/ui/game-art/type-*.webp`, ritagliate dalla griglia consegnata, hanno gli svolazzi laterali tagliati in modo
diverso: il centro del cerchio non coincide con il centro dell'immagine. Il centro vero sta sull'asse delle due gemme (in alto e
in basso): lo script porta quell'asse al centro di una tela quadrata trasparente e aggiorna le misure in `src/data/gameArt.json`.
Rilanciarlo non cambia nulla (le tessere già centrate restano uguali).

    python3 scripts/assets/center-type-emblems.py
"""
import json
import pathlib

from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[2]
ART = ROOT / 'public/ui/game-art'
CATALOG = ROOT / 'src/data/gameArt.json'


def gem_axis(image: Image.Image) -> tuple[float, float]:
    alpha = image.getchannel('A')
    width, height = image.size
    box = alpha.point(lambda a: 255 if a > 40 else 0).getbbox()
    top, bottom = box[1], box[3]
    band = max(2, round((bottom - top) * 0.06))
    xs = [x for y in range(top, top + band) for x in range(width) if alpha.getpixel((x, y)) > 40]
    xs += [x for y in range(bottom - band, bottom) for x in range(width) if alpha.getpixel((x, y)) > 40]
    return sum(xs) / len(xs), (top + bottom) / 2


def main() -> None:
    catalog = json.loads(CATALOG.read_text())
    for entry in catalog['assets']:
        if not entry['id'].startswith('type-'):
            continue
        path = ART / entry['file']
        image = Image.open(path).convert('RGBA')
        cx, cy = gem_axis(image)
        if image.width == image.height and abs(cx - image.width / 2) <= 1.5 and abs(cy - image.height / 2) <= 1.5:
            continue
        box = image.getchannel('A').point(lambda a: 255 if a > 40 else 0).getbbox()
        half = max(cx - box[0], box[2] - cx, cy - box[1], box[3] - cy)
        side = int(round(half * 2))
        canvas = Image.new('RGBA', (side, side), (0, 0, 0, 0))
        canvas.alpha_composite(image, (int(round(side / 2 - cx)), int(round(side / 2 - cy))))
        canvas.save(path, 'WEBP', quality=90, alpha_quality=100, method=5)
        entry['width'], entry['height'] = side, side
        print(f"{entry['file']}: asse delle gemme {cx:.1f}, {cy:.1f} → tela {side}×{side}")
    CATALOG.write_text(json.dumps(catalog, indent=2, ensure_ascii=False) + '\n')


if __name__ == '__main__':
    main()
