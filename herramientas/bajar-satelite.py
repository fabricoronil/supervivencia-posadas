#!/usr/bin/env python3
"""Baja a datos/satelite/ los datos libres que usa sumar-satelite.py. Solo hace falta si se quiere rehacer datos/satelite.json.

Necesita:  pip install rasterio numpy
Las fuentes y sus licencias están en sumar-satelite.py y en LICENCIAS.md.
"""
import csv, gzip, io, json, os, sys, urllib.parse, urllib.request
import numpy as np
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', AWS_NO_SIGN_REQUEST='YES')
import rasterio
from rasterio.warp import transform_bounds

SUR, OESTE, NORTE, ESTE = -27.3695, -55.8985, -27.3575, -55.8845   # la zona del juego
CUADRANTE = '210312000'
D = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'datos', 'satelite'); os.makedirs(D, exist_ok=True)
def traer(url, datos=None): return urllib.request.urlopen(urllib.request.Request(url, datos, {'User-Agent': 'map-prototype/0.1'}), timeout=120).read()

def edificios():
    indice = traer('https://minedbuildings.z5.web.core.windows.net/global-buildings/dataset-links.csv').decode()
    url = [f['Url'] for f in csv.DictReader(io.StringIO(indice)) if f['QuadKey'] == CUADRANTE and f['Location'] == 'Argentina'][-1]; r = []
    for linea in gzip.decompress(traer(url)).decode().splitlines():
        f = json.loads(linea); p = f['geometry']['coordinates'][0]
        if OESTE < p[0][0] < ESTE and SUR < p[0][1] < NORTE: r.append({'p': p, 'h': f['properties']['height'], 'c': f['properties']['confidence']})
    json.dump(r, open(f'{D}/edificios.json', 'w')); print('edificios', len(r))

def recorte(url, sale, bandas=None):
    with rasterio.open('/vsicurl/' + url) as d:
        w = d.window(*transform_bounds('EPSG:4326', d.crs, OESTE, SUR, ESTE, NORTE)); a = d.read(bandas, window=w, boundless=True, fill_value=0); np.savez(f'{D}/{sale}', a=a, t=list(d.window_transform(w))[:6]); print(sale, a.shape)

def osm():
    c = f'{SUR},{OESTE},{NORTE},{ESTE}'
    q = f'[out:json][timeout:50];(node["highway"~"crossing|traffic_signals|bus_stop"]({c});node["natural"="tree"]({c});way["natural"="tree_row"]({c});way["barrier"]({c});node["power"="pole"]({c});relation["building"]({c});way["building:part"]({c}););out geom;'
    d = json.loads(traer('https://overpass-api.de/api/interpreter', urllib.parse.urlencode({'data': q}).encode())); json.dump(d, open(f'{D}/osm-extra.json', 'w')); print('osm', len(d['elements']))

edificios()
recorte('https://storage.googleapis.com/open-buildings-temporal-data/v1/geotiffs/9457c_2023_06_30/tile_47gJlYUSTLE.tif', 'alturas.npz')
recorte(f'https://dataforgood-fb-data.s3.amazonaws.com/forests/v1/alsgedi_global_v6_float/chm/{CUADRANTE}.tif', 'copas.npz', 1)
osm()
