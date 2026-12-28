#!/usr/bin/env python3
"""Arma public/mapa/posadas.json con datos reales de OpenStreetMap (© colaboradores de OpenStreetMap, ODbL).

Uso:  npm run mapa            usa la copia guardada en datos/osm-crudo.json (si no está, la baja)
      npm run mapa -- --bajar vuelve a bajarla

Si está datos/satelite.json (lo arma sumar-satelite.py), suma los edificios, alturas, árboles y semáforos que faltan.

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
SAT = os.path.join(RAIZ, 'datos', 'satelite.json')
sat = json.load(open(SAT)) if os.path.exists(SAT) else {'edificios': [], 'pisos': {}, 'arboles': [], 'semaforos': [], 'sendas': [], 'paradas': [], 'plantados': []}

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

ANCHO = {'primary': 11, 'secondary': 9, 'tertiary': 9, 'residential': 8, 'service': 5, 'pedestrian': 7,
         'footway': 2.5, 'cycleway': 3, 'path': 2, 'steps': 3, 'secondary_link': 8}
calles, edificios, verdes, lugares, agua = [], [], [], [], []
PISO = {'sett': 'adoquin', 'paving_stones': 'adoquin', 'cobblestone': 'adoquin', 'cobblestone:flattened': 'adoquin', 'concrete': 'hormigon', 'ground': 'tierra', 'compacted': 'tierra', 'fine_gravel': 'tierra'}
def ancho_de(t):
    k = t.get('lanes', '')
    if k.isdigit() and t['highway'] in ('primary', 'secondary', 'residential', 'tertiary'): return {1: 7, 2: 8, 3: 10}.get(int(k), 12.5)
    return ANCHO[t['highway']]
def piso_de(t, x, z):
    if t.get('name') == 'Bolívar' and math.hypot(x, z) < 420: return 'adoquin'   # así está en las fotos del centro
    return PISO.get(t.get('surface'), 'asfalto')
nudos = {}   # esquinas: qué calles salen de cada punto compartido
def anotar(t, g):
    if t['highway'] not in ('primary', 'secondary', 'tertiary', 'residential', 'secondary_link'): return
    for i, q in enumerate(g):
        if not q: continue
        for v in (g[i-1] if i else None, g[i+1] if i+1 < len(g) else None):
            if not v: continue
            a, b = m(q['lat'], q['lon']), m(v['lat'], v['lon']); d = math.dist(a, b)
            if d > 0.3: nudos.setdefault((q['lat'], q['lon']), []).append(((b[0]-a[0])/d, (b[1]-a[1])/d, ancho_de(t), t.get('name', ''), t['highway']))
def sumar_edificio(p, n, tipo, azar, color):
    s = abs(area([(p[i], p[i+1]) for i in range(0, len(p), 2)])); xs, zs = p[::2], p[1::2]; x, z = sum(xs)/len(xs), sum(zs)/len(zs); d = math.hypot(x, z)
    if not tipo:
        if n >= 4: tipo = 'edificio'
        elif s > 650 and n < 3: tipo = 'galpon'
        else: tipo = azar.choices(['antigua', 'local', 'casa'], [4, 5, 2] if d < 380 else [2, 2, 5] if d < 700 else [1, 1, 8])[0]
    e = {'p': p, 'h': round(3.4*n + (0.4 if n > 1 else 0) if n < 4 else 3.0*n + 1, 1), 'n': n, 't': tipo, 'e': azar.randint(0, 9999), '_': (min(xs), min(zs), max(xs), max(zs))}
    if color and color.startswith('#') and len(color) == 7: e['c'] = color
    edificios.append(e)

for e in elementos:
    t = e.get('tags', {})
    if e['type'] == 'way' and t.get('highway') in ANCHO and t.get('area') != 'yes':
        # "out geom" con recorte deja huecos: se corta la calle en cada hueco
        tramo = []; anotar(t, e['geometry'])
        for g in e.get('geometry', []) + [None]:
            if g: tramo.append(m(g['lat'], g['lon']))
            else:
                if len(tramo) > 1 and any(en_mapa(*q, -60) for q in tramo):
                    calles.append({'n': t.get('name', ''), 't': t['highway'], 'a': ancho_de(t), 'p': red(tramo), 's': piso_de(t, *centro(tramo)), 'm': int(t.get('oneway') == 'yes'), 'k': int(t.get('lanes', '0')) if t.get('lanes', '0').isdigit() else 0})
                tramo = []
    elif e['type'] == 'way' and 'building' in t and t['building'] not in ('roof', 'construction'):
        p = geo(e)
        if len(p) > 3 and p[0] == p[-1]: p.pop()
        if len(p) < 3 or not all(en_mapa(*q, 2) for q in p) or abs(area(p)) < 14: continue
        if area(p) < 0: p.reverse()
        azar = random.Random(e['id'])
        # los pisos que dice OpenStreetMap; si no los dice, los que midió el satélite
        try: pisos = max(1, int(float(t.get('building:levels', ''))))
        except ValueError: pisos = sat['pisos'].get(str(e['id']), 1)
        k = t['building']
        tipo = 'publico' if k in ('school', 'university', 'government', 'public', 'church', 'cathedral', 'chapel', 'hospital', 'civic') else 'casa' if k in ('house', 'detached') else 'local' if k in ('commercial', 'retail') else None
        sumar_edificio(red(p), pisos, tipo, azar, t.get('building:colour'))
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

for i, e in enumerate(sat['edificios']):
    p = e['p']
    if area(p) < 0: p = p[::-1]
    if all(en_mapa(*q, 2) for q in p): sumar_edificio(red(p), e['n'], None, random.Random(i + 7), None)

# Correcciones a mano: valen siempre, aunque se rearme el mapa
for c in json.load(open(os.path.join(RAIZ, 'herramientas', 'correcciones.json')))['edificios']:
    for i, e in enumerate(edificios):
        if dentro(c['x'], c['z'], [(e['p'][i], e['p'][i+1]) for i in range(0, len(e['p']), 2)]):
            if c.get('borrar'): edificios[i] = edificios[-1]; edificios.pop(); break   # el último ocupa su lugar: así los demás se siguen viendo igual
            if 'pisos' in c: e['n'] = c['pisos']; e['h'] = round(3.4*c['pisos'] if c['pisos'] < 4 else 3.0*c['pisos'] + 1, 1)
            if 'alto' in c: e['h'] = c['alto']
            if 'tipo' in c: e['t'] = c['tipo']; e['fijo'] = 1
            if 'color' in c: e['c'] = c['color']
            break
    else: print('sin edificio para la corrección', c)

# Un edificio dibujado adentro de otro: si es más alto es una torre sobre su base y queda; si no, está repetido
def adentro(a, b):
    A, B = ([(e['p'][i], e['p'][i+1]) for i in range(0, len(e['p']), 2)] for e in (a, b)); cx, cz = sum(q[0] for q in A)/len(A), sum(q[1] for q in A)/len(A)
    return all(dentro(cx + (x-cx)*.9, cz + (z-cz)*.9, B) for x, z in A)
def toca(a, b): return a['_'][0] < b['_'][2] and b['_'][0] < a['_'][2] and a['_'][1] < b['_'][3] and b['_'][1] < a['_'][3]
antes = len(edificios)
edificios = [a for a in edificios if not any(a is not b and toca(a, b) and (b.get('t') == 'catedral' or a['h'] <= b['h'] + 1) and adentro(a, b) for b in edificios)]
print('repetidos', antes - len(edificios))

# Los comercios reales van en el edificio donde están (sin su nombre)
for l in lugares:
    if l['t'] == 'referencia': continue
    mejor, d0 = None, 9
    for e in edificios:
        if 'fijo' in e: continue
        x0, z0, x1, z1 = e['_']
        if not (x0-9 < l['x'] < x1+9 and z0-9 < l['z'] < z1+9): continue
        p = [(e['p'][i], e['p'][i+1]) for i in range(0, len(e['p']), 2)]
        d = 0 if dentro(l['x'], l['z'], p) else min(math.dist((l['x'], l['z']), q) for q in p)
        if d < d0: mejor, d0 = e, d
    if mejor: mejor['s'] = l['t']; mejor['t'] = 'local' if mejor['n'] < 4 else mejor['t']
for e in edificios: del e['_']; e.pop('fijo', None)

# Esquinas: para las sendas, los carteles y los semáforos
esquinas = []
for (lat, lon), b in nudos.items():
    x, z = m(lat, lon); nombres = {q[3] for q in b if q[3]}
    if len(b) < 3 or not en_mapa(x, z, 8): continue
    cerca = lambda l, d: any(math.dist((x, z), q) < d for q in l)
    sem = cerca(sat['semaforos'], 16)
    avenida = any(q[4] in ('primary', 'secondary') for q in b)
    esquinas.append({'x': round(x, 1), 'z': round(z, 1), 's': int(sem), 'c': int(sem or avenida or cerca(sat['sendas'], 18) or math.hypot(x, z) < 480),
                     'b': [[round(q[0], 3), round(q[1], 3), q[2], q[3]] for q in b], 'n': len(nombres)})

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
# El satélite confunde muelles, barcos y plataformas con casas: en el agua no va ninguna
antes = len(edificios); edificios = [e for e in edificios if not dentro(*centro([(e['p'][i], e['p'][i+1]) for i in range(0, len(e['p']), 2)]), rio)]; print('en el agua', antes - len(edificios))

json.dump({'limites': [round(v, 1) for v in (X0, Z0, X1, Z1)], 'rio': red(rio),
           'calles': calles, 'edificios': edificios, 'verdes': verdes, 'lugares': lugares, 'esquinas': esquinas,
           'arboles': [q for q in sat['arboles'] if en_mapa(q[0], q[1], 3) and not dentro(q[0], q[1], rio)] + [q + [6] for q in sat['plantados'] if en_mapa(*q, 3)], 'paradas': [q for q in sat['paradas'] if en_mapa(*q, 5)]}, open(SALIDA, 'w'), ensure_ascii=False, separators=(',', ':'))
print('calles', len(calles), '· edificios', len(edificios), '· verdes', len(verdes), '· lugares', len(lugares), '· esquinas', len(esquinas), 'con semáforo', sum(q['s'] for q in esquinas), '· río', len(rio), 'puntos', round(area(rio)), 'm2')
