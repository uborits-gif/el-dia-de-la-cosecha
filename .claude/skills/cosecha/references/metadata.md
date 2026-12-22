# La metadata de un libro

Todo lo que sabe la app sobre un libro está en un objeto plano cuyos campos los
define `META_FIELDS`, en `parts/03-core.js`. Ese array es la única fuente: maneja
la ficha, el parseo del archivo de carga, la serialización y la migración. Agregar
un campo es agregar una entrada ahí — no hay que tocar nada más.

## Índice

- [El formato del archivo de carga](#el-formato-del-archivo-de-carga)
- [Las banderas de META_FIELDS](#las-banderas-de-meta_fields)
- [Los campos del historial (bitácoras)](#los-campos-del-historial-bitácoras)
- [Los campos de la ficha técnica](#los-campos-de-la-ficha-técnica)
- [Los campos legacy](#los-campos-legacy)
- [Cómo funcionan las bitácoras por dentro](#cómo-funcionan-las-bitácoras-por-dentro)
- [Agregar un campo nuevo](#agregar-un-campo-nuevo)

## El formato del archivo de carga

Los libros se cargan pegando texto plano; lo parsea `parseBooks(text)`.

- Los libros se separan con una línea de **tres o más guiones** (`---`).
- Cada línea es `Clave: valor`.
- Las claves reconocidas son `titulo`, `portada`, `sinopsis`, `leido` (que va a
  `readDate`) más el `file` y todos los `aliases` de cada entrada de
  `META_FIELDS`. El matcheo ignora mayúsculas y acentos.
- Una línea **sin clave conocida continúa el campo anterior**. Eso permite
  sinopsis de varios renglones sin repetir la clave.
- Un bloque sin `titulo`, `portada` ni `sinopsis` se descarta.
- Cada libro parseado pasa por `migrateBook()`, que convierte los campos legacy a
  bitácoras.

Ejemplo:

```
Título: Distancia de rescate
Portada: https://ejemplo/distancia.jpg
Sinopsis: Una mujer agoniza en una sala rural y un chico que no
es su hijo la interroga. La forma rara es el terror.
Autor: Samanta Schweblin
Año: 2014
Tropes: Rural, Perturbador, Lectura rápida, Realismo mágico
---
Título: El siguiente
```

## Las banderas de META_FIELDS

| Bandera | Qué hace |
|---|---|
| `key` | El nombre del campo en el objeto del libro. |
| `file` | Cómo se escribe la clave en el archivo de carga. |
| `aliases` | Otras formas aceptadas al parsear (con y sin acento, sinónimos). |
| `label` | Cómo se muestra en la ficha. |
| `sec` | `'club'` (historial) o `'tec'` (ficha técnica). Define en qué bloque de la ficha aparece. |
| `auto` | Lo escribe la app durante el ritual; no se edita a mano. |
| `log` | **Es una bitácora**: varios eventos en un string. |
| `ev` | La etiqueta del tercer campo de cada evento (el "extra"). |
| `num` | Es numérico. |
| `suffix` | Sufijo al mostrarlo (por ejemplo `' días'`). |
| `hidden` | No se muestra en la ficha, pero se guarda y se parsea. |
| `legacy` | Se lee para migrar y **no se vuelve a escribir**. |

## Los campos del historial (bitácoras)

`sec: 'club'`. Casi todos son `auto` — los escribe el ritual.

| key | file | label | log | ev (el extra) |
|---|---|---|---|---|
| `traidoPor` | `traido por` | Lo trajo | — | (alias: `trajo`, `libro de`) |
| `cosechas` | `cosechas` | Cosechas jugadas | sí | `lugar` |
| `elegidos` | `elegidos` | Lo eligieron | sí | `criterio` |
| `rescates` | `rescates` | Rescates | sí | `quién` |
| `descartes` | `descartes` | Descartes | sí | `quién` |
| `victorias` | `victorias` | Victorias | sí | `método` |
| `anulaciones` | `anulaciones` | Anulaciones | sí | `motivo` |
| `puestos` | `puestos` | Puestos | sí | `torneo` |
| `premios` | `premios` | Premios | sí | `premio` | ← ya no se usa: era de la ceremonia eliminada. Se lee, no se escribe ni se muestra. |
| `podio` | `podio` | Podio del año | sí | `puesto` |
| `aperturas` | `aperturas` | Abre el año | sí | `año` |
| `clausulas` | `clausulas` | Cláusulas | sí | `común` |
| `puntajes` | `puntajes` | Puntajes | — | — |
| `diasLectura` | `dias de lectura` | Leído en | — | numérico, sufijo ` días` |
| `encuentros` | `encuentros` | Encuentros | — | numérico |
| `nota` | `nota` | Nota del club | — | — |
| `color` | `color` | Color | — | ver `parts/04h-color.js` |

`clausulas` tiene forma propia: `fecha · cláusula común · cláusula del libro`.

`podio` y `aperturas` las escribe el Wrapped al cerrar el año:
`21 dic 2026 · Oro 2026 · 1º de 10` y `21 dic 2026 · Maru · abre 2027 (premio del
Wrapped 2026)`. **El podio va aparte de `premios` a propósito**: `aniosCerrados()`
daba por cerrado cualquier año que apareciera en `premios`, y eso le trababa cosas
a un año recién empezado.

## Los campos de la ficha técnica

`sec: 'tec'`. Estos se cargan a mano.

| key | file | aliases | notas |
|---|---|---|---|
| `autor` | `autor` | `autora`, `autores` | |
| `anio` | `año` | | numérico |
| `genero` | `género` | | |
| `paginas` | `páginas` | | numérico |
| `pais` | `país` | | |
| `idioma` | `idioma` | | |
| `tropes` | `tropes` | `tropos`, `cliches`, `clichés`, `tags` | separados por coma, `hidden` |
| `autorGenero` | `autor genero` | | `hidden` |
| `blindQuote` | `blind quote` | `quote`, `frase ciega` | `hidden`, se usa en el Vasallaje a ciegas |
| `link` | `link` | `url` | `hidden` |
| `spineColor` | `lomo color` | | pisa el color detectado de la portada |
| `spineInk` | `lomo tinta` | | |
| `spineFont` | `lomo fuente` | | |

## Los campos legacy

Se leen para migrar y no se vuelven a escribir nunca. Existen porque el modelo
viejo guardaba cada hecho como una casilla única, que es justamente lo que la
bitácora vino a arreglar. **No los revivas**: si necesitás ese dato, sacalo de la
bitácora correspondiente.

`cosechadoEn` · `lugar` · `rescatadoPor` · `rescatadoEl` · `descartadoPor` ·
`descartadoEl` · `elegidoPor` · `ganadoEl` · `metodo` · `empate` · `anulado` ·
`vasallajes`

## Cómo funcionan las bitácoras por dentro

Un campo con `log: true` guarda varios eventos en un solo string:

```
fecha · quién · extra | fecha · quién · extra
```

- `EV_SEP` es ` | ` — separa eventos.
- `EV_DOT` es ` · ` — separa los campos de un evento.

Los helpers están en `parts/03-core.js`:

- `evPush(book, campo, { quien, extra })` agrega un evento con la fecha de hoy.
- `evList(book, campo)` devuelve los eventos parseados.

**Sanitizar es obligatorio.** Si el texto que entra a un evento contiene `·` o
`|`, el registro se parte y el libro queda con historial corrupto. Los lugares y
los nombres los escribe una persona, así que siempre pasan por sanitización antes
de entrar. Cuando agregues una bitácora nueva, no te olvides de esto — el bug no
se nota hasta que alguien escribe un nombre con una barra.

## Agregar un campo nuevo

1. Agregar la entrada en `META_FIELDS` con `key`, `file`, `aliases`, `label` y
   `sec`. Con eso solo ya se parsea, se serializa, se migra y aparece en la ficha.
2. Si el hecho **puede repetirse**, hacelo bitácora (`log: true`, `auto: true`, y
   un `ev` que describa el extra). Si es un dato único y estable, campo normal.
   En la duda, bitácora: convertir un campo en bitácora después es una migración,
   al revés es gratis.
3. Si lo escribe el ritual, llamá a `evPush` desde donde ocurre el hecho, no
   desde donde se muestra.
4. Sanitizá todo texto de usuario que entre al evento.
5. `node build.js` y probar la carga de un libro que use el campo.
