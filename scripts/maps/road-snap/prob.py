"""Probabilità di «strada» per pixel, appresa dalla rete stessa (supervisione debole)."""
import sys, cv2, numpy as np
from sklearn.ensemble import HistGradientBoostingClassifier
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__))); import net
W, H = 1360, 765

def load(ts):
    n = net.read(ts)
    img = cv2.imread(str(net.ROOT / 'public' / n['image'].lstrip('/')))
    return n, cv2.resize(img, (W, H), interpolation=cv2.INTER_AREA)

def features(img):
    lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB).astype(np.float32)
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV).astype(np.float32)
    feats = [lab[..., i] for i in range(3)] + [hsv[..., 1]]
    L = lab[..., 0]
    for k in (5, 11, 21):
        for i in range(3): feats.append(cv2.blur(lab[..., i], (k, k)))
        m = cv2.blur(L, (k, k)); feats.append(np.sqrt(np.maximum(cv2.blur(L * L, (k, k)) - m * m, 0)))
    gx = cv2.Sobel(L, cv2.CV_32F, 1, 0); gy = cv2.Sobel(L, cv2.CV_32F, 0, 1)
    g = np.sqrt(gx * gx + gy * gy); feats += [cv2.blur(g, (7, 7)), cv2.blur(g, (15, 15))]
    return np.stack(feats, -1).reshape(-1, len(feats))

def road_mask(n, width=3):
    m = np.zeros((H, W), np.uint8)
    P = lambda p: (int(round(p[0] / 100 * W)), int(round(p[1] / 100 * H)))
    for a, b, pts in n['roads']:
        poly = [n['nodes'][a]] + pts + [n['nodes'][b]]
        cv2.polylines(m, [np.array([P(p) for p in poly], np.int32)], False, 255, width)
    return m

SKIP_COLORED = False

def colored(img):
    """Tetti in cotto, vegetazione e acqua: mai strada (né come esempio positivo)."""
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    h, s, v = hsv[..., 0].astype(int), hsv[..., 1].astype(int), hsv[..., 2].astype(int)
    roof = ((h <= 14) | (h >= 170)) & (s >= 110) & (v >= 70)
    green = (h >= 35) & (h <= 85) & (s >= 70)
    water = ((h >= 78) & (h <= 104) & (s >= 80)) | ((h > 104) & (h <= 130) & (s >= 140))
    out = roof | green | water
    return np.zeros_like(out) if SKIP_COLORED else out

def probability(ts, seed=0):
    n, img = load(ts)
    X = features(img)
    rm = road_mask(n)
    bad = colored(img)
    rm[bad] = 0
    far = (cv2.distanceTransform(255 - road_mask(n), cv2.DIST_L2, 5) > 28) | bad
    pos = np.flatnonzero(rm.reshape(-1) > 0); neg = np.flatnonzero(far.reshape(-1))
    rng = np.random.default_rng(seed)
    pos = rng.choice(pos, min(len(pos), 20000), replace=False); neg = rng.choice(neg, min(len(neg), 40000), replace=False)
    clf = HistGradientBoostingClassifier(max_iter=120, max_leaf_nodes=31, learning_rate=0.1)
    clf.fit(np.concatenate([X[pos], X[neg]]), np.r_[np.ones(len(pos)), np.zeros(len(neg))])
    p = clf.predict_proba(X)[:, 1].reshape(H, W).astype(np.float32)
    return n, img, p

if __name__ == '__main__':
    ts = sys.argv[1]
    n, img, p = probability(ts)
    np.save(f'{net.WORK}/p_{ts}.npy', p)
    vis = img.copy(); m = p > 0.5
    vis[m] = (vis[m] * 0.35 + np.array([255, 0, 255]) * 0.65).astype(np.uint8)
    cv2.imwrite(f'{net.WORK}/prob_{ts}.jpg', vis)
