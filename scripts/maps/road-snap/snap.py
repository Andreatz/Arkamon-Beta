"""Riposiziona i pallini sulle strade dipinte e ritraccia le strade (11 dicembre 2026)."""
import sys, json, cv2, numpy as np
from skimage.graph import route_through_array
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__))); import net, prob
W, H = prob.W, prob.H
R = 48          # raggio massimo di spostamento (px a 1360)
SEP = 15        # distanza minima fra due pallini

def street(p, ground=None):
    if ground is not None: p = p * (0.25 + 0.75 * ground)
    ps = cv2.GaussianBlur(p, (0, 0), 3)
    mask = (ps > 0.55).astype(np.uint8)
    mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
    count, labels, stats, _ = cv2.connectedComponentsWithStats(mask, 8)
    keep = np.zeros(count, bool); keep[1:] = stats[1:, cv2.CC_STAT_AREA] >= 400
    mask = keep[labels].astype(np.uint8)
    dt = cv2.distanceTransform(mask, cv2.DIST_L2, 5)
    return ps, mask, dt

def snap(n, ps, mask, dt):
    pix = {k: (v[0] / 100 * W, v[1] / 100 * H) for k, v in n['nodes'].items()}
    yy, xx = np.mgrid[0:H, 0:W]
    placed, out, report = [], {}, {}
    order = sorted(pix, key=lambda k: -dt[min(H-1, int(pix[k][1])), min(W-1, int(pix[k][0]))])
    for k in order:
        x0, y0 = pix[k]
        x1, x2 = int(max(0, x0 - R)), int(min(W, x0 + R + 1)); y1, y2 = int(max(0, y0 - R)), int(min(H, y0 + R + 1))
        d = np.hypot(xx[y1:y2, x1:x2] - x0, yy[y1:y2, x1:x2] - y0)
        win = dt[y1:y2, x1:x2]
        free = np.ones_like(d, bool)
        for (px, py) in placed:
            free &= np.hypot(xx[y1:y2, x1:x2] - px, yy[y1:y2, x1:x2] - py) >= SEP
        ok = (d <= R) & (win >= 3.5) & free
        if not ok.any(): ok = (d <= R) & (win >= 2) & free
        if not ok.any():
            out[k] = (x0, y0); report[k] = 'nessuna strada'
        else:
            score = np.where(ok, d - 4 * np.minimum(win, 8), np.inf)
            iy, ix = np.unravel_index(np.argmin(score), score.shape)
            out[k] = (x1 + ix, y1 + iy); report[k] = round(float(d[iy, ix]), 1)
        placed.append(out[k])
    return out, report

def reroute(n, pos, ps):
    cost = 1 + 40 * (1 - np.clip(ps, 0, 1)) ** 2
    roads = []
    for a, b, old in n['roads']:
        pa, pb = pos[a], pos[b]
        s = (int(round(pa[1])), int(round(pa[0]))); e = (int(round(pb[1])), int(round(pb[0])))
        straight = np.hypot(pa[0] - pb[0], pa[1] - pb[1])
        x1 = max(0, min(s[1], e[1]) - 80); x2 = min(W, max(s[1], e[1]) + 81)
        y1 = max(0, min(s[0], e[0]) - 80); y2 = min(H, max(s[0], e[0]) + 81)
        local = cost[y1:y2, x1:x2].copy()
        yy, xx = np.mgrid[y1:y2, x1:x2]
        for k, (px, py) in pos.items():
            if k in (a, b) or not (x1 - 15 <= px < x2 + 15 and y1 - 15 <= py < y2 + 15): continue
            d = np.hypot(xx - px, yy - py)
            local[d < 11] += 400
            local[(d >= 11) & (d < 15)] += 40
        path, total = route_through_array(local, (s[0] - y1, s[1] - x1), (e[0] - y1, e[1] - x1), fully_connected=True, geometric=True)
        path = np.array([(c + x1, r + y1) for r, c in path], np.float32)
        length = np.sum(np.hypot(*np.diff(path, axis=0).T)) if len(path) > 1 else 0
        if length > 2.6 * straight + 20:
            roads.append((a, b, [], 'deviazione'))
            continue
        simple = cv2.approxPolyDP(path.reshape(-1, 1, 2), 1.5, False).reshape(-1, 2)
        roads.append((a, b, [tuple(p) for p in simple[1:-1]], 'ok'))
    return roads

