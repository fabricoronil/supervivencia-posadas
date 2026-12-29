#!/usr/bin/env python3
"""Cuánta gente vive y cuánta pasa por cada parte del mapa. De ahí sale cuántos zombis hay (src/reglas/sistemas/poblacion.ts).

Uso:  python3 herramientas/armar-gente.py            usa datos/censo-2022.json
      python3 herramientas/armar-gente.py --bajar    vuelve a bajar el censo

VIVE es un dato: personas del Censo 2022 (INDEC) por radio censal, publicadas en el mapa de la Municipalidad de Posadas
(ide.posadas.gob.ar). Cada radio se reparte entre sus edificios de vivienda según superficie por pisos.
PASA es una ESTIMACIÓN nuestra (no hay conteos de peatones): comercios, oficinas, peatonal, plaza y paradas que figuran en
el mapa. Los pesos están abajo, en PESO.

Correrlo de nuevo si cambia public/mapa/posadas.json. Escribe src/reglas/gente.json.
"""
import json, math, os, sys, urllib.request

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CENSO = os.path.join(RAIZ, 'datos', 'censo-2022.json')
URL = ('https://www.ide.posadas.gob.ar/geoserver/ows?service=WFS&version=1.0.0&request=GetFeature'
       '&typename=geonode:radios_censales_2022_poblacion_hogares_vivien&outputFormat=json&srsName=EPSG:4326')
LAT0, LON0 = -27.36650, -55.89406          # lo mismo que armar-mapa.py
KX = 111320 * math.cos(math.radians(LAT0)); KZ = 110850
LADO = 60                                  # metros de cada zona
# personas en la calle a la hora de más movimiento, por cada cosa del mapa
PESO = {'comercio': 9, 'm2 de local': 0.012, 'm2 de oficina o público': 0.006, 'metro de peatonal': 0.55, 'm2 de plaza': 0.006, 'parada': 14}

mapa = json.load(open(os.path.join(RAIZ, 'public', 'mapa', 'posadas.json')))
X0, Z0, X1, Z1 = mapa['limites']

def area(p): return abs(sum(p[i]*p[(i+3) % len(p)] - p[(i+2) % len(p)]*p[i+1] for i in range(0, len(p), 2))) / 2
def centro(p): return sum(p[::2])/(len(p)/2), sum(p[1::2])/(len(p)/2)
def dentro(x, z, p):
    r = False
    for i in range(0, len(p), 2):
        ax, az, bx, bz = p[i], p[i+1], p[(i+2) % len(p)], p[(i+3) % len(p)]
        if (az > z) != (bz > z) and x < (bx-ax)*(z-az)/(bz-az)+ax: r = not r
    return r

if '--bajar' in sys.argv or not os.path.exists(CENSO):
    pedido = urllib.request.Request(URL, headers={'User-Agent': 'map-prototype/0.1'})
    todos = json.load(urllib.request.urlopen(pedido, timeout=90))['features']; radios = []
    for f in todos:
        q = f['properties']
        if not (q['poblacion'] or '').isdigit() or q['TIPO'] != 'U': continue
        partes = [[round(v, 1) for lon, lat, *_ in poli[0] for v in ((lon-LON0)*KX, (lat-LAT0)*KZ)] for poli in f['geometry']['coordinates']]
        xs = [v for p in partes for v in p[::2]]; zs = [v for p in partes for v in p[1::2]]
        if max(xs) > X0 and min(xs) < X1 and max(zs) > Z0 and min(zs) < Z1:
            radios.append({'radio': q['LINK'], 'personas': int(q['poblacion']), 'viviendas': int(q['viviendas']), 'p': partes})
    radios.sort(key=lambda r: r['radio'])
    json.dump({'fuente': 'INDEC, Censo Nacional de Población, Hogares y Viviendas 2022, por radio censal. Capa de la IDE de la Municipalidad de Posadas. Contornos en metros desde la Plaza 9 de Julio.', 'radios': radios}, open(CENSO, 'w'), ensure_ascii=False, separators=(',', ':'))
censo = json.load(open(CENSO))['radios']

