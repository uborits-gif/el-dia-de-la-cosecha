/* ============================================================
   🗄 LA MEMORIA DEL AÑO — cómo estaba el club cuando se cerró

   Hasta diciembre de 2026 esto era otra cosa: una ceremonia de cuatro premios
   votados a mano ("Libro del Año", "El Descubrimiento", "La Decepción", "El Más
   Discutido") que había que correr a propósito para cerrar el año. La reemplazó
   el Wrapped (04l-wrapped-historia.js), que cuenta el año entero, arma el
   ranking de los dos y reparte el premio. El año ya no se cierra apretando un
   botón: se cierra solo, cuando el Wrapped llega al final.

   Lo que queda acá es la memoria: una foto congelada de cómo estaba el club en
   ese año. Sirve para dos cosas — que el Wrapped viejo siga diciendo lo mismo
   dentro de tres años, y que el del año que viene pueda comparar.

   Vive en `State.memoria` ({ '2026': {…} }), viaja por la nube con el resto del
   club y la escribe el Wrapped. Un año con memoria es un año cerrado.
   ============================================================ */

/* ---------- el cajón ---------- */
const MEMORIA_KEY = 'cosecha:memoria';
function memoriaTodos(){
  if(!State.memoria || typeof State.memoria !== 'object') State.memoria = {};
  return State.memoria;
}
const memoriaDe = y => memoriaTodos()[String(y)] || null;
async function persistMemoria(){
  const raw = JSON.stringify(memoriaTodos());
  if(HAS_STORAGE){ try{ await window.storage.set(MEMORIA_KEY, raw); }catch(e){} }
  try{ localStorage.setItem(MEMORIA_KEY, raw); }catch(e){}
  if(typeof onLocalChange === 'function') onLocalChange();   // ☁️ el año cerrado también viaja
}
async function loadMemoria(){
  let raw = null;
  if(HAS_STORAGE){ try{ const r = await window.storage.get(MEMORIA_KEY); if(r && r.value) raw = r.value; }catch(e){} }
  if(!raw){ try{ raw = localStorage.getItem(MEMORIA_KEY); }catch(e){} }
  try{ State.memoria = raw ? (JSON.parse(raw) || {}) : {}; }catch(e){ State.memoria = {}; }
}

/* un año está cerrado cuando el Wrapped dejó su memoria, y sólo entonces.
   Los `premios` viejos de la metadata ya no cuentan: eran de la ceremonia que
   se eliminó y daban por cerrado un año que nadie cerró. */
const aniosCerrados = () => Object.keys(memoriaTodos()).sort();

/* El bloque que pintaba esto en el home se eliminó el 22 dic 2026: un año
   cerrado se mira en su tablero (#/wrapped/<año>) y en el Wrapped. Acá quedó
   sólo la memoria, que es el dato. */
