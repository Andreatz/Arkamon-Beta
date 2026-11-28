"""Verifica visiva di trace-interaction-roads.py: uso check-interaction-roads.py <Mappa> specs/<Mappa>.json"""
import sys, json, numpy as np, cv2
name=sys.argv[1]; spec=json.load(open(sys.argv[2] if len(sys.argv)>2 else f'{name}.json')); o=json.load(open(f'{name}.out.json'))
im=cv2.imread(spec['image']); H,W=im.shape[:2]
b,g,r=[im[...,i].astype(int) for i in range(3)]
mask=((r>170)&(b>170)&(g<120)).astype(np.uint8)
cov=np.zeros_like(mask)
nodes={int(k):v for k,v in spec['nodes'].items()}
for a,bb,inner in o['raw']:
    pts=np.array([nodes[a]]+inner+[nodes[bb]],np.int32)
    cv2.polylines(cov,[pts],False,1,14)
    cv2.polylines(im,[pts],False,(0,255,0),3)
for k,(x,y) in nodes.items(): cv2.circle(cov,(x,y),26,1,-1); cv2.putText(im,str(k),(x+14,y-14),0,0.8,(0,255,255),2)
left=mask&(1-cov); n,lab,st,_=cv2.connectedComponentsWithStats(left)
print(name,'uncovered blobs >40px:',[tuple(s) for s in st[1:] if s[4]>40])
cv2.imwrite(f'{name}.check.png',im)
