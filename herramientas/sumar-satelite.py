#!/usr/bin/env python3
"""Cruza el mapa con datos libres sacados de satélite. Deja datos/satelite.json, que después usa armar-mapa.py.

Necesita:  pip install rasterio shapely numpy
Fuentes (se guardan en datos/satelite/):
  edificios.json  contornos de Microsoft Global ML Building Footprints (ODbL), cuadrante 210312000
  alturas.npz     presencia y altura de Google Open Buildings 2.5D Temporal, 2023 (CC BY 4.0), en UTM 21 sur
  copas.npz       altura de copas de Meta / WRI High Resolution Canopy Height (CC BY 4.0), en Web Mercator
  osm-extra.json  cruces, semáforos, paradas y árboles de OpenStreetMap (ODbL)
"""
import json, math, os
import numpy as np
from affine import Affine
from rasterio.features import rasterize, shapes
from rasterio.warp import transform
from shapely.affinity import rotate
from shapely.geometry import LineString, Polygon, box, shape
from shapely.ops import unary_union
from shapely.strtree import STRtree

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(RAIZ, 'datos')
LAT0, LON0 = -27.36650, -55.89406
KX, KZ = 111320 * math.cos(math.radians(LAT0)), 110850
def m(lon, lat): return ((lon - LON0) * KX, (lat - LAT0) * KZ)
def utm(p):
    x, y = transform('EPSG:4326', 'EPSG:32721', [q[0] for q in p], [q[1] for q in p]); return list(zip(x, y))
def a_mapa(p):
    lo, la = transform('EPSG:32721', 'EPSG:4326', [q[0] for q in p], [q[1] for q in p]); return [m(a, b) for a, b in zip(lo, la)]

osm = json.load(open(f'{D}/osm-crudo.json'))['elements']
z = np.load(f'{D}/satelite/alturas.npz'); alto, hay, T = z['a'][1], z['a'][2], Affine(*z['t'])

def altura(pol):
    """La altura que midió el satélite dentro de un contorno (percentil 75: el borde siempre sale más bajo)."""
    x0, y0, x1, y1 = pol.bounds; c0, f0 = (int(v) for v in ~T * (x0, y1)); c1, f1 = (int(v) + 1 for v in ~T * (x1, y0))
    c0, f0 = max(0, c0), max(0, f0); c1, f1 = min(alto.shape[1], c1), min(alto.shape[0], f1)
    if c1 - c0 < 2 or f1 - f0 < 2: return None
    k = rasterize([pol], out_shape=(f1 - f0, c1 - c0), transform=T * Affine.translation(c0, f0)); v = alto[f0:f1, c0:c1][k > 0]
    return float(np.percentile(v, 75)) if len(v) > 12 else None
# comparado con los edificios de pisos conocidos: mide unos 4,2 m de más
def pisos(h): return max(1, round((h - 4.2) / 3)) if h else 1

ANCHO = {'primary': 11, 'secondary': 9, 'tertiary': 9, 'residential': 8, 'service': 5, 'secondary_link': 8, 'pedestrian': 7}
calles, propios, alturas_osm = [], [], {}
for e in osm:
    t = e.get('tags', {}); g = e.get('geometry')
    if e['type'] != 'way' or not g or None in g: continue
    p = utm([(q['lon'], q['lat']) for q in g])
    if t.get('highway') in ANCHO and len(p) > 1: calles.append(LineString(p).buffer(ANCHO[t['highway']] / 2 + 1.8))
    elif 'building' in t and len(p) > 3:
        q = Polygon(p).buffer(0)
        if q.is_empty: continue
        propios.append(q); h = altura(q)
        if h: alturas_osm[e['id']] = pisos(h)
# edificios con patio adentro (relaciones): se parten al medio, porque el juego usa contornos sin agujeros
extra = json.load(open(f'{D}/satelite/osm-extra.json'))['elements']; con_patio = []
for e in extra:
    if e['type'] != 'relation': continue
    anillo = lambda rol: [Polygon(utm([(q['lon'], q['lat']) for q in w['geometry']])).buffer(0) for w in e['members'] if w.get('role') == rol and len(w.get('geometry', [])) > 3]
    fuera, patios = unary_union(anillo('outer')), anillo('inner')
    if fuera.is_empty: continue
    q = fuera.difference(unary_union(patios)) if patios else fuera; propios.append(fuera)
    x0, y0, x1, y1 = fuera.bounds; cortes = sorted(p.centroid.x for p in patios)
    for a, b in zip([x0 - 1] + cortes, cortes + [x1 + 1]):
        s = q.intersection(box(a, y0 - 1, b, y1 + 1))
        con_patio += [(Polygon(g.exterior), int(e['tags'].get('building:levels', 0)) or pisos(altura(g)), 'relacion') for g in getattr(s, 'geoms', [s]) if g.geom_type == 'Polygon' and g.area > 15]
calle = unary_union(calles); arbol = STRtree(propios)

