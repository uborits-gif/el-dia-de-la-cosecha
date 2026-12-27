---
name: cosecha
description: Conocimiento operativo de "El Día de la Cosecha", la app de una sola página del club de lectura de Uri y Maru — cómo se ensambla desde parts/ con node build.js, el modelo de bitácora de la metadata de los libros, las convenciones de código y las trampas que ya costaron horas. Usá esta skill SIEMPRE que toques este repo o que aparezca cualquiera de estas palabras — parts/, build.js, la bóveda, la cosecha, el vasallaje, la supercosecha, la baulera, los tropes, el sorter, el wrapped, las cláusulas, los colores de lectura, el look, la bitácora — incluso si el pedido parece un ajuste chico de CSS o de copy, porque casi todos los cambios chicos de esta app chocan con alguna de las trampas documentadas acá.
---

# El Día de la Cosecha

App de una sola página para un club de lectura de **dos personas**. No hay backend
propio: el estado vive en el dispositivo y se sincroniza por Firestore.

Antes de tocar nada, dos datos que se usan todo el tiempo:

- **Nunca asumas quién es `a` y quién es `b`.** El valor por defecto en el código
  es `{ a:'Maru', b:'Uri' }`, pero `State.players` se carga del club y en el club
  real está al revés: **`a` es Uri**. Todo lo que dependa de una persona tiene que
  resolverse por **nombre** (`State.players[w]`), nunca por la casilla. Ya pasó:
  los colores de lectura se guardaban en `cosecha:color-a` / `-b` y cada uno
  aparecía en las estadísticas con el color del otro.
- **Nada se borra.** Un libro que pierde va a la bóveda, no a la basura, y todo lo
  que le pasa queda anotado. De ese principio cuelga el modelo de datos entero.

## Cómo se construye

El repo **no se edita en `index.html`** — ese archivo es generado. Se edita en
`parts/` y se ensambla:

```bash
node build.js
```

`build.js` concatena los fragmentos de `parts/` en un orden fijo definido adentro
del script e inyecta las fuentes embebidas. El `index.html` resultante pesa ~6 MB
y es autosuficiente: se abre con doble click y anda.

Correr `node build.js` **también sirve de chequeo de sintaxis**: si un fragmento
tiene un error de JS, el build falla ahí y no en el navegador. Corrélo siempre
después de editar, aunque el cambio parezca trivial.

Hay un workflow de GitHub Actions que regenera `index.html` en cada push a
`parts/` o `build.js`, así que el HTML del repo nunca queda viejo. Igual conviene
buildear local antes de pushear, por el chequeo de sintaxis.

**Deploy:** repo `uborits-gif/el-dia-de-la-cosecha` en GitHub Pages →
https://uborits-gif.github.io/el-dia-de-la-cosecha/ · A veces la cola de Pages está
lenta; después del deploy hace falta Ctrl+F5.

## El mapa de parts/

El orden del array en `build.js` es el orden de carga. Los primeros archivos son
datos gigantes embebidos (base64, música, emojis, los dibujos de tropes) — no hace
falta abrirlos casi nunca.

| Fragmento | Qué vive ahí |
|---|---|
| `01-head.html` | **Todo el CSS de la app.** Cualquier estilo nuevo va acá. |
| `01b-b64` `01c-music` `01d-emo` `01e-sesion` `01f-bookmoji` | Datos embebidos: imágenes, audio, emojis, la sesión de espiritismo y los 133 dibujos de tropes. |
| `03-core.js` | `State`, `META_FIELDS`, `parseBooks`, `serializeBook`, `migrateBook` y los helpers de bitácora (`evPush`, `evList`). **El corazón.** |
| `04-screens.js` | Home, bóveda, la ficha del libro (`showPlacard`). |
| `04c-cartas.js` | La apuesta y el mazo de 6 cartas. |
| `04d-resumen.js` | La memoria del año: `State.memoria` y qué años están cerrados. Ya no pinta nada. |
| `04e-sync.js` | Firestore: `onSnapshot`, `aplicarRemoto`, `syncPush`, `firmaDelClub()`. |
| `04g-super.js` `04g2-baulera.js` | La Supercosecha: 70 cláusulas y la baulera 3D de 3 cajones. |
| `04h-color.js` | Read Your Color: 6 casas × 2 tendencias, asignadas a mano libro por libro. |
| `04i-sorter.js` | El motor de ordenar (merge sort con empates) y «Las ganas», el sorter de la bóveda. |
| `04j-anio.js` | El tablero del año. |
| `04l-wrapped-historia.js` | El Wrapped: las placas, el ranking de los dos, el podio y el premio del año. |
| `04k-notas.js` | El muro del libro: las notas de cada uno, tapadas hasta que se termina. |
| `05-game.js` | El ritual: `Flow.STEPS`, la selección a ciegas (`LAYERS`), rescate y descarte. |
| `06-games.js` `06b` `06d` `06-roulette` | Los 24 minijuegos. |
| `06c-vasallaje.js` | El torneo de bóveda, 5 modos. El archivo más grande y más enredado. |
| `06e-stats.js` | Todas las estadísticas y la línea de tiempo. |
| `06f-ruta.js` | El router de hash. |
| `06g-look.js` | El filtro global de color. |

