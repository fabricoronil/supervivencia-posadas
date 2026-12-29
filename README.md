# Tierra Colorada: Posadas, Misiones

Un juego de supervivencia con zombis en Posadas, Misiones. Se juega en el navegador, solo o con otros.
Es un prototipo: lo mínimo para jugarlo, ver si divierte y seguir agrandándolo entre varios.

**Jugalo acá: https://fabricoronil.github.io/supervivencia-posadas/** (en la computadora o en el celular)

*(El nombre se cambia en `index.html`.)*

## Qué se puede hacer hoy

- Caminar por el centro y la Costanera, con las calles, manzanas y edificios reales del mapa.
- Revisar farmacias, almacenes, ferreterías, autos y tachos, y llevar cosas en la mochila (con límite de peso).
- Empezar sin nada, a mano limpia, y arreglarte con lo que encuentres.
- Pelear cuerpo a cuerpo: empujar zombis, tirarlos al piso y rematarlos ahí. Las armas se gastan.
- Vestirte con la ropa de los zombis caídos. Se ve en tu personaje y frena rasguños y mordidas. Una mochila deja cargar más.
- Cuidarte de las heridas. Una mordida mata siempre, en unas 20 horas del juego (13 minutos). Un rasguño tiene un 25% de posibilidad de infectarte: baja con alcohol, antibióticos y vendas.
- Cuidar el hambre, la sed y el aire.
- Ganar experiencia al matar zombis, construir y arreglar, y gastar los puntos en seis habilidades: pelea, fuerza, físico, curar, mecánica y construir.
- Fabricar trapos, una lanza o un bate con clavos, tapiar puertas y rehacer las rotas.
- Conseguir un auto: la mayoría está con llave. Las llaves pueden estar puestas, en la visera o la guantera, en la casa del dueño o encima del dueño, un zombi al lado de su auto. El panel del auto te dice dónde buscar y qué falta para arrancar.
- Sin llave: forzarlo con destornillador, palanca o alambre, o romper el vidrio, y después hacerle un puente. A los más nuevos les salta la alarma, que atrae zombis hasta que desconectás la batería.
- Con la batería muerta: empujarlo o ponerle la de otro auto. La nafta se saca con manguera y bidón vacío.
- Arrancar, apagar, tocar bocina, trabar las puertas y llevar hasta tres acompañantes.
- Cuidar el auto: los choques rompen el motor, pinchan ruedas y te lastiman. Puede dejar de andar, y se arregla con repuestos.
- Cruzarte con más o menos zombis según el lugar: hay más donde vive y pasa más gente. Si limpiás una zona, queda tranquila un buen rato.
- Cuidar el ruido: la oreja muestra desde qué tan lejos te oyen. Las paredes, las puertas cerradas y la lluvia lo tapan.
- Aguantar la noche: los zombis se corren hacia donde se vive, algunos corren, y la linterna ayuda a ver pero te delata.
- Ver cambiar el tiempo: nubes, lluvia con truenos y bruma al amanecer, con sus sonidos.
- Cumplir seis misiones, solo o en grupo. Lo que junta uno suma para todos.
- Entrar a un servidor en línea, con chat, y al volver seguir donde quedaste.
- Jugar en línea hasta 8 personas, cada una desde su computadora o su celular, mezclados.

## Cómo correrlo en tu computadora

