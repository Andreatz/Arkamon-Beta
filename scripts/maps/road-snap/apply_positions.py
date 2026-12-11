"""Rende di gioco le posizioni dei pallini spostate a mano (11 dicembre 2026, richiesta dell'utente).

Uso: python3 apply_positions.py arkamon-pallini-AAAA-MM-GG.json

Il file viene da Admin → «Sposta pallini» → «Esporta posizioni» sulla mappa locale. Per ogni mappa:
- le coordinate dei pallini spostati diventano quelle del file (ID, etichette e collegamenti non cambiano);
- solo le strade che toccano un pallino spostato vengono ritracciate lungo le strade dipinte, evitando gli altri pallini;
  le altre strade restano come sono.
Un'immagine di controllo per mappa va in $ROAD_SNAP_WORK/applied_<Mappa>.jpg.
"""
import sys, json, re, cv2
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__))); import net, prob, snap
from finalize import field_span, encode, c
W, H = prob.W, prob.H

def map_files():
    """Identificatore della mappa → nome del file .ts."""
    out = {}
    for path in (net.ROOT / 'src/data/localMaps').glob('*.ts'):
        match = re.search(r"\bid:\s*'([^']+)'", path.read_text())
        if match and path.stem not in ('codec', 'types'): out[match.group(1)] = path.stem
    return out

def apply(ts, moved):
    prob.SKIP_COLORED = ts in snap.WATER_PATHS
    n = net.read(ts)
    # Nel gioco i pallini si chiamano «n<numero>», nel formato compatto solo «<numero>».
    moved = {(k[1:] if k.startswith('n') and k[1:] in n['nodes'] else k): v for k, v in moved.items()}
    unknown = [k for k in moved if k not in n['nodes']]
    if unknown: raise SystemExit(f'{ts}: pallini sconosciuti {unknown}')
    nodes = {k: list(v) for k, v in n['nodes'].items()}
    for k, p in moved.items(): nodes[k] = [float(p['x']), float(p['y'])]
    touched = [(a, b) for a, b, _ in n['roads'] if a in moved or b in moved]
    kept = {(a, b): pts for a, b, pts in n['roads'] if (a, b) not in set(touched)}
    n2 = {**n, 'nodes': nodes, 'roads': [(a, b, kept.get((a, b), [])) for a, b, _ in n['roads']]}
    img = cv2.resize(cv2.imread(str(net.ROOT / 'public' / n['image'].lstrip('/'))), (W, H), interpolation=cv2.INTER_AREA)
    ps, _, _ = snap.street(snap.prob_from(n2, img))
    pos = {k: (v[0] / 100 * W, v[1] / 100 * H) for k, v in nodes.items()}
    rerouted = {(a, b): pts for a, b, pts, _ in snap.reroute({**n2, 'roads': [(a, b, []) for a, b in touched]}, pos, ps)}
    roads = [(a, b, [(float(x) / W * 100, float(y) / H * 100) for x, y in rerouted[(a, b)]] if (a, b) in rerouted else pts)
             for a, b, pts in n2['roads']]
    src = n['src']
    s0, e0 = field_span(src, 'nodes')
    entries = []
    for e in ''.join(re.findall(r"'([^']*)'", src[s0:e0])).split('|'):
        parts = e.split(',')
        parts[1], parts[2] = c(nodes[parts[0]][0]), c(nodes[parts[0]][1])
        entries.append(','.join(parts))
    src = src[:s0] + encode(entries) + src[e0:]
    s1, e1 = field_span(src, 'roads')
    src = src[:s1] + encode([','.join([a, b] + [v for pt in pts for v in (c(pt[0]), c(pt[1]))]) for a, b, pts in roads], 4) + src[e1:]
    (net.ROOT / 'src/data/localMaps' / f'{ts}.ts').write_text(src)
    snap.draw(n, {**n2, 'roads': roads}, img, f'{net.WORK}/applied_{ts}.jpg')
    print(f'{ts}: {len(moved)} pallini, {len(touched)} strade ritracciate')

if __name__ == '__main__':
    data = json.load(open(sys.argv[1]))
    if data.get('format') != 'arkamon-node-positions': raise SystemExit('Non è un file «Esporta posizioni» di Arkamon.')
    files = map_files()
    for map_id, moved in data['maps'].items():
        if map_id not in files: raise SystemExit(f'Mappa sconosciuta: {map_id}')
        apply(files[map_id], moved)
