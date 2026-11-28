"""Strade delle foto «Interazioni»: dai pallini numerati (posizioni in pixel, lette a mano o con
il rilevatore dei pallini) e dalle coppie collegate, segue le linee fucsia e scrive la rete nel
formato compatto di src/data/localMaps/codec.ts (millesimi di punto percentuale).

Uso: python3 trace-interaction-roads.py specs/<Mappa>.json  (dalla cartella con la foto)
Il percorso passa per il centro della linea (costo inverso alla distanza dal bordo) e viene
semplificato con Douglas-Peucker; i vertici dentro i pallini di partenza e arrivo sono scartati.
Verifica: check-interaction-roads.py <Mappa> sovrappone la rete alla foto e conta il fucsia scoperto.
"""
import sys, json, numpy as np, cv2
from skimage.graph import route_through_array
from skimage.measure import approximate_polygon
spec=json.load(open(sys.argv[1]))
im=cv2.imread(spec['image']); H,W=im.shape[:2]
b,g,r=[im[...,i].astype(int) for i in range(3)]
mask=(r>170)&(b>170)&(g<120)
mask=cv2.morphologyEx(mask.astype(np.uint8),cv2.MORPH_CLOSE,np.ones((5,5),np.uint8))
dt=cv2.distanceTransform(mask,cv2.DIST_L2,5)
mask=mask>0
nodes={int(k):v for k,v in spec['nodes'].items()}
R=spec.get('radius',22)
yy,xx=np.mgrid[0:H,0:W]
out=[]
for a,bb in spec['edges']:
    cost=np.where(mask,1.0+60.0/(dt+0.5)**2,1e6)
    for k,(x,y) in nodes.items():
        d=(xx-x)**2+(yy-y)**2<R*R
        cost[d]= np.minimum(cost[d],1.0) if k in (a,bb) else 1e9
    path,c=route_through_array(cost,(nodes[a][1],nodes[a][0]),(nodes[bb][1],nodes[bb][0]),fully_connected=True,geometric=True)
    path=np.array(path)
    off=(~mask[path[:,0],path[:,1]]).sum()
    poly=approximate_polygon(path.astype(float),tolerance=spec.get('tol',4))
    inner=[(p[1],p[0]) for p in poly[1:-1] if all((p[1]-x)**2+(p[0]-y)**2>(R+4)**2 for x,y in (nodes[a],nodes[bb]))]
    out.append((a,bb,inner,off))
    print(a,bb,'off-mask px',off,'pts',len(inner),file=sys.stderr)
fmt=lambda v,s:str(round(v/s*100000))
nodes_s='|'.join(f"{k},{fmt(x,W)},{fmt(y,H)}" for k,(x,y) in sorted(nodes.items()))
roads_s='|'.join(','.join([str(a),str(bb)]+[c for x,y in inner for c in (fmt(x,W),fmt(y,H))]) for a,bb,inner,_ in out)
json.dump({'W':W,'H':H,'nodes':nodes_s,'roads':roads_s,'raw':[(a,bb,inner) for a,bb,inner,_ in out]},open(spec['out'],'w'))
