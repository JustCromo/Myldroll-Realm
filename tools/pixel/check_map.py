"""Controlli sulla mappa generata: incroci, sovrapposizioni, collegamenti, raggiungibilita', aree."""
import json, math, sys
d = json.load(open(sys.argv[1]))
nodes = d['caselle']; P = {n['id']: (n['x'], n['y']) for n in nodes}
segs = [(n['id'], t) for n in nodes for t in n['next']]
def ccw(a, b, c): return (c[1]-a[1])*(b[0]-a[0]) > (b[1]-a[1])*(c[0]-a[0])
def inter(p1, p2, p3, p4): return ccw(p1,p3,p4) != ccw(p2,p3,p4) and ccw(p1,p2,p3) != ccw(p1,p2,p4)
cross = sum(1 for i, (a, b) in enumerate(segs) for c, e in segs[i+1:] if len({a,b,c,e}) == 4 and inter(P[a], P[b], P[c], P[e]))
close = sum(1 for i, n in enumerate(nodes) for m in nodes[i+1:] if math.dist(P[n['id']], P[m['id']]) < 14)
ids = set(P); links = all(t in ids for n in nodes for t in n['next'])
seen, st = set(), [0]
while st:
    i = st.pop()
    if i not in seen: seen.add(i); st += nodes[i]['next']
# ogni casella deve poter tornare al Via (il percorso non ha vicoli ciechi)
rev = {i: [] for i in ids}
for n in nodes:
    for t in n['next']: rev[t].append(n['id'])
back, st = set(), [0]
while st:
    i = st.pop()
    if i not in back: back.add(i); st += rev[i]
bivi = sum(1 for n in nodes if len(n['next']) > 1)
ok = cross == 0 and close == 0 and links and len(seen) == len(ids) == len(back)
print(f"{'OK' if ok else 'NO'} caselle {len(ids)} (giro {d['giro_principale']}), bivi {bivi}, incroci {cross}, sovrapposte {close}, raggiungibili {len(seen)}, tornano al Via {len(back)}")
