"""Pinta las texturas del suelo (arte propio del juego) y sus relieves, sin costuras al repetirse.
Uso: python3 herramientas/pintar-suelo.py   (necesita Pillow y numpy)"""
import math, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

PUB = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'texturas')
N = 1024


def ruido(semilla, grano, n=N):
    """Manchas suaves de unos "grano" píxeles, entre -1 y 1 (desvío 0.4). Se repite sin costura."""
    r = np.random.default_rng(semilla)
    fy, fx = np.meshgrid(np.fft.fftfreq(n), np.fft.fftfreq(n), indexing='ij')
    f = np.fft.fft2(r.standard_normal((n, n))) * np.exp(-((fx * fx + fy * fy) * (grano ** 2)) * 4)
    a = np.fft.ifft2(f).real
    return np.clip((a - a.mean()) / (a.std() + 1e-9) * 0.4, -1.2, 1.2)


def mezclar(base, color, cuanto):
    c = np.clip(cuanto, 0, 1)[..., None]
    return base * (1 - c) + np.array(color, float) * c


def imagen(a):
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))


def enrollar(x, y, r, n=N):
    """Los lugares donde hay que repetir un trazo para que cruce el borde."""
    for dx in (-n, 0, n):
        for dy in (-n, 0, n):
            if -r < x + dx < n + r and -r < y + dy < n + r:
                yield x + dx, y + dy


def guardar(nombre, img, lado, q=82):
    img.resize((lado, lado), Image.LANCZOS).save(f'{PUB}/{nombre}.webp', quality=q, method=6)


def relieve(nombre, alto, fuerza, lado=512):
    a = np.asarray(Image.fromarray(np.clip(alto, 0, 255).astype(np.uint8)).resize((lado, lado), Image.LANCZOS), float) / 255
    dx = (np.roll(a, -1, 1) - np.roll(a, 1, 1)) * fuerza
    dy = (np.roll(a, -1, 0) - np.roll(a, 1, 0)) * fuerza
    l = np.sqrt(dx * dx + dy * dy + 1)
    n = np.dstack([-dx / l, dy / l, 1 / l]) * 127 + 128
    imagen(n).save(f'{PUB}/{nombre}-relieve.webp', quality=82, method=6)


def piedritas(d, h, r, cuantas, radios, colores, sombra, alto=200):
    for _ in range(cuantas):
        x, y = r.uniform(0, N), r.uniform(0, N)
        a = r.uniform(*radios)
        b = a * r.uniform(0.6, 1)
        c = colores[r.integers(len(colores))]
        for px, py in enrollar(x, y, a + 3):
            d.ellipse([px - a + 1.5, py - b + 2, px + a + 1.5, py + b + 2], fill=sombra)
            d.ellipse([px - a, py - b, px + a, py + b], fill=c)
            d.ellipse([px - a * 0.55, py - b * 0.65, px + a * 0.2, py], fill=tuple(min(255, v + 16) for v in c))
            h.ellipse([px - a, py - b, px + a, py + b], fill=alto)


def pasto():
    r = np.random.default_rng(3)
    base = np.zeros((N, N, 3)) + (66, 84, 34)
    base = mezclar(base, (84, 108, 40), ruido(1, 90) * 1.2 + 0.4)
    base = mezclar(base, (48, 68, 28), ruido(2, 45) * 1.1)
    base += ruido(4, 3)[..., None] * 16
    img = imagen(base)
    d = ImageDraw.Draw(img)
    seco, claro = ruido(5, 110), ruido(6, 40)
    tonos = [(88, 116, 40), (104, 132, 46), (72, 100, 34), (118, 140, 54), (60, 86, 32), (96, 122, 52)]
    pajas = [(150, 140, 76), (132, 128, 62), (164, 150, 92)]
    for _ in range(11000):   # matitas de tres o cuatro hojas abiertas en abanico
        x, y = r.uniform(0, N), r.uniform(0, N)
        i, j = int(y), int(x)
        c = pajas[r.integers(3)] if r.random() < max(0, seco[i, j] - 0.15) * 0.9 else tonos[r.integers(len(tonos))]
        k = 1 + claro[i, j] * 0.22 + r.uniform(-0.08, 0.12)
        giro = r.uniform(0, 6.28)
        for h in range(r.integers(3, 6)):
            a = giro + (h - 1.5) * r.uniform(0.35, 0.8)
            l = r.uniform(8, 21)
            col = tuple(int(min(255, v * k * r.uniform(0.92, 1.1))) for v in c)
            mx, my = x + math.cos(a) * l * 0.6, y + math.sin(a) * l * 0.6
            tx, ty = x + math.cos(a + 0.25) * l, y + math.sin(a + 0.25) * l
            for px, py in enrollar(x, y, 24):
                ox, oy = px - x, py - y
                d.line([(x + ox, y + oy), (mx + ox, my + oy)], fill=col, width=3)
                d.line([(mx + ox, my + oy), (tx + ox, ty + oy)], fill=col, width=2)
    for _ in range(260):   # florcitas y hojas caídas, pocas
        x, y = r.uniform(4, N - 4), r.uniform(4, N - 4)
        c = [(214, 205, 120), (198, 196, 170), (150, 96, 46), (168, 118, 56)][r.integers(4)]
        d.ellipse([x - 2.5, y - 2, x + 2.5, y + 2], fill=c)
    guardar('pasto', img, 1024, 80)


