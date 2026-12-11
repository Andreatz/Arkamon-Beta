"""Applica correzioni manuali, ritraccia le strade e scrive le reti nei file .ts (11 dicembre 2026)."""
import sys, json, re, cv2, numpy as np
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__))); import net, prob, snap
W, H = prob.W, prob.H

def field_span(src, name):
    m = re.search(name + r":\s*((?:'[^']*'\s*(?:\+\s*)?)+)", src)
    return m.start(1), m.end(1)

def encode(entries, per_line=6):
    chunks = ['|'.join(entries[i:i + per_line]) for i in range(0, len(entries), per_line)]
    lines = [f"'{c}{'|' if i < len(chunks) - 1 else ''}'" for i, c in enumerate(chunks)]
    return '\n    + '.join(lines)

def c(v): return str(int(round(v * 1000)))

def run(ts, overrides):
    prob.SKIP_COLORED = ts in snap.WATER_PATHS
    n = net.read(ts)
    data = json.load(open(f'{net.WORK}/snap_{ts}.json'))
    nodes = {k: list(v) for k, v in data['nodes'].items()}
    for k, (x, y) in overrides.get(ts, {}).items():
        nodes[k] = [x / W * 100, y / H * 100]
    n2 = {**n, 'nodes': nodes, 'roads': [(a, b, []) for a, b, _ in n['roads']]}
    img = cv2.resize(cv2.imread(str(net.ROOT / 'public' / n['image'].lstrip('/'))), (W, H), interpolation=cv2.INTER_AREA)
    # la strada si riapprende dalla rete agganciata (strade dritte fra i pallini nuovi)
    p = snap.prob_from({**n2, 'roads': [(a, b, pts) for a, b, pts in data['roads']]}, img)
    ps, _, _ = snap.street(p)
    pos = {k: (v[0] / 100 * W, v[1] / 100 * H) for k, v in nodes.items()}
    roads = snap.reroute(n2, pos, ps)
    n2['roads'] = [(a, b, [(float(x) / W * 100, float(y) / H * 100) for x, y in pts]) for a, b, pts, _ in roads]
    # scrittura del .ts: stesse voci, coordinate nuove
    src = n['src']
    s0, e0 = field_span(src, 'nodes')
    old = ''.join(re.findall(r"'([^']*)'", src[s0:e0])).split('|')
    entries = []
    for e in old:
        parts = e.split(',')
        parts[1], parts[2] = c(nodes[parts[0]][0]), c(nodes[parts[0]][1])
        entries.append(','.join(parts))
    road_entries = [','.join([a, b] + [v for pt in pts for v in (c(pt[0]), c(pt[1]))]) for a, b, pts in n2['roads']]
    src = src[:s0] + encode(entries) + src[e0:]
    s1, e1 = field_span(src, 'roads')
    src = src[:s1] + encode(road_entries, 4) + src[e1:]
    (net.ROOT / 'src/data/localMaps' / f'{ts}.ts').write_text(src)
    snap.draw(n, n2, img, f'{net.WORK}/final_{ts}.jpg')
    print(ts, 'scritto', 'deviazioni:', sum(r[3] != 'ok' for r in roads))

if __name__ == '__main__':
    overrides = json.load(open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)), 'overrides.json')))
    for ts in sys.argv[1:]: run(ts, overrides)