## El modelo de datos: la bitácora

Esta es **la decisión de diseño que hay que entender antes de tocar la metadata**.

Los hechos que pueden repetirse no son casillas, son bitácoras. Un libro puede
rescatarse veintinueve veces y las veintinueve tienen que quedar escritas.
Guardarlo como `rescatadoPor: "Uri"` pierde veintiocho.

Cada bitácora es un string. Los eventos se separan con ` | ` y los campos de cada
evento con ` · `:

```
cosechas: 10 jul 2026 · Casa de Uri | 21 ago 2026 · Casa de Maru
victorias: 29 jul 2026 · Vasallaje (azar puro)
```

Consecuencias prácticas:

- **`·` y `|` son delimitadores.** Todo texto que venga del usuario —un lugar, un
  nombre, un motivo— tiene que sanitizarse antes de entrar a un evento, o parte el
  registro. Si agregás un campo nuevo, sanitizá.
- **Los campos viejos están marcados `legacy: true`**: se leen para migrar y no se
  vuelven a escribir. No los revivas.
- **Las estadísticas no tienen tabla propia.** Todo se deriva de las bitácoras de
  los libros. Si un número sale mal, el bug casi siempre está en cómo se *cuenta*,
  no en cómo se guardó.
- **`construirHistoria()` es la única fuente de verdad** para contar jornadas y
  participaciones. Ya pasó dos veces que dos partes de la app contaran distinto
  (10 libros contra 12) porque cada una tenía su propio conteo. Si necesitás un
  número del historial, sacalo de ahí; no escribas un contador nuevo.

### Tres estados que se derivan de bitácoras, no de casillas

Ninguno de los tres tiene un booleano guardado: los tres se cuentan al vuelo
desde sus bitácoras. Así el estado nunca puede contradecir a la historia, y
deshacer un paso es borrar un evento.

- **Liberado** (`estaLiberado`, en `03-core.js`) — `liberaciones` contra
  `regresos`: si hubo más liberaciones que regresos, el libro está en libertad.
  Sigue en `State.vault` y se ve en la biblioteca del inicio, apagado y con una
  chapita 🕊, pero sale de todo lo que lo pondría a jugar. Para eso está
  **`bovedaEnJuego()`**: el rescate, los cinco modos del vasallaje, los
  desbloqueos de 32/64 y Las ganas piden la bóveda por ahí y no por
  `State.vault`. **Si agregás algo que sortee o enfrente libros de la bóveda,
  usá `bovedaEnJuego()`.**
- **Terminado o no** — el botón "Terminamos el libro" de la ficha carga `fin`,
  y **es la única forma en que el club dice que terminó un libro: si `fin` está
  vacío, no lo terminaron.** No hay que preguntarlo ni deducirlo de otra cosa.
  🚨 Tampoco hay que *mostrarlo*: no inventes chapas, avisos ni preguntas sobre
  libros sin terminar — ya se probó y no van. Es una regla del dominio para
  leer bien los datos, no una función de la app. Ojo además con los ocho
  primeros libros del club: son anteriores al botón y no tienen ni `inicio` ni
  `fin`, así que ahí la ausencia no dice nada.
- **El lugar de la cosecha es de la NOCHE, no del libro.** Todos los que
  estuvieron sobre la mesa esa jornada se cosecharon en la misma casa, así que
  el campo `quien` de cada evento de `cosechas` tiene que coincidir entre
  todos los libros de esa fecha. `migrarLugaresDeCosecha()` completa los que
  faltan a partir de una tabla indexada **por el libro que ganó esa noche**
  (`LUGARES_POR_GANADOR`), porque así es como se acuerdan: "Carrie fue en casa
  de Uri". Es idempotente, nunca pisa un lugar ya cargado, y un libro sin
  victoria se ignora aunque esté en la tabla: no identifica ninguna jornada.

El detalle completo —todos los campos, sus alias, el formato del archivo de carga—
está en `references/metadata.md`. Leelo antes de agregar o cambiar un campo de
`META_FIELDS`.

## Convenciones de código

