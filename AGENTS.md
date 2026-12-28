# Guía para la IA que trabaja en este juego

Acá trabajan dos personas, cada una con su IA (Claude, Codex, Cursor u otra) y su computadora. Esta guía vale para todas. El objetivo: que nadie pise lo del otro y que `main` ande siempre.

La persona puede no ser programadora: hablale en español simple y hacé vos los pasos de git.

## Antes de tocar nada

1. `git status`. Si hay cambios sin guardar que no son tuyos, no los borres ni los mezcles: preguntá.
2. `git fetch origin --prune`
3. Mirá qué está haciendo el otro: `gh pr list` y `git branch -r`. Sin `gh`, está en https://github.com/fabricoronil/supervivencia-posadas/pulls. Para ver qué archivos toca un cambio: `gh pr diff NUMERO --name-only`.
4. Si el otro ya está haciendo lo mismo, o va a cambiar mucho los mismos archivos, avisale a tu persona antes de seguir.
5. Rama nueva, siempre desde lo último: `git switch -c nombre-del-cambio origin/main`. Una rama por cambio.
6. Si hay más de una IA en la misma computadora, cada una en su carpeta: `git worktree add ../juego-nombre-del-cambio -b nombre-del-cambio origin/main`, y ahí `npm ci`.

## Mientras trabajás

- Apenas tengas el primer commit, subí la rama y abrí el pedido en borrador: `git push -u origin HEAD` y `gh pr create --draft`. Es el cartel de "estoy con esto" para la otra IA. En la descripción poné qué vas a hacer y qué archivos vas a tocar.
- Cambios chicos: una sola cosa por pedido.
- Tocá solo las líneas que necesitás. No reformatees, no reordenes y no renombres de paso: este código tiene líneas largas, y dos cambios en la misma línea chocan.
- En lo nuevo, una cosa por línea. Si es una función grande, en un archivo propio y conectada con pocas líneas.
- `src/principal.ts`, `src/reglas/mundo.ts`, `index.html` y `src/pantallas/estilo.css` los toca casi todo el mundo: cambiá ahí lo mínimo.
- No agregues ni actualices dependencias sin decirlo en el pedido. Si `package-lock.json` choca, no lo arregles a mano: quedate con el de `origin/main` y corré `npm install`.
- Una parte nueva del juego va como **sistema**: las reglas en `src/reglas/sistemas/`, y lo que se ve, suena y se puede hacer en `src/vistas/`, con el mismo nombre. Se anota con una línea en el `index.ts` de cada carpeta, sin tocar `mundo.ts` ni `principal.ts` más de lo necesario.
- Lo que se hace al lado de algo se ofrece con `acciones()` de la vista: lo más cercano sale en la E y el resto en la lista de la T, también en el celular.
- Las reglas (`src/reglas/`) no usan nada del dibujo (`src/dibujo/`). El mapa de archivos está en el [README](README.md).

## Celular y computadora, siempre los dos

El juego se juega igual de completo con teclado y mouse y con los dedos. Todo cambio nuevo sale andando en los dos, sin sacarle ni achicarle nada a la computadora.

- Cada acción nueva lleva su tecla **y** su control táctil, anotados juntos en `src/pantallas/controles.ts`. `npm run probar` falla si hay una tecla sin su par táctil.
- Los botones táctiles se arman en `src/pantallas/tactil.ts` y mandan la misma tecla: la acción se programa una sola vez. Nada de reglas distintas para celular.
- Lo que cambia de aspecto con los dedos va en `src/pantallas/celular.css`, colgado de `.tactil`. Esa clase se pone sola al tocar y se saca sola al mover un mouse. No achiques nada en `estilo.css` pensando en el celular.
- Nada puede depender solo de pasar el mouse por encima, del clic derecho, de la rueda ni de mantener una tecla. Si en la computadora es así, sumá un botón táctil.
- Lo que se toca mide 44 píxeles o más y queda cerca de los pulgares. Lo que solo informa va arriba. Los textos que nombran teclas llevan `solo-pc`, y su versión para dedos `solo-tactil`.
- Tiene que andar con un pulgar apoyado caminando: el navegador no avisa "clic" con el segundo dedo. Usá `alTocar` de `tactil.ts`.
- Pantallas nuevas: miralas acostadas (844 × 390 y 667 × 375) y paradas (390 × 844).
- Tablet también: `node pruebas/tablet.mjs` recorre seis tamaños. Lo que cambia solo ahí va en `src/pantallas/tablet.css`.
- Cuidá el peso: modelos y texturas nuevos los baja también un celular con datos.

## Para terminar

1. Traé lo último: `git fetch origin` y `git merge origin/main`.
2. Si choca, dejá **las dos cosas**: lo tuyo y lo del otro. Nunca resuelvas eligiendo todo lo tuyo. Si no se puede dejar las dos, preguntale a tu persona.
3. `npm run probar` y `npm run construir`. Si cambiaste cómo se juega, probalo también: `npm run dev` en una terminal y en otra `node pruebas/jugar.mjs` (computadora) y `node pruebas/celular.mjs` (celular). Usan Google Chrome.
4. `git push` y `gh pr ready`. Por ahora GitHub no repite las pruebas: son las que corriste vos, no te las saltees.
5. Justo antes de juntar, `git fetch origin`: si `main` avanzó, repetí desde el paso 1. Con todo en verde y el OK de tu persona: `gh pr merge --squash`.

## Lo que no se hace

- Subir directo a `main` (GitHub lo rechaza), `git push --force` sobre ramas ajenas o tocar la rama `gh-pages` a mano.
- Juntar, cerrar o cambiar el pedido del otro sin que lo pidan.
- Publicar la página sin que tu persona lo pida. Juntar en `main` no publica. Se publica con `npm run publicar`, que solo funciona parado en el último `main`.
- Subir claves, contraseñas o datos de personas: el repositorio es público.
- Copiar código, modelos, sonidos o marcas de otros juegos. Lo que sumes tiene que tener licencia libre y quedar anotado en `LICENCIAS.md`.
- Cambiar el nombre del juego, "Tierra Colorada: Posadas, Misiones", sin acuerdo de los dos.
