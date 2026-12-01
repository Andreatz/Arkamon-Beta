"""Legge le reti dei pallini dalle mappe locali (formato compatto di codec.ts)."""
import re, pathlib
ROOT = pathlib.Path(__file__).resolve().parents[3] / 'src/data/localMaps'
def load(fname):
    t = (ROOT / fname).read_text()
    mid = re.search(r"id: '([^']+)'", t).group(1)
    start = re.search(r"startNode: '([^']+)'", t).group(1)
    nodes_src = re.search(r"nodes:\s*((?:'[^']*'\s*\+?\s*)+)", t).group(1)
    nodes = ''.join(re.findall(r"'([^']*)'", nodes_src))
    labels = {}
    for e in nodes.split('|'):
        p = e.split(',')
        nid = 'n' + p[0]
        num = int(p[3]) if len(p) > 3 and p[3] else int(p[0])
        labels[num] = nid
    return mid, start, labels

def all_maps():
    """Identificatore della mappa → numeri delle foto («Punto N») → identificatore del pallino."""
    out = {}
    for f in sorted(ROOT.glob('*.ts')):
        if f.name in ('codec.ts', 'types.ts', 'artworkInventory.ts'):
            continue
        mid, start, labels = load(f.name)
        out[mid] = {'start': start, 'labels': labels}
    return out