def tierra():
    r = np.random.default_rng(11)
    a = np.zeros((N, N, 3)) + (144, 80, 50)
    a = mezclar(a, (164, 94, 58), ruido(12, 120) * 0.9)
    a = mezclar(a, (124, 66, 44), ruido(13, 45) * 0.7 - 0.1)
    a = mezclar(a, (172, 116, 78), ruido(14, 22) * 0.6 - 0.2)   # tierra seca, más clara
    grano = ruido(15, 2.2) * 16 + ruido(16, 7) * 9
    a += grano[..., None]
    img = imagen(a)
    alto = imagen(np.dstack([110 + ruido(16, 7) * 40 + ruido(17, 30) * 45] * 3))
    d, h = ImageDraw.Draw(img), ImageDraw.Draw(alto)
    piedritas(d, h, r, 1500, (1.5, 3.6), [(166, 96, 62), (132, 70, 46), (178, 122, 86), (120, 66, 48)], (96, 46, 30), (185, 185, 185))
    piedritas(d, h, r, 90, (4, 9), [(150, 108, 86), (134, 84, 62), (168, 120, 92)], (92, 44, 28), (225, 225, 225))
    for _ in range(420):   # pastitos secos tirados
        x, y, g = r.uniform(12, N - 12), r.uniform(12, N - 12), r.uniform(0, 6.28)
        d.line([(x, y), (x + math.cos(g) * 9, y + math.sin(g) * 9)], fill=(188, 148, 88), width=2)
    guardar('tierra', img, 1024, 80)
    relieve('tierra', np.asarray(alto, float)[..., 0], 2.2)


def rajadura(dibujos, r, largo, ancho):
    x, y, g = r.uniform(0, N), r.uniform(0, N), r.uniform(0, 6.28)
    for _ in range(largo):
        g += r.uniform(-0.55, 0.55)
        nx, ny = x + math.cos(g) * 9, y + math.sin(g) * 9
        for d, c in dibujos:
            for px, py in enrollar(x, y, 20):
                d.line([(px, py), (px + nx - x, py + ny - y)], fill=c, width=ancho)
        x, y = nx % N, ny % N


def asfalto():
    r = np.random.default_rng(21)
    a = np.zeros((N, N, 3)) + (82, 81, 80)
    a += (ruido(22, 160) * 5 + ruido(23, 40) * 4)[..., None]
    a += (ruido(24, 1.6) * 17 + ruido(25, 4) * 7)[..., None]
    img = imagen(a)
    alto = imagen(np.dstack([128 + ruido(24, 1.6) * 40 + ruido(25, 4) * 30] * 3))
    d, h = ImageDraw.Draw(img), ImageDraw.Draw(alto)
    for _ in range(9000):   # la piedra partida que asoma
        x, y, t = r.uniform(2, N - 2), r.uniform(2, N - 2), r.uniform(0.8, 2.3)
        v = int(r.uniform(62, 138))
        d.ellipse([x - t, y - t, x + t, y + t], fill=(v, v - 1, v - 3))
    for _ in range(7):
        rajadura([(d, (52, 50, 49)), (h, (60, 60, 60))], r, int(r.integers(18, 55)), 2)
    guardar('asfalto', img, 1024, 78)
    relieve('asfalto', np.asarray(alto.filter(ImageFilter.GaussianBlur(0.8)), float)[..., 0], 1.4)