def lotes(pol, largo=10.0):
    """Los techos pegados salen como una sola mancha: se cortan en lotes de unos 10 m de frente."""
    r = pol.minimum_rotated_rectangle
    if r.geom_type != 'Polygon': return []
    c = list(r.exterior.coords); l1, l2 = math.dist(c[0], c[1]), math.dist(c[1], c[2]); a, b = (c[0], c[1]) if l1 > l2 else (c[1], c[2])
    L, W = max(l1, l2), min(l1, l2)
    if L < 16: return [pol]
    g = math.degrees(math.atan2(b[1] - a[1], b[0] - a[0])); o = pol.centroid; q = rotate(pol, -g, origin=o); x0, y0, x1, y1 = q.bounds
    n = max(1, round((x1 - x0) / largo)); k = max(1, round((y1 - y0) / 18)); s = []
    for i in range(n):
        for j in range(k):
            t = q.intersection(box(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * j / k, x0 + (x1 - x0) * (i + 1) / n, y0 + (y1 - y0) * (j + 1) / k))
            for h in getattr(t, 'geoms', [t]):
                if h.geom_type == 'Polygon' and h.area > 22: s.append(rotate(h, g, origin=o))
    return s
nuevos = []
def sumar(pol, origen):
    pol = pol.difference(calle)
    cerca = [propios[i] for i in arbol.query(pol)]
    if cerca: pol = pol.difference(unary_union(cerca).buffer(0.05))
    for q in getattr(pol, 'geoms', [pol]):
        if q.geom_type != 'Polygon' or q.area < 22 or q.buffer(-1.1).is_empty: continue
        q = Polygon(q.exterior).simplify(0.7)
        if q.geom_type == 'Polygon' and q.is_valid and q.area > 22: nuevos.append((q, pisos(altura(q)), origen))
for e in json.load(open(f'{D}/satelite/edificios.json')):
    q = Polygon(utm(e['p'])).buffer(0)
    if q.is_empty: continue
    tapado = sum(q.intersection(propios[i]).area for i in arbol.query(q)) / q.area
    if tapado > 0.6: continue
    for l in (lotes(q) if q.area > 260 and pisos(altura(q)) < 4 else [q]): sumar(l, 'ms')
# lo que el satélite ve construido y ningún mapa tiene
mascara = rasterize([q.buffer(1) for q in propios + [n[0] for n in nuevos]] + [calle], out_shape=alto.shape, transform=T)
resto = ((hay > 0.45) & (mascara == 0)).astype('uint8')
for g, v in shapes(resto, mask=resto > 0, transform=T):
    q = shape(g)
    if q.area < 30: continue
    q = q.buffer(-1.5).buffer(1.5)
    for r in getattr(q, 'geoms', [q]):
        if r.is_empty or r.area < 30: continue
        for l in lotes(r):
            f = l.minimum_rotated_rectangle      # sin bordes de escalera: un rectángulo, si se le parece
            sumar(f.buffer(-0.3) if f.geom_type == 'Polygon' and l.area / f.area > 0.62 else l.simplify(1.5), 'google')
# lo que se pisa entre sí
final = []; pos = STRtree([n[0] for n in nuevos])
for i, (q, n, o) in enumerate(nuevos):
    antes = [nuevos[j][0] for j in pos.query(q) if j < i]
    if antes: q = q.difference(unary_union(antes).buffer(0.05))
    for r in getattr(q, 'geoms', [q]):
        if r.geom_type == 'Polygon' and r.area > 22 and not r.buffer(-1.1).is_empty: final.append((Polygon(r.exterior), n, o))

final += con_patio

# árboles: el punto más alto de cada copa
k = np.load(f'{D}/satelite/copas.npz'); C, TC = k['a'].astype(float), Affine(*k['t'])
edif = STRtree(propios + [f[0] for f in final]); todos = propios + [f[0] for f in final]
f, c = np.where(C >= 3); orden = np.argsort(-C[f, c]); libre = np.ones(C.shape, bool); arboles = []
for i in orden:
    y, x = f[i], c[i]
    if not libre[y, x]: continue
    h = C[y, x]; r = max(2, min(5, h * 0.42)); R = int(r * 1.25); libre[max(0, y - R):y + R + 1, max(0, x - R):x + R + 1] = False
    X, Y = TC * (x + 0.5, y + 0.5); lo = X / 6378137 * 180 / math.pi; la = math.degrees(2 * math.atan(math.exp(Y / 6378137)) - math.pi / 2)
    arboles.append((*m(lo, la), h))
puntos = lambda f: [[round(v, 1) for v in m(e['lon'], e['lat'])] for e in extra if e['type'] == 'node' and f(e.get('tags', {}))]
json.dump({'edificios': [{'p': [[round(v, 1) for v in q] for q in a_mapa(list(p.exterior.coords)[:-1])], 'n': n, 'o': o} for p, n, o in final],
           'pisos': alturas_osm, 'arboles': [[round(x, 1), round(y, 1), int(h)] for x, y, h in arboles],
           'semaforos': puntos(lambda t: t.get('highway') == 'traffic_signals' or t.get('crossing') == 'traffic_signals'),
           'sendas': puntos(lambda t: t.get('highway') == 'crossing'), 'paradas': puntos(lambda t: t.get('highway') == 'bus_stop'),
           'plantados': puntos(lambda t: t.get('natural') == 'tree')}, open(f'{D}/satelite.json', 'w'), separators=(',', ':'))
import collections
print('edificios nuevos', len(final), collections.Counter(q[2] for q in final), '· pisos', sorted(collections.Counter(alturas_osm.values()).items()), '· árboles', len(arboles))
M = rasterize(todos, out_shape=alto.shape, transform=T); print('cubierto', ((hay > .4) & (M > 0)).sum() / (hay > .4).sum())