ANCHO, ALTO = math.ceil((X1-X0)/LADO), math.ceil((Z1-Z0)/LADO)
vive, pasa = [0.0]*(ANCHO*ALTO), [0.0]*(ANCHO*ALTO)
def sumar(l, x, z, v):
    i, j = int((x-X0)//LADO), int((z-Z0)//LADO)
    if 0 <= i < ANCHO and 0 <= j < ALTO: l[j*ANCHO+i] += v
def repartir(l, x, z, v, r=25):
    """Lo que atrae un lugar se junta en la cuadra, no en un punto."""
    for dx, dz, k in ((0, 0, .4), (r, 0, .15), (-r, 0, .15), (0, r, .15), (0, -r, .15)): sumar(l, x+dx, z+dz, v*k)

# en qué se vive: casas y departamentos; de los locales, solo lo que hay arriba
def vivienda(e):
    pisos = max(1, e.get('n', 1))
    return area(e['p']) * {'casa': pisos, 'antigua': pisos, 'edificio': pisos - (1 if e.get('s') else 0), 'local': pisos - 1}.get(e['t'], 0)
casas = [(*centro(e['p']), vivienda(e)) for e in mapa['edificios']]
for r in censo:
    mias = [(x, z, v) for x, z, v in casas if v > 0 and any(dentro(x, z, p) for p in r['p'])]
    total = sum(v for _, _, v in mias)
    if not total: continue
    # del radio que cae a medias en el mapa cuenta solo la parte de adentro
    def parte(p, n=24):
        x0, x1, z0, z1 = min(p[::2]), max(p[::2]), min(p[1::2]), max(p[1::2]); a = b = 0
        for i in range(n):
            for j in range(n):
                x, z = x0+(x1-x0)*(i+.5)/n, z0+(z1-z0)*(j+.5)/n
                if dentro(x, z, p): a += 1; b += X0 < x < X1 and Z0 < z < Z1
        return b / a if a else 0
    grande = max(r['p'], key=area); personas = r['personas'] * parte(grande)
    for x, z, v in mias: sumar(vive, x, z, personas * v / total)

for e in mapa['edificios']:
    x, z = centro(e['p']); a = area(e['p'])
    if e['t'] == 'local' or e.get('s'): repartir(pasa, x, z, min(a, 1200) * PESO['m2 de local'])
    if e['t'] in ('publico', 'rosadita', 'catedral', 'edificio'): repartir(pasa, x, z, min(a * max(1, e.get('n', 1)), 4000) * PESO['m2 de oficina o público'])
for l in mapa['lugares']:
    if l['t'] != 'referencia': repartir(pasa, l['x'], l['z'], PESO['comercio'])
for x, z in mapa['paradas']: repartir(pasa, x, z, PESO['parada'])
for c in mapa['calles']:
    if c['t'] != 'pedestrian': continue
    p = c['p']
    for k in range(0, len(p)-3, 2):
        l = math.hypot(p[k+2]-p[k], p[k+3]-p[k+1]); n = max(1, int(l/5))
        for i in range(n): sumar(pasa, p[k]+(p[k+2]-p[k])*(i+.5)/n, p[k+1]+(p[k+3]-p[k+1])*(i+.5)/n, l/n*PESO['metro de peatonal'])
for v in mapa['verdes']:
    x, z = centro(v['p'])
    if math.hypot(x, z) < 70: sumar(pasa, x, z, area(v['p']) * PESO['m2 de plaza'])   # la 9 de Julio

salida = {'x0': X0, 'z0': Z0, 'lado': LADO, 'ancho': ANCHO, 'alto': ALTO, 'vive': [round(v) for v in vive], 'pasa': [round(v) for v in pasa]}
json.dump(salida, open(os.path.join(RAIZ, 'src', 'reglas', 'gente.json'), 'w'), separators=(',', ':'))
print(f'{len(censo)} radios · {sum(salida["vive"])} viven en el mapa · {sum(salida["pasa"])} pasan (estimado) · {ANCHO}×{ALTO} zonas')
if '--ver' in sys.argv:
    for n in ('vive', 'pasa'):
        print(n)
        for j in reversed(range(ALTO)): print(' '.join(f'{salida[n][j*ANCHO+i]:3d}' if salida[n][j*ANCHO+i] else '  .' for i in range(ANCHO)))
