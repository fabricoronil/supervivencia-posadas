# Licencias de lo que no hicimos nosotros

| Qué | De dónde | Licencia |
|---|---|---|
| `public/mapa/posadas.json` | OpenStreetMap, © sus colaboradores | ODbL 1.0: hay que nombrarlos, y si se comparte el mapa modificado, va con la misma licencia |
| `public/mapa/posadas.json`, contornos de edificios que faltaban | Microsoft Global ML Building Footprints | ODbL 1.0 |
| `public/mapa/posadas.json`, alturas de los edificios | Google Open Buildings 2.5D Temporal (2023), procesado para el juego | CC BY 4.0: hay que nombrarlo |
| `public/mapa/posadas.json`, árboles | High Resolution Canopy Height, Meta y World Resources Institute, procesado para el juego | CC BY 4.0: hay que nombrarlos |
| `datos/censo-2022.json` y la población de `src/reglas/gente.json` | INDEC, Censo 2022 por radio censal, por la IDE de la Municipalidad de Posadas, procesado para el juego | El INDEC publica con licencia Creative Commons: hay que nombrarlo. La página de la IDE no aclara una licencia propia |
| `public/modelos/gente-*.glb`, `zombi-*.glb`, `public/caras/` | Microsoft Rocketbox Avatar Library | MIT (texto abajo) |
| Ropa de otros colores, manchas, gorras, sombreros y mochilas de los personajes | Propias, hechas al cargar (`src/dibujo/ropa.ts`) | Del juego |
| `public/texturas/` de pasto, tierra, asfalto, hormigón, adoquín y cemento | Propias, pintadas con `herramientas/pintar-suelo.py` | Del juego |
| El resto de `public/modelos/` y `public/texturas/` | Poly Haven | CC0 |
| `public/sonidos/menu.m4a`, `calle.m4a`, `caza.m4a` (banda sonora) | Propias, escritas en `herramientas/partitura.js` | Del juego |
| `public/sonidos/voces.m4a`, zombis | OpenGameArt: [Zombies Sound Pack](https://opengameart.org/content/zombies-sound-pack) y [Undead moans](https://opengameart.org/content/undead-moans) | CC0 |
| `public/sonidos/voces.m4a`, golpes | OpenGameArt: [37 hits/punches](https://opengameart.org/content/37-hitspunches) | CC0 |
| `public/sonidos/voces.m4a`, quejidos | OpenGameArt: [grunts of male death and pain](https://opengameart.org/content/grunts-male-death-and-pain) y [Female hurt grunts & groans](https://opengameart.org/content/female-hurt-grunts-groans) | CC0 |
| `public/sonidos/voces.m4a`, pasos | OpenGameArt: [Fantozzi's Footsteps](https://opengameart.org/content/fantozzis-footsteps-grasssand-stone) y [Different steps](https://opengameart.org/content/different-steps-on-wood-stone-leaves-gravel-and-mud) | CC0 |
| `public/letras/` | Barlow y Barlow Condensed, de Jeremy Tribby | SIL Open Font License 1.1 (en `public/letras/OFL.txt`) |
| Dibujos de la interfaz y del mapa (`src/pantallas/iconos.ts`, `cartografia.ts`) | Propios | Del juego |
| Babylon.js | babylonjs.com | Apache 2.0 |
| PeerJS | peerjs.com | MIT |
| ws (solo en el servidor) | github.com/websockets/ws | MIT |
| earcut | Mapbox | ISC |

## Microsoft Rocketbox

> MIT License
>
> Copyright (c) 2020 Microsoft
>
> Permission is hereby granted, free of charge, to any person obtaining a copy
> of this software and associated documentation files (the "Software"), to deal
> in the Software without restriction, including without limitation the rights
> to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
> copies of the Software, and to permit persons to whom the Software is
> furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in all
> copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
> IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
> FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
> AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
> LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
> OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
> SOFTWARE.