1. Instalá [Node](https://nodejs.org) (la versión que dice "LTS") y [GitHub Desktop](https://desktop.github.com).
2. En GitHub Desktop: *File → Clone repository* y elegí este proyecto.
3. Abrí una terminal en esa carpeta (*Repository → Open in Terminal*) y escribí, una sola vez:
   ```
   npm install
   ```
4. Cada vez que quieras jugar:
   ```
   npm run jugar
   ```
   Se abre solo en el navegador. Para apagarlo, `Ctrl + C` en la terminal.

Si cambiás algo del código, el juego abierto se actualiza solo.

## Controles

| Tecla | Qué hace |
|---|---|
| W A S D | moverse |
| Shift | correr (hace ruido y cansa) |
| Mouse | mirar: lo que queda a la espalda o detrás de una pared está oscuro y no se ve quién se mueve |
| Clic (o espacio) | golpear hacia donde apunta el mouse |
| R (o clic derecho corto) | empujar para hacer lugar |
| E | revisar; otra vez, agarrar todo |
| 1, 2, 3 | comer, tomar, curarse |
| 4 | cambiar de arma |
| H | recargar el arma de fuego (en el celular, el botón con la bala) |
| I | mochila, ropa, salud, habilidades y fabricar: clic para usar o ponerse, clic derecho para dejar en el piso |
| V | subir o bajar del auto que está al lado |
| G | mirar el auto: abrirlo, nafta, ruedas y motor |
| En auto | W acelerar · S frenar y marcha atrás · A y D doblar · espacio: freno |
| F | prender y apagar la linterna (en auto, los faros) |
| M | mapa grande |
| Enter | escribir en el chat, jugando con otros |
| B | hablar con los que están cerca, jugando con otros: mantener apretada; dos toques, micrófono abierto |
| N | silenciar o volver a poner el sonido |
| Sobre los mapas | rueda o + y −: acercar · arrastrar: mover y dejar fija esa zona · clic: poner o sacar una marca · ◎: volver a seguirte |
| Clic derecho, mantener y arrastrar (touchpad: dos dedos) | girar la cámara en 360° e inclinarla; tiene un tope para que nunca se vea desde más arriba |
| Q / C | girar la vista |
| Rueda (touchpad: pellizcar), + y −, o los botones de la izquierda | acercar o alejar la cámara; queda como la dejaste (de cerca, baja a la calle) |
| Esc | pausa e invitar |
| Botón de las cuatro esquinas | poner o sacar la pantalla completa: arriba a la derecha en la carga y el menú, a la izquierda jugando; también en la pausa y en Gráficos |

### En el celular

Los controles aparecen solos al tocar la pantalla. Si conectás un mouse, vuelven los de computadora. Anda acostado o parado; acostado es más cómodo.

| Con los dedos | Qué hace |
|---|---|
| Pulgar izquierdo, en cualquier lado de esa mitad | moverse; bien afuera, correr |
| Pulgar derecho | mirar hacia ahí |
| Puño: tocar | golpear al zombi más cercano de los que ves |
| Puño: arrastrar | golpear hacia ese lado |
| Cartel de la mano | revisar, con un solo toque |
| 🚗 / 🚪 | subir o bajar del auto |
| Llave 🔧 | mirar el auto: abrirlo, nafta, ruedas y motor |
| En auto: ⬆ y ⬇, mantener | acelerar · frenar y marcha atrás |
| En auto: pulgar izquierdo a los costados | doblar |
| Los botones redondos | mochila · linterna · girar la vista · pausa e invitar |
| Micrófono | mantener para hablar; dos toques lo dejan abierto |
| 🔊 | silenciar |
| Tocar el mapita | mapa grande: pellizcar acerca, arrastrar mueve, tocar marca un lugar |
| Pellizcar a la derecha | acercar o alejar |
| Dos dedos juntos a la derecha | girar e inclinar la cámara |

En Android se pone solo en pantalla completa (se cambia en la pausa). En iPhone, tocá *Compartir → Agregar a inicio* y abrilo desde ahí. Si creaste la partida desde el celular, no cambies de aplicación mientras juegan: el celular la frena.

## Hablar con los demás

Jugando con otros, mantené la **B** (en el celular, el botón del micrófono). La primera vez el juego te explica y recién ahí pide permiso. Te oyen los que estén a menos de 28 metros, más bajo cuanto más lejos y apagado detrás de una pared. **Los zombis también te oyen.** En la pausa, *Voz y micrófono* tiene el volumen, silenciar a alguien y apagar todo.

La voz va directo entre los navegadores de los que hablan, sin pasar por el servidor y sin grabarse. Por eso la otra persona podría ver tu dirección de internet; si no aceptás, no te conectás con nadie. En algunas redes cerradas la voz no anda, y la partida sigue igual.
## Casas de dos pisos
Algunas casas tienen piso de arriba. Al pie de la escalera, **Subir** (`E`, o el botón de acción en el celular); arriba, **Bajar**. Los zombis que te persiguen también suben, más lento y de a uno, y el ruido fuerte se oye de un piso al otro. Arriba hay luces, muebles que se usan y cosas para revisar, como abajo. Se guarda en qué piso estabas.

## Cuerpos, sangre y agonía

- **Cuerpos:** al lado de un zombi caído, con la `T`, **Levantar el cuerpo**: lo llevás a la rastra, despacio y cansándote. Con la `E` lo soltás. Los que quedan adentro de una casa o los que moviste no desaparecen.
- **Olor:** a las 3 horas del juego junta moscas. Si está en la casa donde estás, te da náuseas: no te curás y la comida cae mal. Sacalo afuera, quemalo (nafta o alcohol, y fósforos) o enterralo en el pasto con una pala.
- **Sangre:** si sangrás dejás un rastro, y los zombis cercanos lo siguen. Se limpia con trapo o lampazo, y agua o lavandina.
- **Agonía:** con la vida en cero caés y te quedan unos 40 segundos. Te salvás con una venda, un trapo o un botiquín (`3`), o si un compañero se acerca y te ayuda. Si te siguen mordiendo dura menos. La infección no tiene vuelta.

## Elegir dónde aparecer

Elegís vos: **Al azar** o **Elegir en el mapa**. Si tocás Jugar sin haber elegido, te pregunta antes de empezar; cada partida se elige de nuevo. En el mapa, marcá un punto. Si tocás un edificio, aparecés en la vereda más cercana. Si entrás a la partida de otro, antes de elegir ves en celeste dónde está cada jugador. Al morir se aparece siempre en otro lado, a más de 120 metros: al azar o donde marques.

## Servidores en línea

En el menú, **Servidores en línea** muestra los que están prendidos y cuántos hay conectados en cada uno. Se busca por nombre y se toca **Entrar**. Por ahora hay uno, el principal, para 16 personas.

- **Chat:** `Enter` (en el celular, el botón del globito). Avisa quién se conecta y quién se va. También anda en las partidas con código.
- **Al volver aparecés donde quedaste**, con tu mochila y tu salud. Te reconoce por el navegador, no por el nombre: desde otra computadora empezás de nuevo. Si te fuiste muerto, volvés a elegir el lugar.
- El mundo es de todos y no se frena mientras haya alguien. Si queda vacío 10 minutos, arranca uno nuevo (cada uno conserva lo suyo).

**Probarlo en tu computadora:** `npm run servidor` en una terminal y `npm run jugar` en otra.

**Dejarlo prendido en internet:** hace falta una máquina con Node 22 o más y una dirección con `https`. Se arma con `npm run construir-servidor`, se copian `dist-servidor/servidor.mjs` y `public/mapa/posadas.json`, y se deja andando con `servidor/instalar/tierra-colorada.service`, detrás de un proxy. Después se escribe la dirección en `.env.production` (`VITE_SERVIDOR=https://…`) y se publica la página. Lleno usa unos 50 MB de memoria y 4 Mbit/s. Si un cambio sube `VERSION`, hay que actualizar el servidor y la página juntos.

## Seguir otro día

La partida se guarda sola cada 10 segundos y al salir. En el menú aparece **Seguir mi partida**. Queda en ese navegador de esa computadora: si borrás sus datos, se pierde.

Se guardan tu lugar, tu mochila, la ropa, las heridas, las habilidades, las puertas, los autos usados, la hora, las misiones, lo que ya revisaste y los bolsos del piso. Los zombis no: al volver hay otros. Los cuerpos que quedaron en las casas y la sangre del piso, sí. Hay una sola partida guardada, y empezar otra la borra (el juego te avisa antes).

En las partidas en línea guarda solo el que la creó. Para retomarla, toca **Seguir mi partida**, después `Esc` e **Invitar a otros**. Lo que llevaban los demás queda en un bolso donde estaban.

## Cómo jugar con otros

1. Uno toca **Crear partida para jugar con otros** y pasa el enlace o el código.
2. Los demás abren el enlace, ponen su nombre y tocan **Entrar**.

La partida vive en la computadora del que la creó: si cierra la pestaña, se termina para todos.
No hay servidor propio ni nada pago. Los navegadores se conectan directo; un servicio gratuito (PeerJS) solo los presenta.

El enlace sirve desde cualquier computadora si creaste la partida en la página publicada. Si la creaste con `npm run jugar`, pasá el **código** en lugar del enlace.

En algunas redes muy cerradas (trabajo, facultad, algunos celulares) la conexión directa puede no andar. Ahí conviene probar con otra red.

## Cómo sumar cambios entre dos

La regla: nadie cambia `main` directo. `main` es siempre la versión que anda, y GitHub no deja subirle nada directo: todo entra por un pedido (*pull request*).

**Si trabajás con una IA** (Claude, Codex, Cursor), abrila en la carpeta del proyecto y decile qué querés cambiar. Las reglas para no chocarse están en [AGENTS.md](AGENTS.md). Claude y Codex lo leen solos; a otra pedile: "Leé AGENTS.md antes de empezar". Para que haga todo sola conviene instalar también [GitHub CLI](https://cli.github.com) y entrar una vez con `gh auth login`.

A mano, se hace así:

1. En GitHub Desktop, tocá **Fetch origin** para traer lo último.
2. *Branch → New branch* y ponele un nombre de lo que vas a hacer: `mas-armas`, `mision-del-puente`.
3. Hacé los cambios y probá el juego. Después corré `npm run probar` (tarda segundos y avisa si se rompió algo).
4. Escribí abajo a la izquierda qué hiciste, tocá **Commit** y después **Publish branch**.
5. Tocá **Create Pull Request**. Si no choca con nada y `npm run probar` dio bien, tocá **Squash and merge**.

Cambios chicos y seguidos son más fáciles de juntar que uno enorme. Antes de arrancar algo grande, avisale al otro.

## Dónde está cada cosa

| Quiero cambiar… | Está en |
|---|---|
| Misiones | `src/reglas/misiones.ts` |
| Objetos, armas y qué se encuentra en cada lugar | `src/reglas/objetos.ts` |
| Qué se guarda de la partida | `src/reglas/guardado.ts` |
| Cuántos zombis hay en cada zona | `src/reglas/sistemas/poblacion.ts`; los datos salen de `herramientas/armar-gente.py` |
| Hasta dónde se oye cada cosa, y cuánto tapan las paredes | `src/reglas/ruidos.ts` |
| Qué tan lejos ven los zombis | `VISTA`, en `src/reglas/persecucion.ts` |
| Zombis, hambre, noche, velocidad | `src/reglas/mundo.ts` |
| Dónde están las llaves de cada auto y cuáles tienen alarma | `src/reglas/llaves.ts` |
| Por dónde se puede pasar, autos y árboles | `src/reglas/ciudad.ts` |
| Cómo andan los autos: velocidad, nafta y choques | `src/reglas/autos.ts` |
| Qué se rompe de un auto, cuántos están cerrados y qué se les puede hacer | `src/reglas/averias.ts` y `taller.ts` |
| Mordidas, rasguños e infección | `src/reglas/heridas.ts` |
| Subir y bajar escaleras | `src/reglas/sistemas/pisos.ts`, `src/reglas/pisos.ts` y `src/reglas/altura.ts`; el dibujo, `src/dibujo/escalera.ts` |
| Agonía, quejidos y ayudar a un caído | `src/reglas/sistemas/agonia.ts`; lo que se ve, `src/vistas/agonia.ts` y `src/dibujo/malestar.ts` |
| Arrastrar, quemar y enterrar cuerpos, y el olor | `src/reglas/sistemas/cuerpos.ts` y `src/vistas/cuerpos.ts` |
| Rastros de sangre y limpiar el piso | `src/reglas/sistemas/sangre.ts` y `src/vistas/sangre.ts` |
| Ropa: qué cubre y qué lleva cada zombi | `src/reglas/ropa.ts` |
| Habilidades y cuánta experiencia da cada cosa | `src/reglas/habilidades.ts` |
| Qué se puede fabricar | `src/reglas/recetas.ts` |
| Cómo se ven las casas, calles, árboles, semáforos y autos | `src/dibujo/ciudad/` (ver abajo) |
| Las luces, la sangre y los personajes | `src/dibujo/` |
| Niveles de gráficos (qué pide cada uno) | `src/dibujo/calidad.ts`; el panel, en `src/pantallas/graficos.ts` |
| Viento, charcos, río, paredes gastadas | `src/dibujo/detalles.ts` |
| Pantalla de carga | `index.html`, `src/pantallas/carga.css` y `carga.ts`; los zombis que caminan salen de `herramientas/tira-zombis.mjs` |
| Lo que se prepara antes de abrir el menú | `src/dibujo/estreno.ts` |
| Minimapa y mapa grande | `src/pantallas/mapas.ts`; cómo se pinta la ciudad, en `cartografia.ts` |
| Los dibujitos de la interfaz (cosas, botones, comercios) | `src/pantallas/iconos.ts` |
| Menú, mochila, mapa y sonidos | `src/pantallas/` e `index.html` |
| La animación del comienzo de la partida | `src/pantallas/entrada.ts` y `entrada.css` |
| La banda sonora | las notas, en `herramientas/partitura.js`; se graba con `node herramientas/armar-musica.mjs` y la hace sonar `src/pantallas/musica.ts` |
| Golpes, zombis y quejidos grabados | `herramientas/armar-sonidos.py` arma el archivo; `src/pantallas/grabados.ts` lo toca |
| Controles del celular | `src/pantallas/controles.ts`, `tactil.ts` y `celular.css` |
| Conexión entre jugadores | `src/red/` |
| El servidor | `servidor/` (`sala.ts` lleva la partida, `principal.ts` atiende la red) |
| Hablar con el micrófono | `src/vistas/voz.ts` (botones y ajustes), `src/pantallas/voces.ts` y `microfono.ts` (el audio), `src/red/senales.ts` (cómo se presentan) |
| El chat y la lista de servidores | `src/pantallas/charla.ts` y `servidores.ts` |
| Modelos, texturas y mapa ya listos | `public/` |

Las **reglas** no saben nada del **dibujo**. Por eso se puede cambiar cómo se ve (por ejemplo, pasar a primera persona) sin tocar cómo se juega.

### Mejorar la ciudad

Está hecho por piezas, para mejorar una sin rehacer el resto:

| Quiero cambiar… | Está en |
|---|---|
| Forma, colores y detalles de cada auto | `src/dibujo/ciudad/modelos-autos.ts` |
| Colores de paredes, techos y veredas, y cuántos hay de cada uno | `src/dibujo/ciudad/ajustes.ts` (es el primer lugar para tocar) |
| Ventanas, puertas, rejas, persianas, vidrieras y carteles | `src/dibujo/ciudad/atlas.ts`: cada uno es un dibujito `poner(...)` |
| Cómo es cada tipo de casa o edificio | `src/dibujo/ciudad/edificios.ts`: una función por tipo |
| La Catedral, la Casa de Gobierno y otros edificios únicos | `src/dibujo/ciudad/hitos.ts` |
| El Savoy, el Banco Nación, la Municipalidad, La Placita y otros frentes conocidos | `src/dibujo/ciudad/conocidos.ts`: una función por edificio |
| La plaza, la Costanera, las letras POSADAS y los colectivos | `src/dibujo/ciudad/paseos.ts` (cómo se ven) y `src/reglas/lugares.ts` (dónde están) |
| El monumento a Andresito, su plataforma y el puente | `src/dibujo/ciudad/andresito.ts` |
| Cómo bajan los edificios que tapan la vista | `src/dibujo/corte.ts` |
| Asfalto, empedrado, cordones, sendas y pintura | `src/dibujo/ciudad/calles.ts` |
| Semáforos, postes, cables, bolardos y nombres de calles | `src/dibujo/ciudad/mobiliario.ts` |
| Árboles, lapachos y pindós | `src/dibujo/ciudad/arboles.ts` |

**Un edificio no es como en la realidad.** Anotalo en `herramientas/correcciones.json` (dónde está, cuántos pisos, de qué tipo y color) y corré `npm run mapa`. Las correcciones valen siempre, aunque después se rearme el mapa. La primera vez baja solo los datos de OpenStreetMap.

**Actualizar los datos del satélite.** `herramientas/bajar-satelite.py`, después `herramientas/sumar-satelite.py` y después `npm run mapa`. Casi nunca hace falta: el resultado ya está en `datos/satelite.json`.

**No se copian** fotos ni mapas de Google Maps, Street View ni otros satélites con derechos: el juego es público y no lo permiten. Se pueden mirar para comparar.

### Mejorar los interiores

Se puede entrar a unas 1.200 casas y a unos 380 edificios importantes: la Catedral, la Casa de Gobierno, la Municipalidad, comisarías, clínicas, farmacias, almacenes, bares y tiendas. Se los reconoce por el marco de la puerta y, en el mapa, por el color más claro. Los demás no tienen una puerta que dé a la calle, son muy chicos o muy irregulares, o son torres de departamentos.

| Quiero cambiar… | Está en |
|---|---|
| A qué se puede entrar, las habitaciones, qué muebles van en cada una y dónde hay cosas | `src/reglas/interiores.ts` (la lista PIEZAS) |
| Qué se encuentra en una heladera, un ropero… | `BOTIN`, en `src/reglas/objetos.ts` |
| Cómo se ve cada mueble | `src/dibujo/ciudad/muebles.ts`: una función por mueble |
| Paredes, pisos, puertas y marcos | `src/dibujo/ciudad/interiores.ts` |
| Cómo se abre el techo y bajan las paredes | `src/dibujo/corte.ts` |
| Hasta dónde ve el personaje, y qué tan oscuro queda lo que no ve | `src/reglas/campo.ts` y `src/dibujo/vision.ts` |
| La cámara con mouse y touchpad | `src/pantallas/camara.ts` |

Las puertas se abren y se cierran con la **E** (o tocando el cartel). Cerradas frenan a los zombis y no dejan ver; si te persiguen, las golpean hasta romperlas.

### Agregar una misión

Abrí `src/reglas/misiones.ts`, copiá una y cambiale los textos. Arriba del archivo está explicado cada tipo de paso. No hay que tocar nada más.

## Por qué está hecho con esto

- **Babylon.js** dibuja el juego. Es un motor 3D gratis, hecho para la web. Lo elegimos porque ya es 3D de verdad: hoy la cámara mira desde arriba en diagonal, y mañana puede pasar a primera o tercera persona sin empezar de cero. También se miró **Three.js** (gratis y más liviano, pero trae menos cosas resueltas para juegos) y **Godot** (muy bueno, pero en la web pesa más y tarda más en abrir).
- **TypeScript** es el lenguaje. Avisa muchos errores antes de abrir el juego, y eso ayuda cuando tocan el código varios.
- **PeerJS** conecta a los jugadores sin servidor propio.
- **Vite** lo hace andar en tu computadora y arma la versión para publicar.

## Publicar una versión nueva

La página está en GitHub Pages, gratis. Juntar un cambio en `main` **no** la actualiza solo. Cuando `main` ya tenga lo nuevo y ande:

```
git switch main
git pull
npm run publicar
```

Prueba el juego, lo arma y lo sube a la rama `gh-pages`, que es la que se ve en internet. Tarda un par de minutos en aparecer. Esa rama no se toca a mano.

El repositorio es público: no subas claves, contraseñas ni datos de nadie.

## Próximos pasos

La lista está en [PENDIENTES.md](PENDIENTES.md).

## De dónde salen el mapa y los modelos

- **Mapa:** © colaboradores de [OpenStreetMap](https://www.openstreetmap.org/copyright), licencia ODbL. La mención tiene que quedar siempre visible en el juego.
- **Edificios que faltaban en el mapa:** [Microsoft Building Footprints](https://github.com/microsoft/GlobalMLBuildingFootprints), ODbL.
- **Cuánta gente vive en cada zona:** INDEC, Censo 2022 por radio censal, tomado de la [IDE de la Municipalidad de Posadas](https://www.ide.posadas.gob.ar/layers/geonode:radios_censales_2022_poblacion_hogares_vivien). Dentro de cada radio se reparte entre los edificios. Cuánta gente *pasa* no es un dato: se estima con los comercios, oficinas, paradas y la peatonal del mapa.
- **Alturas:** [Google Open Buildings 2.5D Temporal](https://sites.research.google/gr/open-buildings/temporal/), CC BY 4.0.
- **Árboles:** mapa de copas de Meta y World Resources Institute, CC BY 4.0.
- **Personas y zombis:** [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), licencia MIT. La versión zombi, los golpes y las caídas se hicieron para este juego.
- **Texturas y objetos:** [Poly Haven](https://polyhaven.com), licencia CC0.
- **Golpes, zombis y quejidos:** grabaciones de OpenGameArt, licencia CC0 (la lista, en [LICENCIAS.md](LICENCIAS.md)).
- **Banda sonora:** propia, escrita para este juego.
- Los frentes, los árboles, la sangre y los demás sonidos se generan por código.

Los comercios aparecen sin su nombre real ("Farmacia", "Almacén"). **Es real:** el trazado de las calles, el contorno, el lugar y la altura aproximada de los edificios, dónde hay árboles, semáforos, sendas y calles de una mano. **Es inventado:** el color, las ventanas y el estilo de casi todos los frentes, que se sortean según el tipo de edificio. Solo la Catedral, la Casa de Gobierno y lo que figura en `correcciones.json` se hicieron mirando fotos.