WATER_PATHS = {'Percorso_8'}  # correnti marine: la strada è acqua

def run(ts, passes=2):
    prob.SKIP_COLORED = ts in WATER_PATHS
    n = net.read(ts)
    ground = None
    for i in range(passes):
        _, img, p = prob.probability(ts) if i == 0 else (None, img, prob_from(n2, img))
        ps, mask, dt = street(p, ground)
        pos, report = snap(n if i == 0 else n2, ps, mask, dt)
        base = n if i == 0 else n2
        n2 = {**base, 'nodes': {k: [float(pos[k][0]) / W * 100, float(pos[k][1]) / H * 100] for k in pos}}
        roads = reroute(n2, pos, ps)
        n2['roads'] = [(a, b, [(float(x) / W * 100, float(y) / H * 100) for x, y in pts]) for a, b, pts, _ in roads]
    return n, n2, img, report, roads

def prob_from(n2, img):
    X = prob.features(img); rm = prob.road_mask(n2); bad = prob.colored(img); rm[bad] = 0
    from sklearn.ensemble import HistGradientBoostingClassifier
    far = (cv2.distanceTransform(255 - prob.road_mask(n2), cv2.DIST_L2, 5) > 28) | bad
    rng = np.random.default_rng(1)
    pos = rng.choice(np.flatnonzero(rm.reshape(-1) > 0), min(int((rm > 0).sum()), 20000), replace=False)
    neg = np.flatnonzero(far.reshape(-1)); neg = rng.choice(neg, min(len(neg), 40000), replace=False)
    clf = HistGradientBoostingClassifier(max_iter=120, max_leaf_nodes=31).fit(np.concatenate([X[pos], X[neg]]), np.r_[np.ones(len(pos)), np.zeros(len(neg))])
    return clf.predict_proba(X)[:, 1].reshape(H, W).astype(np.float32)

def draw(n_old, n_new, img, out):
    vis = img.copy()
    P = lambda p: (int(p[0] / 100 * W), int(p[1] / 100 * H))
    for a, b, pts in n_new['roads']:
        poly = [n_new['nodes'][a]] + pts + [n_new['nodes'][b]]
        cv2.polylines(vis, [np.array([P(p) for p in poly], np.int32)], False, (0, 255, 255), 1, cv2.LINE_AA)
    for k in n_new['nodes']:
        cv2.line(vis, P(n_old['nodes'][k]), P(n_new['nodes'][k]), (255, 255, 255), 1, cv2.LINE_AA)
        cv2.circle(vis, P(n_new['nodes'][k]), 5, (0, 0, 255), -1, cv2.LINE_AA)
        cv2.putText(vis, k, (P(n_new['nodes'][k])[0] + 5, P(n_new['nodes'][k])[1] - 5), cv2.FONT_HERSHEY_SIMPLEX, 0.33, (255, 255, 255), 1, cv2.LINE_AA)
    cv2.imwrite(out, vis, [cv2.IMWRITE_JPEG_QUALITY, 88])

if __name__ == '__main__':
    ts = sys.argv[1]
    n, n2, img, report, roads = run(ts)
    draw(n, n2, img, f'{net.WORK}/snap_{ts}.jpg')
    json.dump({'nodes': n2['nodes'], 'roads': n2['roads'], 'report': report, 'roadStatus': [r[3] for r in roads]}, open(f'{net.WORK}/snap_{ts}.json', 'w'))
    print(ts, 'senza strada:', [k for k, v in report.items() if v == 'nessuna strada'], 'deviazioni:', sum(r[3] != 'ok' for r in roads))