El código está escrito para que se lea como lo hablan. Seguir esto importa tanto
como que funcione, porque son dos personas que vuelven a abrir el proyecto meses
después.

- **Todo en español rioplatense**: nombres de funciones (`construirHistoria`,
  `aplicarRemoto`, `firmaDelClub`), variables, comentarios y copy de la interfaz.
  Conviven con nombres en inglés heredados (`State`, `screenHome`, `showPlacard`);
  no los renombres masivamente, pero lo nuevo va en español.
- **Los comentarios explican el porqué, no el qué.** El estilo de la casa es un
  bloque arriba de cada sección contando la decisión de diseño y qué se rompió
  antes. Cuando arregles un bug sutil, dejá el comentario que explica la trampa —
  ese es el formato que ya usa el repo.
- **El copy es seco y con humor negro**, en la voz del club: "Click. Click. BANG.",
  "El que se mueve, no vuelve.", "La ficha rebota. El libro paga." Si escribís
  texto nuevo de interfaz tiene que sonar así, no a producto corporativo.
- **Emojis como marcadores** en los comentarios de cabecera (🎨 ⚡ 🧭 ☁️).

## Trampas conocidas

**Una copia local escribe en el club de verdad.** La config de Firebase está
embebida en el archivo, así que cualquier copia servida en `localhost` se
conectaba al mismo documento `club/main` y le cambiaba los libros y las cartas al
club real, propagándose a los dos teléfonos. Ya pasó: una tanda de pruebas dejó
cartas que nadie ganó. Desde el 2 oct 2026 hay un candado (`SYNC_LOCAL`, en
`04e-sync.js`): servido desde localhost no sincroniza y el cartel del home lo
dice. **Si alguna vez probás fuera de localhost —file://, un túnel, otro host—
volvés a estar escribiendo en el club.**

Cada una de estas ya costó una sesión entera. Leelas antes, no después.

**`filter` en un ancestro rompe `position: fixed`.** Un elemento con `filter` crea
un contexto de contención: sus descendientes `fixed` pasan a comportarse como
`absolute`. Por eso el look (`06g-look.js`) **no** se aplica a `<html>` ni a
`<body>` sino a una lista corta de contenedores, y por eso los overlays a pantalla
completa cuelgan de `body`, fuera de `#app`. Si agregás un overlay fijo, fijate de
qué cuelga.

**`String.replace` interpreta `$` en el reemplazo.** Un `$&` en el string de
reemplazo se expande al match completo y convierte silenciosamente una cadena en
otra, matando handlers sin tirar error. Cuando hagas reemplazos programáticos
sobre código, usá una **función** de reemplazo: `s.replace(a, () => b)`, nunca
`s.replace(a, b)`.

**El navegador de la vista previa no compone cuadros si el panel está oculto.**
Las capturas se cuelgan con timeout, y `requestAnimationFrame` y la Web Animations
API se congelan — una animación que espera `.finished` nunca resuelve. Por eso el
código de la baulera tiene `_cabEsperar()` con timeout de guarda. Para verificar
sin capturas, medí con `javascript_tool` (`getBoundingClientRect`,
`getComputedStyle`); eso funciona igual.

**Verificar con números no alcanza.** Varias veces los chequeos numéricos pasaron
mientras la pantalla se veía rota. Si el cambio es visual, miralo.

**`App.show` no limpia los ids viejos**, así que un `$('#loQueSea')` puede
encontrar el elemento de una pantalla anterior. Si un selector devuelve algo
inesperado, sospechá de esto primero.

**Los torneos de prueba ensucian el estado real.** Jugar un vasallaje de prueba
escribe en `State.duelos` y en localStorage, y esa basura después aparece en las
estadísticas — ya hubo que escribir una migración de limpieza. Probá en modo demo.

## Cómo verificar un cambio

1. `node build.js` — falla si hay error de sintaxis.
2. Abrir la app y mirar la consola: tiene que estar limpia.
3. Si el cambio es visual, **mirarlo**, en desktop y en mobile. La versión mobile
   no es opcional: el club juega desde el teléfono.
4. Si tocaste conteos o historial, comparar contra `construirHistoria()`.

## Dónde seguir

- `references/metadata.md` — el formato del archivo de libros, `META_FIELDS` campo
  por campo y cómo funcionan las bitácoras por dentro.
- `references/dominio.md` — las reglas del juego completas y los catálogos: los 6
  pasos, los 24 minijuegos, las 6 cartas, los 5 modos de vasallaje, las 70
  cláusulas, los tropes y los colores. Consultalo cuando tengas que agregar
  contenido nuevo y quieras que encaje con lo que ya existe.
