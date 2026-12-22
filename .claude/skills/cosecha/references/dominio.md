# Las reglas y los catálogos

Para qué sirve este archivo: cuando haya que agregar contenido nuevo —un
minijuego, una cláusula, un trope, un modo de torneo— conviene saber qué existe y
con qué forma, para que encaje en vez de quedar pegado al costado.

## Índice

- [La noche: los seis pasos](#la-noche-los-seis-pasos)
- [La apuesta y el mazo](#la-apuesta-y-el-mazo)
- [Los minijuegos](#los-minijuegos)
- [El Vasallaje](#el-vasallaje)
- [La Supercosecha](#la-supercosecha)
- [Los tropes](#los-tropes)
- [El muro del libro](#el-muro-del-libro)
- [Las fechas de lectura](#las-fechas-de-lectura)
- [Los colores (Read Your Color)](#los-colores-read-your-color)
- [El Wrapped y el cierre del año](#el-wrapped-y-el-cierre-del-año)
- [Las rutas](#las-rutas)

## La noche: los seis pasos

`Flow.STEPS = ['Carga', 'Sorteo', 'Selección', 'Rescate', 'Descarte', 'El juego']`,
en `parts/05-game.js`.

1. **Carga** — cinco libros cada uno (seis con la carta El Sexto Tributo).
2. **Sorteo** — la app decide quién empieza a elegir.
3. **Selección a ciegas** — cada uno elige **tres libros del otro**, en tres rondas
   que muestran un solo dato por vez. Definido en `LAYERS`:
   `sinopsis` → `titulo` → `portada`. El criterio con que entró cada libro se
   guarda en la bitácora `elegidos`, y de ahí sale la estadística de con qué
   criterio se gana.
4. **Rescate** — uno de la bóveda, o ninguno (dos con El Salvavidas). **El que
   rescata se queda el libro esa noche**, aunque lo haya traído el otro. Esta regla
   es la que más veces se contó mal en las estadísticas.
5. **Descarte** — cada uno puede mandar a la bóveda uno de sus propios libros que
   el otro preseleccionó, o dejarlos a todos.
6. **El juego** — un minijuego elimina hasta que queda uno. Si termina en empate,
   se leen los dos: **empate de honor**.

Antes del juego, con los finalistas a la vista, cada uno apuesta **en secreto**
cuál gana. Acertar da una carta.

## La apuesta y el mazo

`DECK` en `parts/04c-cartas.js`. Se juega **una carta por cabeza por cosecha**.

| id | Carta | Poder | Cuándo |
|---|---|---|---|
| `sexto` | El Sexto Tributo | Traés seis libros en vez de cinco | al cargar |
| `salvavidas` | El Salvavidas | Rescatás un segundo caído | en tu rescate |
| `escudo` | El Escudo | Blindás un libro tuyo: no puede ser descartado | en tu rescate |
| `veto` | El Veto | Mandás un finalista del otro a la bóveda | al apostar |
| `amuleto` | El Amuleto | Un finalista tuyo esquiva la mitad de los golpes del azar | al apostar |
| `doble` | Doble o Nada | Si acertás robás dos cartas; si fallás la perdiste | al apostar |

## Los minijuegos

`GAMES` en `parts/06-games.js` (implementaciones repartidas entre `06-games.js`,
`06b-games2.js`, `06d-games3.js` y `06-roulette.js`). Son 24; 8 tienen `wip: true`
y aparecen atenuados.

Cada entrada es `{ id, icon, name, desc, run }`. El `desc` es de una línea, seco y
con humor negro — es la parte que le da el tono a la app, así que si agregás uno,
esa línea importa tanto como el juego.

Andando: `ruleta` `fortuna` `bolillero` `plinko` `carrera` `rusa` `tateti`
`shifumi` `cinchada` `vasitos` `bola8` `cartas` `micro` `espiritismo` `eligeA`
`eligeB`

En obra (`wip: true`): `ascensor` `garra` `luzroja` `papa` `naufragio` `globo`
`ovni` `dardo`

## El Vasallaje

`parts/06c-vasallaje.js`. Torneo de eliminación con los libros de la bóveda; el
que gana sale de la bóveda para siempre.

`VS_NEED = 4` libros por cabeza → cuadro de 8.

| Modo | Cómo se arma el cuadro | Condición |
|---|---|---|
| 01 Los tributos | Cada uno elige sus cuatro a dedo | — |
| 02 El trope sorteado | Sale un trope y el cuadro se arma con los libros que lo tienen | algún trope con ≥ 4 libros |
| 03 A ciegas | Ocho frases (`blindQuote`), ningún título hasta el final | ≥ 8 libros con quote |
| 04 Azar puro | La bóveda escupe ocho | — |
| 05 Gran Vasallaje | 32 o 64 al cuadro, con alegatos | bóveda ≥ 32 |

**En el bombo del modo 02 no giran sólo tropes.** También entran nueve
«entradas de la casa» (`vsEntradas()`, en `06c-vasallaje.js`), que no son
tropes —no se cargan en la ficha ni aparecen en el ADN— y se resuelven contra
otro campo del libro: los tres países (`país`), *Elegido por Uri* y *Elegido por
Maru* (`traidoPor`) y los dos colores de la casa, *Amarillo* y *Morado*
(Read Your Color). Cada una trae su cara y su cartel propios, porque «TU TROPE
ES Argentina» no se entiende. Los colores además llevan `peso`: cuando sale
Amarillo el cuadro se llena sobre todo de Amarillo Inmersivo y cuando sale
Morado de Arquitecto — es prioridad, no filtro (medido: 72% sobre una bóveda
mitad y mitad).

Y entran **Divertido** y **Aburrido** (`VS_ANIMO`): el veredicto sobre cada
libro, pensado uno por uno igual que los colores, no deducido de los tropes. No
se ve en ninguna ficha —ese bombo es el único lugar donde asoma— y como cada
lista pasa los ocho libros, el Vasallaje puede armar un cuadro entero de
divertidos o uno entero de aburridos. Un libro nuevo hay que agregarlo a mano a
una de las dos listas o se queda afuera del sorteo.

**Cuidado con este archivo**: el bracket está hardcodeado a 8 (`startBracket`,
`screenBracket`, `vsCoords`, `wireClicks`, `resolveR1`/`resolveFin`/`checkPhase`
= dos alas de cuatro). Generalizarlo a cualquier potencia de dos es un pendiente
conocido, no un refactor casual. Ver `PENDIENTES.md` en la raíz del repo.

## La Supercosecha

`parts/04g-super.js` (lógica y banco) y `parts/04g2-baulera.js` (la baulera 3D).

Una cosecha donde los libros además tienen que **cumplir** una condición.

- **70 cláusulas** repartidas en 3 dificultades — 18 fáciles, 38 medias, 14
  difíciles (`SUPER_DIF`) — y 7 categorías (`SUPER_CAT`): Título, Portada,
  Autor/a, Formato, Contenido, Origen, Reconocimiento.
- `SUPER_VER` dice cómo se verifica cada una: `a ojo`, `hojeando`, `buscando`.
- **La común**: una sola cláusula que cumplen los diez libros, a la vista de los dos.
- **Las propias**: `propiasPorJugador: 5`, con `mezcla: [1,1,2,2,3]` — dos fáciles,
  dos medias y una difícil. Son secretas; al pasar el teléfono se ocultan
  (`privacidad: 'pasa_el_telefono'`).
- `rerollsPorJugador: 1` — un cambio por noche.
- Las cláusulas de un libro se revelan **cuando ese libro es elegido**, y todo
  queda en la bitácora `clausulas`.

La baulera es HTML/CSS con perspectiva real (`rotateX`, `preserve-3d`,
`translateZ`), con medidas de referencia fijas y una sola escala `--k`. Se
reconstruyó cuatro veces antes de quedar; si hay que tocarla, tocá `--k` y las
medidas, no la estructura.

## Los tropes

Texto libre, separado por comas, en el campo `tropes`. No hay lista cerrada: se
puede escribir cualquiera.

- **Van en castellano, salvo los que Uri prefiere en inglés.** El vocabulario
  original es el de BOTM y viene en inglés; `TROPES_ES` (en `parts/03-core.js`)
  tiene las 175 entradas y `tropesAlCastellano` las aplica dentro de
  `migrateBook`, así que cualquier libro que entre —del archivo, de la nube o de
  un respaldo— se corrige solo. Trece se dejaron a propósito en inglés porque no
  tienen equivalente que suene bien: Buzzy, Coming of age, Marriage issues, LOL,
  Cozy, Murder mystery, Underdog, Mama drama, Whodunit, Puzzle, Cat and mouse,
  Enemies to lovers, Friends to lovers.
- **Cuidado al cambiar una traducción ya publicada.** El club puede tener el
  nombre viejo guardado —y subido a la nube—, y `migrateBook` no lo va a tocar si
  no está como clave. Por eso `TROPES_ES` conserva las 21 traducciones de la
  primera tanda apuntando a su versión corregida: son las que rescatan a esos
  libros. Si volvés a cambiar un nombre, dejá el anterior como clave.
- Toda traducción tiene que ser **idempotente**: traducir dos veces da lo mismo
  que traducir una. Ningún valor puede ser, a su vez, una clave que lleve a otra
  cosa (que el valor sea igual a su clave sí está bien: así funcionan los trece
  que quedaron en inglés).
- **133 dibujos** disponibles (`BOOKMOJI` en `parts/01f-bookmoji.js`), más 165
  alias (`BOOKMOJI_ALIAS`). Si un trope no tiene dibujo propio, se le busca el más
  parecido. Los dibujos siguen atados al nombre inglés: cada nombre en castellano
  entra como alias apuntando al mismo SVG, en el bloque generado al final de
  `scripts/gen-bookmoji.js`. **Traducir un trope sin agregarle el alias le borra
  el dibujo** (cae en el genérico, `literary`).
- El club usa **109 tropes distintos** hoy. Los más cargados: Emotivo (26),
  Triste (23), Oscuro (23), Psicológico (20), Literario (20).
- Hay 29 del vocabulario que todavía nadie usó (tropes de romance, décadas, series).
- Tres tropes comparten icono con otro y les falta dibujo propio:
  **Atmosférico** (usa creepy), **Identidad** (usa cerebral), **Satírico** (usa
  snarky). Pendiente conocido.
- Los dibujos se generan con `scripts/gen-bookmoji.js`.

## El muro del libro

Las notas que cada uno escribe mientras lee (`04k-notas.js`).

- **Se ven borroneadas hasta que se termina el libro.** Las del otro están en el
  corcho —con su fecha, su tipo y su firma— pero el texto va con `blur`. No se
  esconden: sabés que escribió, no qué. `libroTerminado(b)` abre la llave: hay
  fecha de `fin`, o ya puntuaron. La ceremonia final escribe las dos cosas.
  El texto viaja igual al dispositivo (tiene que viajar, o no habría sincronía),
  así que es un candado de buena fe entre dos personas, no una caja fuerte.
- **Al guardar, escribí SIEMPRE en el libro de `State`, buscándolo por id.** El
  libro que tiene la ficha en la mano puede ser una copia, y `aplicarRemoto`
  reemplaza `State.read`/`State.vault` por objetos nuevos cada vez que baja algo
  de la nube: un `b` de antes queda huérfano y lo que le escribas no se guarda
  ni se sube. Eso es `libroDelClub(b)` en `04k-notas.js`, y es el mismo problema
  que resuelve `syncBook` en `04-screens.js`.
- **Quién sos vive en el dispositivo**, no en el club: `cosecha:yo`. La app es
  de dos personas pero el teléfono es de una, y una nota sin autor no sirve.
- **No son una bitácora, y es a propósito.** El texto de una nota es libre y
  `·` y `|` son los delimitadores de la bitácora: la primera cita con un guion
  largo partía el registro. Van en el campo `muro` como JSON de una línea.
  Cuidado con el campo `nota` (singular), que es otra cosa y tiene el alias
  `notas` de toda la vida.
- Cinco tipos: Cita, Reflexión, Personajes, Frase favorita y Spoiler — el
  spoiler llega borroneado y se lee tocándolo. Seis colores de papel y una
  referencia opcional (página, capítulo o %).

## Las fechas de lectura

`inicio` y `fin`, con día. Se sellan solas: `inicio` cuando el libro gana la
noche (donde se escribe `readDate`, en `06-roulette.js` y `06c-vasallaje.js`) y
`fin` en la ceremonia final. `readDate` sigue guardando sólo el mes y
`diasLectura` el total: ninguno de los dos dice qué día se arrancó.

## Los colores (Read Your Color)

`parts/04h-color.js`. Basado en el sistema de Stephen Rees: dos ejes cruzados,
corazón ↔ mente y raíces ↔ alas. Seis casas, cada una con **dos tendencias** hacia
sus vecinas. Taxonomía cerrada: 6 × 2 = 12.

| Casa | Eje | Tendencias |
|---|---|---|
| rojo | puro corazón | `rojo-epico` (→naranja) · `rojo-arraigado` (→amarillo) |
| naranja | corazón · alas | `naranja-apasionado` (→rojo) · `naranja-experimental` (→morado) |
| amarillo | corazón · raíces | `amarillo-inmersivo` (→rojo) · `amarillo-analitico` (→verde) |
| verde | mente · raíces | `verde-aplicado` (→amarillo) · `verde-reflexivo` (→azul) |
| azul | pura mente | `azul-ferviente` (→morado) · `azul-contemplativo` (→verde) |
| morado | mente · alas | `morado-alquimista` (→naranja) · `morado-arquitecto` (→azul) |

Las personas: `COLOR_PERSONAS = { uri: 'naranja-apasionado', maru: 'morado-arquitecto' }`.

**El color no se deduce de los tropes.** Los 52 libros están asignados a mano, uno
por uno, con su justificación escrita. Si entran libros nuevos hay que asignarlos a
mano también — no inventes una heurística automática, ya se probó y no representa
lo que el libro hace.

Con eso, las estadísticas recomiendan cuatro libros de la bóveda por persona,
ordenados por cercanía a su color (`COLOR_SIEMBRA_V = 4`).

## El Wrapped y el cierre del año

**El motor de ordenar** (`parts/04i-sorter.js`): merge sort con empates. Muestra
dos libros por vez; cuatro respuestas —gana este, gana el otro, me gustan los dos
(empatan en el mismo puesto), sin opinión— más deshacer. Lo usan el ranking del
Wrapped y **«Las ganas»** (de la bóveda, ¿cuál leerías primero?: primero se marcan
los candidatos y después se pregunta sólo entre esos, o serían 200 preguntas).

**El tablero del año** (`parts/04j-anio.js`, `#/wrapped/<año>`): los números del
año en una pantalla, derivados de las bitácoras. Es para consultar.

**El Wrapped** (`parts/04l-wrapped-historia.js`, `#/wrapped/<año>/ver`): el año
contado placa por placa, a pantalla completa. Arranca con las fotos del año y un
redoble de premiación, sigue con los números y termina cerrando el año:

1. **El ranking**, de a dos libros. Lo hace uno, y al mandarlo **el teléfono pasa
   de mano**: no se sigue hasta que están los dos. Cada ranking se guarda en
   `State.sorter[año].final[a|b]`, que ya viaja por la nube.
2. **El promedio** de los dos rankings es el ranking del club. Al verlo se escribe
   la bitácora `podio` en cada libro (Oro/Plata/Bronce + puesto).
3. **El premio**: gana el año aquel de quien se leyeron más libros (si empatan,
   desempata el promedio de estrellas de lo que trajo cada uno). Caen todas las
   tapas de la bóveda, una por una, y el que ganó elige con qué libro arranca el
   año siguiente → bitácora `aperturas`.
4. **La memoria** (`State.memoria[año]`, en `parts/04d-resumen.js`): una foto
   congelada de cómo estaba el club. Un año con memoria es un año cerrado.

⚠️ **El año ya no se cierra a mano.** Hasta diciembre de 2026 había una ceremonia
de cuatro premios votados (`screenResumenEvento`, "Cerrar el año y dar los
premios"): se eliminó, la reemplazó el Wrapped. `aniosCerrados()` sigue existiendo
pero ahora lee sólo `State.memoria`: los `premios` viejos de la metadata ya no
cuentan ni se muestran en ningún lado. La comparación entre años aparece recién con dos años cerrados.

⚠️ **Todo lo del Wrapped se filtra por año** (`wfDelAnio`). Un libro pertenece al
año de su victoria o de su lectura. Sin eso, abrir el Wrapped de 2026 en 2027 lo
llenaba de libros nuevos y le cambiaba el ranking a un año ya cerrado.

⚠️ **Quién gana el año es el marcador del club, no una cuenta nueva**: goles
(libros propios que se leyeron) + asistencias (el que lo rescató de la bóveda y
después ganó), igual que `S.marcador` en `06e-stats.js`. Si el Wrapped contara
distinto del tablero habría dos verdades. Empate: desempata el promedio de
estrellas de lo que trajo cada uno.

🍅 **Los tomates**: el último del podio queda marcado como «El peor <año>» en la
bitácora `podio`, y desde su ficha (y desde una placa del Wrapped) se le pueden
tirar tomates — `abrirTomates(libro)` y `tomatazo(caja, x, y)` en
`04l-wrapped-historia.js`. No se guardan: es para descargarse.

⚠️ **Las placas de montón se miran en dos tiempos** (`wfRevelar`, `wfGrilla` con
función de marca). Primero se ven todas las tapas encendidas —el dato grande—,
y a los ~3 segundos se apaga lo que no cuenta y llega el remate: "12 portadas
tienen animales… solo dos, aves". Por eso la clase `marca`/`baja` viaja en
`data-m` y no se aplica al pintar, y el remate se escribe con `wfRemate()`, que
nace invisible. Si agregás una placa así, usá esas dos funciones o el remate no
aparece nunca.

⚠️ **Las placas escritas a mano** (`WF_NOTAS`, por año) dicen qué hay dibujado en
cada portada y los conteos de palabras. Un año sin notas no tiene placas: lo que
no se puede calcular, se escribe.

## Las rutas

`parts/06f-ruta.js`. Router de hash — se eligió hash y no path porque GitHub Pages
no reescribe URLs del lado del servidor.

`#/` · `#/boveda` · `#/historia` · `#/jornada/<slug>` · `#/libro/<slug>` ·
`#/wrapped/<año>` · `#/wrapped/<año>/ver` · `#/ganas` · `#/cosecha` · `#/seed` · `#/halloween`

Los libros se identifican por **slug del título, no por id interno**: los ids
cambian cuando se vuelve a subir el club, y un link con id se rompía solo.

Los hashes viejos (`#vault`, `#sorter`, `#wrapped`) siguen mapeando; `#/sorter` lleva a la bóveda.

**Guarda del ritual**: el botón de atrás durante una cosecha no navega, llama a
`confirmAbort()`. Si agregás pantallas dentro del ritual, respetá eso o se puede
perder una noche a medio jugar.
