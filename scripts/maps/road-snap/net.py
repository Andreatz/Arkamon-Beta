"""Pallini sulle strade delle pitture 8K (11 dicembre 2026, richiesta dell'utente).

Lettura delle reti compatte di `src/data/localMaps/*.ts` e cartella di lavoro comune agli script.
Procedura (da `scripts/maps/road-snap/`, con scikit-learn, scikit-image e OpenCV):

1. `python3 snap.py <Mappa>`: impara dalla rete stessa che cosa è strada sulla pittura (classificatore di colore
   e tessitura), sposta ogni pallino sul punto di strada più vicino (al massimo 48 px su 1360) e scrive
   `$ROAD_SNAP_WORK/snap_<Mappa>.json` e un'immagine di controllo.
2. Controllo a occhio; le correzioni a mano (px su 1360 × 765) vanno in `overrides.json`.
3. `python3 finalize.py <Mappa>…`: applica le correzioni, ritraccia le strade lungo quelle dipinte evitando gli altri
   pallini e riscrive solo le coordinate nel file della mappa (ID, etichette e collegamenti restano).
"""
import os, re, pathlib
ROOT = pathlib.Path(__file__).resolve().parents[3]
WORK = os.environ.get('ROAD_SNAP_WORK', '/tmp/road-snap')
os.makedirs(WORK, exist_ok=True)
def field(src, name):
    m = re.search(name + r":\s*((?:'[^']*'\s*(?:\+\s*)?)+)", src)
    return ''.join(re.findall(r"'([^']*)'", m.group(1)))
def read(ts):
    src = (ROOT / 'src/data/localMaps' / f'{ts}.ts').read_text()
    image = re.search(r"image:\s*'([^']+)'", src).group(1)
    nodes = {}
    for e in field(src, 'nodes').split('|'):
        p = e.split(',')
        nodes[p[0]] = [int(p[1]) / 1000, int(p[2]) / 1000]
    roads = []
    for e in field(src, 'roads').split('|'):
        p = e.split(',')
        pts = [(int(p[i]) / 1000, int(p[i+1]) / 1000) for i in range(2, len(p) - 1, 2)]
        roads.append((p[0], p[1], pts))
    return {'image': image, 'nodes': nodes, 'roads': roads, 'src': src}
