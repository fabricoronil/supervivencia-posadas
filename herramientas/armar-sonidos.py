#!/usr/bin/env python3
"""Junta las grabaciones de golpes y voces en un solo archivo liviano. Casi nunca hace falta: el resultado ya está en public/sonidos/.

Uso (en una Mac, con numpy): python3 herramientas/armar-sonidos.py CARPETA
En CARPETA van los originales (de dónde salen está en LICENCIAS.md), pasados a WAV de un canal a 44100:
zombi-1.wav a zombi-24.wav, gemido-1.wav a gemido-4.wav, golpe-01.wav a golpe-37.wav, hombre.wav, mujer.wav, piedra-L1.wav a piedra-R3.wav, arena-L1.wav a arena-R3.wav
y madera-1.wav a madera-3.wav.
Deja public/sonidos/voces.m4a y src/pantallas/cortes.ts (dónde empieza y cuánto dura cada sonido).
"""
import pathlib, subprocess, sys, tempfile, wave
import numpy as np

S = 44100
RAIZ = pathlib.Path(__file__).resolve().parent.parent
Z = lambda *n: [(f'zombi-{i}', None) for i in n]
G = lambda *n: [(f'golpe-{i:02}', None) for i in n]
# grupo: (volumen parejo, tope de segundos, de dónde sale cada uno)
GRUPOS = {
    'queja': (0.13, 2.2, Z(1, 15, 17, 18, 19, 20, 21) + [('gemido-1', None), ('gemido-2', None), ('gemido-4', None)]),
    'ataque': (0.17, 1.0, Z(6, 7, 9, 10, 11, 12, 13, 14)),
    'dolorZombi': (0.17, 0.8, Z(2, 3, 4, 5, 8, 22, 23, 24)),
    'muerteZombi': (0.16, 1.5, Z(16, 17, 21)),
    'golpe': (0.2, 0.45, G(1, 4, 5, 11, 13, 16, 18, 30)),
    'golpeFuerte': (0.3, 0.55, G(19, 21, 22, 24, 33, 35)),
    'hombre': (0.15, 0.95, [('hombre', q) for q in [(6.94, 7.33), (8.37, 9.07), (27.59, 28.44), (29.87, 30.27), (31.53, 32.47)]]),
    'hombreMuere': (0.15, 1.4, [('hombre', q) for q in [(0.5, 1.84), (35.98, 37.26)]]),
    'mujer': (0.15, 0.95, [('mujer', q) for q in [(0.45, 1.1), (2.11, 2.67), (3.73, 4.09), (7.34, 8.07), (11.7, 12.52)]]),
    'mujerMuere': (0.15, 1.4, [('mujer', (4.95, 6.08))]),
    'pasoDuro': (0.12, 0.36, [(f'piedra-{q}', None) for q in ('L1', 'L2', 'L3', 'R1', 'R2', 'R3')]),
    'pasoTierra': (0.1, 0.4, [(f'arena-{q}', None) for q in ('L1', 'L2', 'L3', 'R1', 'R2', 'R3')]),
    'pasoMadera': (0.13, 0.3, [(f'madera-{i}', None) for i in (1, 2, 3)]),
}

def leer(p):
    with wave.open(str(p)) as w:
        assert w.getframerate() == S and w.getnchannels() == 1 and w.getsampwidth() == 2, p
        return np.frombuffer(w.readframes(w.getnframes()), '<i2') / 32768

def cortar(d, tramo, tope, nivel):
    if tramo:
        d = d[max(0, int((tramo[0] - 0.02) * S)):int((tramo[1] + 0.08) * S)]
    fuerte = np.flatnonzero(np.abs(d) > 0.04 * np.abs(d).max())
    d = d[max(0, fuerte[0] - int(0.004 * S)):fuerte[-1] + int(0.03 * S)][:int(tope * S)].copy()   # arranca justo: el golpe no llega tarde
    a, z = int(0.002 * S), min(len(d) // 3, int(0.08 * S))
    d[:a] *= np.linspace(0, 1, a)
    d[-z:] *= np.linspace(1, 0, z) ** 2
    d *= nivel / np.sqrt((d * d).mean())
    return np.tanh(d * 1.1) / 1.1   # los picos se redondean en vez de cortarse

def main():
    de, junto, cortes, t = pathlib.Path(sys.argv[1]), [np.zeros(int(0.1 * S))], {}, 0.1
    for grupo, (nivel, tope, cosas) in GRUPOS.items():
        cortes[grupo] = []
        for nombre, tramo in cosas:
            d = cortar(leer(de / f'{nombre}.wav'), tramo, tope, nivel)
            cortes[grupo].append((round(t, 4), round(len(d) / S, 3)))
            junto += [d, np.zeros(int(0.12 * S))]
            t += (len(d) + int(0.12 * S)) / S
    (RAIZ / 'public/sonidos').mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        with wave.open(f'{tmp}/v.wav', 'wb') as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(S)
            w.writeframes((np.clip(np.concatenate(junto), -1, 1) * 32767).astype('<i2').tobytes())
        subprocess.run(['afconvert', '-f', 'm4af', '-d', 'aac', '-b', '80000', '-q', '127', f'{tmp}/v.wav', str(RAIZ / 'public/sonidos/voces.m4a')], check=True)
    renglones = '\n'.join(f"  {g}: [{', '.join(f'[{a}, {b}]' for a, b in q)}]," for g, q in cortes.items())
    (RAIZ / 'src/pantallas/cortes.ts').write_text(f"/** Lo escribe herramientas/armar-sonidos.py: en qué segundo de voces.m4a empieza cada sonido y cuánto dura. */\nexport const CORTES = {{\n{renglones}\n}} as const;\n")
    print(f'{t:.1f} segundos')

main()
