#!/usr/bin/env python3
"""Arma public/mapa/posadas.json con datos reales de OpenStreetMap (© colaboradores de OpenStreetMap, ODbL).

Uso:  npm run mapa            usa la copia guardada en datos/osm-crudo.json (si no está, la baja)
      npm run mapa -- --bajar vuelve a bajarla

Todo queda en metros: x crece al este, z crece al norte, y (0,0) es la Plaza 9 de Julio.
"""
import json, math, os, random, sys, urllib.parse, urllib.request

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CRUDO = os.path.join(RAIZ, 'datos', 'osm-crudo.json')
SALIDA = os.path.join(RAIZ, 'public', 'mapa', 'posadas.json')
LAT0, LON0 = -27.36650, -55.89406          # Plaza 9 de Julio
SUR, OESTE, NORTE, ESTE = -27.3695, -55.8985, -27.3575, -55.8845
CAJA = '-27.3730,-55.9060,-27.3530,-55.8820'

def bajar():
    partes = ''.join(f'way["{k}"]({CAJA});' for k in ('highway', 'building', 'leisure', 'natural', 'landuse', 'amenity'))
    partes += f'relation["natural"="water"]({CAJA});'
    partes += ''.join(f'node["{k}"]({CAJA});' for k in ('amenity', 'shop', 'tourism'))
    q = f'[out:json][timeout:60];({partes});out geom(-27.3750,-55.9080,-27.3510,-55.8800);'
    r = urllib.request.Request('https://overpass-api.de/api/interpreter', urllib.parse.urlencode({'data': q}).encode(),
                               {'User-Agent': 'map-prototype/0.1'})
    os.makedirs(os.path.dirname(CRUDO), exist_ok=True)
    with urllib.request.urlopen(r, timeout=90) as f, open(CRUDO, 'wb') as s:
        s.write(f.read())

if '--bajar' in sys.argv or not os.path.exists(CRUDO):
    bajar()
elementos = json.load(open(CRUDO))['elements']

KX = 111320 * math.cos(math.radians(LAT0)); KZ = 110850
def m(lat, lon): return ((lon - LON0) * KX, (lat - LAT0) * KZ)
X0, Z0 = m(SUR, OESTE); X1, Z1 = m(NORTE, ESTE)
def red(p): return [round(v, 1) for q in p for v in q]
def geo(e): return [m(g['lat'], g['lon']) for g in e.get('geometry', []) if g]
def area(p): return sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(p, p[1:]+p[:1])) / 2
def centro(p): return (sum(q[0] for q in p)/len(p), sum(q[1] for q in p)/len(p))
def dentro(x, z, p):
    r = False
    for (ax, az), (bx, bz) in zip(p, p[1:]+p[:1]):
        if (az > z) != (bz > z) and x < (bx-ax)*(z-az)/(bz-az)+ax: r = not r
    return r
def en_mapa(x, z, b=0): return X0+b < x < X1-b and Z0+b < z < Z1-b
def recortar(p, borde=0):
    """Recorta un polígono al rectángulo del mapa (Sutherland-Hodgman)."""
    for eje, lim, signo in ((0, X0-borde, 1), (0, X1+borde, -1), (1, Z0-borde, 1), (1, Z1+borde, -1)):
        r = []
        for a, b in zip(p, p[1:]+p[:1]):
            da, db = (a[eje]-lim)*signo, (b[eje]-lim)*signo
            if da >= 0: r.append(a)
            if (da >= 0) != (db >= 0):
                t = da/(da-db); r.append((a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t))
        p = r
        if not p: break
    return p

ANCHO = {'primary': 12, 'secondary': 10, 'tertiary': 9, 'residential': 8, 'service': 5, 'pedestrian': 7,
         'footway': 2.5, 'cycleway': 3, 'path': 2, 'steps': 3, 'secondary_link': 8}