def hormigon():
    """Calzada de hormigón: paños de 3,5 m con su junta (la textura cubre 7 m)."""
    r = np.random.default_rng(31)
    a = np.zeros((N, N, 3)) + (146, 141, 131)
    a += (ruido(32, 90) * 9 + ruido(33, 14) * 6 + ruido(34, 2) * 9)[..., None]
    img = imagen(a)
    alto = imagen(np.dstack([160 + ruido(34, 2) * 24] * 3))
    d, h = ImageDraw.Draw(img), ImageDraw.Draw(alto)
    for p in (0, 512, 1024):
        for dib, c, w in ((d, (98, 92, 84), 5), (h, (60, 60, 60), 6)):
            dib.line([(p, 0), (p, N)], fill=c, width=w)
            dib.line([(0, p), (N, p)], fill=c, width=w)
    for _ in range(4):
        rajadura([(d, (112, 106, 97)), (h, (90, 90, 90))], r, int(r.integers(12, 34)), 2)
    guardar('hormigon', img, 768, 80)
    relieve('hormigon', np.asarray(alto.filter(ImageFilter.GaussianBlur(1)), float)[..., 0], 1.6)


def adoquin():
    """Adoquines de piedra en hileras trabadas, con tierra colorada en las juntas."""
    r = np.random.default_rng(41)
    img = imagen(np.zeros((N, N, 3)) + (88, 62, 46) + ruido(42, 3)[..., None] * 22)
    alto = Image.new('L', (N, N), 40)
    d, h = ImageDraw.Draw(img), ImageDraw.Draw(alto)
    hileras = 14
    paso = N / hileras
    tonos = [(128, 116, 104), (112, 103, 96), (140, 124, 106), (104, 92, 84), (134, 112, 98), (120, 116, 108)]
    for f in range(hileras):
        x = r.uniform(0, 40)
        fin = x + N
        while x < fin - 1:
            w = r.uniform(80, 128)
            if fin - x - w < 60:
                w = fin - x
            c = tonos[r.integers(len(tonos))]
            caja = [x + 3, f * paso + 3 + r.uniform(-1, 2), x + w - 3, (f + 1) * paso - 3 + r.uniform(-2, 1)]
            for dx in (-N, 0):
                q = [caja[0] + dx, caja[1], caja[2] + dx, caja[3]]
                d.rounded_rectangle(q, 14, fill=tuple(int(v * 0.72) for v in c))
                d.rounded_rectangle([q[0], q[1], q[2] - 3, q[3] - 5], 13, fill=c)
                d.rounded_rectangle([q[0] + 7, q[1] + 6, q[2] - 14, q[3] - 17], 11, fill=tuple(min(255, v + 7) for v in c))
                h.rounded_rectangle(q, 14, fill=150)
                h.rounded_rectangle([q[0] + 6, q[1] + 6, q[2] - 6, q[3] - 6], 12, fill=205)
            x += w
    a = np.asarray(img, float) + (ruido(43, 2) * 13 + ruido(44, 60) * 8)[..., None]
    guardar('adoquin', imagen(a), 1024, 80)
    relieve('adoquin', np.asarray(alto.filter(ImageFilter.GaussianBlur(4)), float) + ruido(43, 2) * 12, 3.2)


def cemento():
    """Vereda de baldosas de 40 cm (la textura cubre 2,4 m): seis por lado, con junta fina."""
    r = np.random.default_rng(51)
    lado = N / 6
    a = np.zeros((N, N, 3))
    for j in range(6):
        for i in range(6):
            v = r.uniform(-5, 5)
            a[round(j * lado):round((j + 1) * lado), round(i * lado):round((i + 1) * lado)] = (140 + v, 130 + v, 118 + v)
    a += (ruido(52, 2) * 11 + ruido(53, 25) * 6 + ruido(54, 150) * 6)[..., None]
    img = imagen(a)
    alto = Image.new('L', (N, N), 170)
    d, h = ImageDraw.Draw(img), ImageDraw.Draw(alto)
    for k in range(7):
        p = round(k * lado)
        d.line([(p, 0), (p, N)], fill=(104, 94, 83), width=5)
        d.line([(0, p), (N, p)], fill=(104, 94, 83), width=5)
        d.line([(p + 4, 0), (p + 4, N)], fill=(150, 140, 128), width=2)
        d.line([(0, p + 4), (N, p + 4)], fill=(150, 140, 128), width=2)
        h.line([(p, 0), (p, N)], fill=70, width=7)
        h.line([(0, p), (N, p)], fill=70, width=7)
    guardar('cemento', img, 768, 80)
    relieve('cemento', np.asarray(alto.filter(ImageFilter.GaussianBlur(2)), float), 2.0)


if __name__ == '__main__':
    for f in (pasto, tierra, asfalto, hormigon, adoquin, cemento):
        f()
        print(f.__name__)