calles, edificios, verdes, lugares, agua = [], [], [], [], []
for e in elementos:
    t = e.get('tags', {})
    if e['type'] == 'way' and t.get('highway') in ANCHO and t.get('area') != 'yes':
        # "out geom" con recorte deja huecos: se corta la calle en cada hueco
        tramo = []
        for g in e.get('geometry', []) + [None]:
            if g: tramo.append(m(g['lat'], g['lon']))
            else:
                if len(tramo) > 1 and any(en_mapa(*q, -60) for q in tramo):
                    calles.append({'n': t.get('name', ''), 't': t['highway'], 'a': ANCHO[t['highway']], 'p': red(tramo)})
                tramo = []
    elif e['type'] == 'way' and 'building' in t and t['building'] not in ('roof', 'construction'):
        p = geo(e)
        if len(p) > 3 and p[0] == p[-1]: p.pop()
        if len(p) < 3 or not all(en_mapa(*q, 2) for q in p) or abs(area(p)) < 14: continue
        if area(p) < 0: p.reverse()
        azar = random.Random(e['id'])
        try: pisos = int(float(t.get('building:levels', '')))
        except ValueError:
            s = abs(area(p))
            pisos = {'apartments': azar.randint(4, 6), 'house': 1, 'church': 4}.get(t['building'], 1 if s < 90 else azar.choice([1, 1, 1, 2, 2, 3]))
        # Se achican las torres: con la cámara en diagonal una torre real taparía media pantalla.
        alto = 3.2*pisos if pisos <= 4 else min(12.8 + (pisos-4)*0.7, 18)
        edificios.append({'p': red(p), 'h': round(alto, 1), 'e': azar.randint(0, 5)})
    elif e['type'] == 'way' and (t.get('leisure') in ('park', 'garden', 'pitch', 'playground') or t.get('landuse') in ('grass', 'recreation_ground', 'meadow') or t.get('natural') in ('beach', 'scrub', 'grassland')):
        p = geo(e)
        if len(p) > 3 and p[0] == p[-1]: p.pop()
        p = recortar(p) if len(p) > 2 else []
        if len(p) > 2 and abs(area(p)) > 30:
            if area(p) < 0: p.reverse()
            verdes.append({'t': 'arena' if t.get('natural') == 'beach' else 'pasto', 'p': red(p), **({'n': t['name']} if 'name' in t else {})})
    if 'name' in t:
        if e['type'] == 'node': x, z = m(e['lat'], e['lon'])
        elif 'bounds' in e: b = e['bounds']; x, z = m((b['minlat']+b['maxlat'])/2, (b['minlon']+b['maxlon'])/2)
        else: continue
        tipo = None
        am, sh = t.get('amenity'), t.get('shop')
        if am == 'pharmacy': tipo = 'farmacia'
        elif am in ('clinic', 'hospital', 'doctors'): tipo = 'clinica'
        elif am == 'police': tipo = 'policia'
        elif am == 'fuel': tipo = 'nafta'
        elif sh in ('supermarket', 'convenience', 'kiosk', 'greengrocer', 'butcher', 'bakery', 'beverages', 'mall'): tipo = 'almacen'
        elif am in ('restaurant', 'fast_food', 'cafe', 'bar', 'ice_cream'): tipo = 'comida'
        elif sh in ('hardware', 'doityourself'): tipo = 'ferreteria'
        elif sh in ('clothes', 'shoes', 'sports'): tipo = 'ropa'
        elif t.get('tourism') in ('museum', 'artwork', 'attraction', 'viewpoint') or am in ('townhall', 'place_of_worship', 'theatre') or t.get('leisure') == 'park': tipo = 'referencia'
        # los comercios van sin su nombre real: en el juego son "Farmacia", "Almacén", etc.
        if tipo and en_mapa(x, z, 5): lugares.append({'n': t['name'] if tipo == 'referencia' else '', 't': tipo, 'x': round(x, 1), 'z': round(z, 1)})

# El río: OSM trae la costa en tramos sueltos (y recortados). Se unen y se cierran hacia el este/norte.
for e in elementos:
    if e['type'] != 'relation' or 'Paraná' not in e.get('tags', {}).get('name', ''): continue
    for mi in e['members']:
        linea = []
        for g in mi.get('geometry', []) + [None]:
            if g: linea.append(m(g['lat'], g['lon']))
            else:
                if len(linea) > 1: agua.append({'rol': mi['role'], 'p': linea})
                linea = []

costa = []
sueltos = [a['p'] for a in agua if a['rol'] == 'outer']
while sueltos:   # une los tramos por la punta que coincide
    for i, p in enumerate(sueltos):
        if not costa: costa = list(p)
        elif math.dist(costa[-1], p[0]) < 1: costa += p[1:]
        elif math.dist(costa[-1], p[-1]) < 1: costa += p[::-1][1:]
        elif math.dist(costa[0], p[-1]) < 1: costa = p[:-1] + costa
        elif math.dist(costa[0], p[0]) < 1: costa = p[::-1][:-1] + costa
        else: continue
        sueltos.pop(i); break
    else: break
if costa[0][1] < costa[-1][1]: costa.reverse()          # de norte a sur
rio = recortar(costa + [(4000, costa[-1][1]), (4000, 4000), (costa[0][0], 4000)], 150)
if area(rio) < 0: rio.reverse()

json.dump({'limites': [round(v, 1) for v in (X0, Z0, X1, Z1)], 'rio': red(rio),
           'calles': calles, 'edificios': edificios, 'verdes': verdes, 'lugares': lugares}, open(SALIDA, 'w'), ensure_ascii=False, separators=(',', ':'))
print('calles', len(calles), '· edificios', len(edificios), '· verdes', len(verdes), '· lugares', len(lugares), '· río', len(rio), 'puntos', round(area(rio)), 'm2')
