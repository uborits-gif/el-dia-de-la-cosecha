
/* ============================================================
   EL DÍA DE LA COSECHA v2 — núcleo
   ============================================================ */

/* ============================================================
   EMOJIS iOS — el sistema los dibuja con la fuente del SO (en Windows
   salen chatos). Acá cada emoji que usamos se cambia por su PNG de iOS.
   Un MutationObserver los pinta también en todo lo que se crea después.
   ============================================================ */
const EMO_MAP = (()=>{
  const m = new Map();
  Object.entries(typeof EMO_IMG !== 'undefined' ? EMO_IMG : {}).forEach(([cp, b64])=>{
    m.set(String.fromCodePoint(...cp.split('-').map(h=>parseInt(h,16))), b64);
  });
  return m;
})();
const VS16 = '️';
const emoKey = s => [...s].filter(c=>c!==VS16).join('');
const EMO_RE = (()=>{
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const chars = [...EMO_MAP.keys()].sort((a,b)=>b.length - a.length);   // los largos primero
  if(!chars.length) return null;
  return new RegExp('(?:' + chars.map(c=>esc(c) + VS16 + '?').join('|') + ')', 'gu');
})();
const EMO_SKIP = { SCRIPT:1, STYLE:1, TEXTAREA:1, TITLE:1, CANVAS:1, INPUT:1, OPTION:1 };

function emoImg(ch){
  const img = document.createElement('img');
  img.className = 'emo';
  img.src = 'data:image/webp;base64,' + EMO_MAP.get(emoKey(ch));
  img.alt = ch;                 // el emoji sigue existiendo para copiar/pegar y accesibilidad
  img.draggable = false;
  return img;
}
function emojifyText(node){
  const txt = node.nodeValue;
  if(!txt || txt.length > 4000) return;
  EMO_RE.lastIndex = 0;
  if(!EMO_RE.test(txt)) return;
  EMO_RE.lastIndex = 0;
  const frag = document.createDocumentFragment();
  let last = 0, m;
  while((m = EMO_RE.exec(txt))){
    if(m.index > last) frag.appendChild(document.createTextNode(txt.slice(last, m.index)));
    frag.appendChild(emoImg(m[0]));
    last = m.index + m[0].length;
  }
  if(last < txt.length) frag.appendChild(document.createTextNode(txt.slice(last)));
  if(node.parentNode) node.parentNode.replaceChild(frag, node);
}
function emojify(root){
  if(!EMO_RE || !root) return;
  if(root.nodeType === 3) return emojifyText(root);
  if(root.nodeType !== 1) return;
  if(EMO_SKIP[root.nodeName]) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: n => (n.parentNode && EMO_SKIP[n.parentNode.nodeName])
      ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
  });
  const nodes = [];
  while(walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach(emojifyText);
}
/* todo lo que aparezca de acá en más también se emojifica */
function startEmoji(){
  if(!EMO_RE) return;
  // los emojis que viven en un ::after de CSS no los ve el observer: van por variable
  const spark = EMO_MAP.get('✨');
  if(spark) document.documentElement.style.setProperty('--emo-spark', `url(data:image/webp;base64,${spark})`);
  emojify(document.body);
  new MutationObserver(muts=>{
    for(const mu of muts) for(const n of mu.addedNodes) emojify(n);
  }).observe(document.body, { childList:true, subtree:true });
}

/* ---------- estado global ---------- */
const State = {
  players: { a: 'Maru', b: 'Uri' },
  booksA: [],
  booksB: [],
  vault: [],     // caídos de cosechas anteriores  {id,titulo,portada,sinopsis,rescates}
  read: [],      // estante de honor
  fotos: [],     // recuerdos del club  {id,src,fecha,lugar,libro,pie}
  starter: null,
  picks: { a: null, b: null },
  finalists: [],
  duelos: [],    // duelos de final del Vasallaje (para las estadísticas)
  sorter: {},    // rankings del cierre de año  { '2026': { a:{…}, b:{…} } }
};

const PLAYER_COLOR = { a:'var(--pa)', b:'var(--pb)' };
const PLAYER_RGB   = { a:'201,248,57', b:'124,212,255' };

/* ✏️ Los íconos de los botones de la ficha, dibujados.
   Antes eran caracteres de texto (✕ ‹ › ⌄): cada sistema los dibuja con otro
   grosor y otra altura, así que los cuatro botones nunca quedaban parejos.
   Trazo de 2, puntas redondeadas, todos en la misma caja de 24. */
const _ico = d => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none"
  stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICO_X     = _ico('<path d="M6 6l12 12M18 6L6 18"/>');
const ICO_IZQ   = _ico('<path d="M14.5 5.5L8 12l6.5 6.5"/>');
const ICO_DER   = _ico('<path d="M9.5 5.5L16 12l-6.5 6.5"/>');
const ICO_ABAJO = _ico('<path d="M5.5 9.5L12 16l6.5-6.5"/>');

/* ---------- leídos por defecto (cosechas pasadas) ---------- */
const DEFAULT_READ = [
  { id:'r-mar', titulo:'Yo que nunca supe de los hombres', readDate:'mar 2026',
    portada:'https://www.alianzaeditorial.es/imagenes/libros/grande/9791370090982-yo-que-nunca-supe-de-los-hombres.jpg',
    sinopsis:'Una niña crece encerrada con otras mujeres sin saber qué pasó afuera.' },
  { id:'r-abr', titulo:'Proyecto Hail Mary', readDate:'abr 2026',
    portada:'https://www.penguinlibros.com/ar/7605283/proyecto-hail-mary.jpg',
    sinopsis:'Un hombre despierta solo en una nave sin recordar quién es.' },
  { id:'r-may', titulo:'La vegetariana', readDate:'may 2026',
    portada:'https://www.penguinlibros.com/ar/4591201-large_default/la-vegetariana.webp',
    sinopsis:'Una mujer decide dejar de comer carne y todo se vuelve perturbador.' },
  { id:'r-jun', titulo:'The Wedding People', readDate:'jun 2026',
    portada:'https://mpd-biblio-covers.imgix.net/9781250899576.jpg',
    sinopsis:'Una mujer llega sola a un hotel lleno de gente de una boda, en un momento límite de su vida.' },
];

/* ---------- persistencia ---------- */
const HAS_STORAGE = (typeof window !== 'undefined' && window.storage);

async function loadPersisted(){
  let gotRead = false;
  if(HAS_STORAGE){
    try{
      const r = await window.storage.get('cosecha:read');
      if(r && r.value){ State.read = JSON.parse(r.value); gotRead = true; }
    }catch(e){}
    try{
      const v = await window.storage.get('cosecha:vault');
      if(v && v.value) State.vault = JSON.parse(v.value);
    }catch(e){}
    try{
      const n = await window.storage.get('cosecha:names');
      if(n && n.value) State.players = JSON.parse(n.value);
    }catch(e){}
  }
  if(!gotRead){
    try{
      const r = localStorage.getItem('cosecha:read');
      if(r){ State.read = JSON.parse(r); gotRead = true; }
      const v = localStorage.getItem('cosecha:vault');
      if(v) State.vault = JSON.parse(v);
      const n = localStorage.getItem('cosecha:names');
      if(n) State.players = JSON.parse(n);
    }catch(e){}
  }
  if(!gotRead && State.read.length===0){
    State.read = DEFAULT_READ.slice();
  }
  // duelos de final (memoria para las estadísticas)
  if(HAS_STORAGE){ try{ const d = await window.storage.get('cosecha:duelos'); if(d && d.value) State.duelos = JSON.parse(d.value)||[]; }catch(e){} }
  if(!State.duelos || !State.duelos.length){ try{ const d = localStorage.getItem('cosecha:duelos'); if(d) State.duelos = JSON.parse(d)||[]; }catch(e){} }
  if(!Array.isArray(State.duelos)) State.duelos = [];
  if(typeof loadSorter === 'function') await loadSorter();   // 🏆 rankings del sorter
  if(typeof loadMemoria === 'function') await loadMemoria();  // 🗄 cómo quedó cada año cerrado
  // higiene: sin duplicados (pruebas viejas dejaban repetidos en la memoria)
  const dedupe = (arr)=>{
    const seen = new Set();
    return arr.filter(b=>{
      const k = ((b.titulo||'')+'|'+(b.portada||'')).toLowerCase().trim();
      if(seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  };
  State.read = dedupe(State.read).map(migrateBook);    // memoria vieja → bitácora
  State.vault = dedupe(State.vault).map(migrateBook);
  migrarLugaresDeCosecha();
}
/* ---------- 🏠 LOS LUGARES QUE FALTABAN ----------
   El lugar no es del libro: es de la NOCHE. Todos los que estuvieron sobre la
   mesa esa jornada se cosecharon en la misma casa, así que alcanza con saber
   dónde se jugó cada fecha y el resto se completa solo.

   La tabla está indexada por el libro que GANÓ esa noche, no por fecha, porque
   así es como se acuerda uno: "Carrie fue en casa de Uri". La fecha se saca de
   su victoria. Un libro sin victoria no sirve de ancla —no identifica ninguna
   jornada— y se ignora, aunque esté en la tabla: así, si todavía no ganó en
   esta copia del club, el día que gane el lugar se carga solo.

   Es idempotente y sólo escribe donde FALTA el lugar: nunca pisa uno cargado
   a mano desde el teléfono. */
const LUGARES_POR_GANADOR = {
  'vamos a morir todos': 'Casa de Uri',
  '172 horas en la luna': 'Casa de Maru',
  'carrie':               'Casa de Uri',
  'pedro paramo':         'Casa de Maru',
  'y no quedo ninguno':   'Casa de Maru',
  'las gratitudes':       'Casa de Maru',
  'confesion':            'Casa de Maru',
  'dark matter':          'Casa de Uri',
  'we were liars':        'Casa de Uri',
  'the wedding people':   'Casa de Uri',
};
const normLugarTit = t => String(t||'').toLowerCase().normalize('NFD')
  .replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
function migrarLugaresDeCosecha(){
  const todos = [...(State.read||[]), ...(State.vault||[])];
  if(!todos.length) return false;
  /* fecha de la jornada → dónde se jugó */
  const porFecha = new Map();
  todos.forEach(b=>{
    const lugar = LUGARES_POR_GANADOR[normLugarTit(b.titulo)];
    if(!lugar) return;
    evList(b,'victorias').forEach(v=>{ if(evVal(v.fecha)) porFecha.set(v.fecha, lugar); });
  });
  if(!porFecha.size) return false;
  let tocados = 0;
  todos.forEach(b=>{
    const list = evList(b,'cosechas');
    let cambio = false;
    list.forEach(e=>{
      if(evVal(e.quien)) return;                  // ya tiene lugar: no se toca
      const lugar = porFecha.get(e.fecha);
      if(lugar){ e.quien = lugar; cambio = true; }
    });
    if(cambio){ evWrite(b, 'cosechas', list); tocados++; }
  });
  return tocados > 0;
}

async function persist(){
  if(HAS_STORAGE){
    try{ await window.storage.set('cosecha:read', JSON.stringify(State.read)); }catch(e){}
    try{ await window.storage.set('cosecha:vault', JSON.stringify(State.vault)); }catch(e){}
    try{ await window.storage.set('cosecha:names', JSON.stringify(State.players)); }catch(e){}
  }
  try{
    localStorage.setItem('cosecha:read', JSON.stringify(State.read));
    localStorage.setItem('cosecha:vault', JSON.stringify(State.vault));
    localStorage.setItem('cosecha:names', JSON.stringify(State.players));
  }catch(e){}
  try{ if(typeof pushSnapshot === 'function') pushSnapshot(); }catch(e){}   // 📸 respaldo local (anillo de fotos)
  if(typeof onLocalChange === 'function') onLocalChange();   // ☁️ sube a la nube (Firestore)
}

/* ---------- utilidades ---------- */
function uid(){ return 'b'+Math.random().toString(36).slice(2,9); }
const $ = (sel,root=document)=>root.querySelector(sel);
const $$ = (sel,root=document)=>[...root.querySelectorAll(sel)];
const sleep = (ms)=>new Promise(r=>setTimeout(r,ms));

function toast(msg){
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(t._t);
  t._t = setTimeout(()=>t.classList.remove('show'), 2600);
}
/* `String(...)` no es decoración: un año o un número de páginas que entró como
   número —de un respaldo en JSON, del modo demo— llegaba acá sin .replace y
   tiraba la ficha entera con «(s || "").replace is not a function». */
function escapeHtml(s){
  return String(s ?? '').replace(/[&<>"']/g, m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
}
function shuffled(arr){
  const a = arr.slice();
  for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; }
  return a;
}
function hashStr(s){
  let h=0; for(let i=0;i<s.length;i++) h=(h*31+s.charCodeAt(i))>>>0;
  return h;
}
/* escala responsive para tamaños de libro */
function bs(n){ return innerWidth<640 ? Math.round(n*0.78) : n; }

/* separa la sinopsis en gancho (primera frase) + resto */
function splitHook(text){
  const t = (text||'').trim();
  if(!t) return { hook:'(sin sinopsis)', rest:'' };
  const m = t.match(/^([\s\S]{25,170}?[.!?…])\s+([\s\S]+)$/);
  if(m) return { hook:m[1], rest:m[2] };
  if(t.length<=190) return { hook:t, rest:'' };
  const cut = t.lastIndexOf(' ', 165);
  return { hook:t.slice(0, cut>60?cut:165)+'…', rest:t };
}

/* ============================================================
   METADATA DEL CLUB — registro único y extensible.
   Para agregar un campo nuevo: una línea acá y listo (parser,
   archivo, ficha y estadísticas futuras lo levantan solos).
   auto:true = lo completa la app al jugar; el resto es manual.
   ============================================================ */
const META_FIELDS = [
  /* — historial del club —
     Los hechos que pueden REPETIRSE son bitácoras (log:true), no casillas:
     un libro puede rescatarse 29 veces y las 29 tienen que quedar escritas.
     Formato: "fecha · quién · extra | fecha · quién · extra"                */
  { key:'traidoPor',     file:'traido por',      aliases:['traído por','trajo','libro de'],   label:'Lo trajo',         sec:'club', auto:true },
  { key:'cosechas',      file:'cosechas',        aliases:['participaciones'],                 label:'Cosechas jugadas', sec:'club', auto:true, log:true, ev:'lugar' },
  { key:'elegidos',      file:'elegidos',        aliases:['elegido'],                         label:'Lo eligieron',     sec:'club', auto:true, log:true, ev:'criterio' },
  { key:'rescates',      file:'rescates',        aliases:['rescate'],                         label:'Rescates',         sec:'club', auto:true, log:true, ev:'quién' },
  { key:'descartes',     file:'descartes',       aliases:['descarte'],                        label:'Descartes',        sec:'club', auto:true, log:true, ev:'quién' },
  { key:'victorias',     file:'victorias',       aliases:['victoria','ganadas'],              label:'Victorias',        sec:'club', auto:true, log:true, ev:'método' },
  { key:'anulaciones',   file:'anulaciones',     aliases:['anulacion','anulación'],           label:'Anulaciones',      sec:'club', auto:true, log:true, ev:'motivo' },
  { key:'puestos',       file:'puestos',         aliases:['puesto','cuadro'],                 label:'Puestos',          sec:'club', auto:true, log:true, ev:'torneo' },
  /* ⚔️ contra quién peleó, cruce por cruce. Los `puestos` guardan hasta DÓNDE
     llegó un libro, pero no contra quién: sin esto, el cuadro de la historia
     tenía que adivinar los enfrentamientos a partir de los puestos, y los
     inventaba. Así se perdió «Condenada vs Van a morir todos».
     El extra dice "ganó a Rival" o "perdió con Rival".                     */
  { key:'cruces',        file:'cruces',          aliases:['enfrentamientos','duelos'],        label:'Cruces',           sec:'club', auto:true, log:true, ev:'ronda' },
  { key:'premios',       file:'premios',         aliases:['premio','mencion','mención'],      label:'Premios',          sec:'club', auto:true, log:true, ev:'premio' },
  /* 🥇 el podio del Wrapped: el promedio de los dos rankings del año. Va aparte
     de `premios` a propósito — `aniosCerrados()` da por cerrado cualquier año
     que aparezca ahí, y entonces el Wrapped le trababa para siempre la
     ceremonia de los cuatro premios. Un libro puede tener podio de varios años. */
  { key:'podio',         file:'podio',           aliases:['medalla','medallas'],              label:'Podio del año',    sec:'club', auto:true, log:true, ev:'puesto' },
  /* 🎬 el premio del que ganó el año: elegir con qué libro arranca el siguiente.
     El `quien` es quien lo eligió; el extra, qué año abre.                     */
  { key:'aperturas',     file:'aperturas',       aliases:['apertura','abre el año','abre el anio'], label:'Abre el año', sec:'club', auto:true, log:true, ev:'año' },
  /* 🕊 LIBERAR UN LIBRO. Hasta acá, el único modo de sacar un libro de la
     bóveda era borrarlo, que va contra la regla de la casa —nada se borra— y
     encima el cartel mentía: decía "si algún día lo rescatan, vuelve" y el
     libro ya no existía para volver de ningún lado.
     Liberar es la salida honesta: el libro se queda en el club y se sigue
     viendo en la biblioteca, pero deja de entrar en el juego. No aparece para
     rescatar, no entra a un vasallaje, no cuenta para desbloquear modos. Queda
     libre para que cualquiera de los dos se lo lea por su cuenta.
     Son DOS bitácoras y no un campo 'liberado' porque un libro puede irse y
     volver muchas veces, y de cada ida y cada vuelta queda quién y cuándo.
     El estado sale de contarlas: liberado si se fue más veces de las que
     volvió. Alternarlas es lo único que el código hace, así que la cuenta no
     se puede desbalancear sola.                                              */
  { key:'liberaciones',  file:'liberaciones',    aliases:['liberacion','liberación','liberado'], label:'Liberado',     sec:'club', auto:true, log:true, ev:'motivo' },
  { key:'regresos',      file:'regresos',        aliases:['regreso','devuelto','vuelta'],     label:'De vuelta en juego', sec:'club', auto:true, log:true, ev:'motivo' },
  { key:'puntajes',      file:'puntajes',        aliases:['puntaje','estrellas'],             label:'Puntajes',         sec:'club' },
  { key:'diasLectura',   file:'dias de lectura', aliases:['días de lectura'],                 label:'Leído en',         sec:'club', num:true, suffix:' días' },
  { key:'encuentros',    file:'encuentros',      aliases:[],                                  label:'Encuentros',       sec:'club', num:true },
  /* ojo con el alias `notas`: es de ESTE campo, el de toda la vida. El muro
     (más abajo) se guarda como `muro`, justamente para no pisarlo — si le
     hubiéramos puesto `notas`, cualquier respaldo viejo habría entrado al
     lugar equivocado y la nota del club se perdía. */
  { key:'nota',          file:'nota',            aliases:['notas'],                           label:'Nota del club',    sec:'club' },
  /* 📅 cuándo lo empezaron y cuándo lo terminaron, con día. `readDate` ya
     guardaba el mes ("jul 2026") y `diasLectura` el total, pero ninguno de los
     dos dice qué día se arrancó: no se podía reconstruir una lectura. */
  { key:'inicio',        file:'empezamos',       aliases:['inicio','empezado'],               label:'Empezamos',        sec:'club' },
  { key:'fin',           file:'terminamos',      aliases:['fin','terminado'],                 label:'Terminamos',       sec:'club' },
  /* 📌 el muro: las notas de los dos, en JSON de una sola línea. No es bitácora
     a propósito — el texto es libre y `·` y `|` la partirían (ver 04k-notas.js) */
  { key:'notas',         file:'muro',            aliases:['notas del muro'],                  label:'Muro',             sec:'club', hidden:true },
  /* 🎨 el color del libro (Read Your Color): rojo|naranja|amarillo|verde|azul|morado, con matiz */
  { key:'color',         file:'color',           aliases:['colour'],                          label:'Color',            sec:'club' },
  /* ⚡ supercosecha: bitácora propia — "fecha · cláusula común · cláusula del libro" */
  { key:'clausulas',     file:'clausulas',       aliases:['cláusulas','restricciones'],       label:'Cláusulas',        sec:'club', auto:true, log:true, ev:'común' },
  /* — casillas viejas: se leen para migrar y NO se vuelven a escribir — */
  { key:'cosechadoEn',   file:'cosechado',       aliases:['primera cosecha','fecha'],         label:'Primera cosecha',  sec:'club', legacy:true },
  { key:'lugar',         file:'lugar',           aliases:['ubicacion','ubicación','donde'],   label:'Lugar',            sec:'club', legacy:true },
  { key:'rescatadoPor',  file:'rescatado por',   aliases:[],                                  label:'Rescatado por',    sec:'club', legacy:true },
  { key:'rescatadoEl',   file:'rescatado el',    aliases:['fecha rescate'],                   label:'Rescatado el',     sec:'club', legacy:true },
  { key:'descartadoPor', file:'descartado por',  aliases:[],                                  label:'Descartado por',   sec:'club', legacy:true },
  { key:'descartadoEl',  file:'descartado el',   aliases:['fecha descarte'],                  label:'Descartado el',    sec:'club', legacy:true },
  { key:'elegidoPor',    file:'elegido por',     aliases:['criterio'],                        label:'Elegido por',      sec:'club', legacy:true },
  { key:'ganadoEl',      file:'ganado el',       aliases:['fecha ganado'],                    label:'Ganó el',          sec:'club', legacy:true },
  { key:'metodo',        file:'metodo',          aliases:['método','ruleta','juego'],         label:'Método',           sec:'club', legacy:true },
  { key:'empate',        file:'empate',          aliases:['empate de honor'],                 label:'Empate',           sec:'club', legacy:true },
  { key:'anulado',       file:'anulado',         aliases:['ganó y se anuló','resorteado'],    label:'Ganó y se anuló',  sec:'club', legacy:true },
  { key:'vasallajes',    file:'vasallajes',      aliases:[],                                  label:'Vasallajes',       sec:'club', legacy:true },
  /* — ficha técnica (manual, se completa cuando quieran) — */
  { key:'autor',   file:'autor',   aliases:['autora','autores'], label:'Autor',   sec:'tec' },
  { key:'anio',    file:'año',     aliases:['ano','anio'],       label:'Año',     sec:'tec' },
  { key:'genero',  file:'género',  aliases:['genero'],           label:'Género',  sec:'tec' },
  { key:'paginas', file:'páginas', aliases:['paginas'],          label:'Páginas', sec:'tec' },
  { key:'pais',    file:'país',    aliases:['pais'],             label:'País',    sec:'tec' },
  { key:'idioma',  file:'idioma',  aliases:[],                   label:'Idioma',  sec:'tec' },
  { key:'tropes',  file:'tropes',  aliases:['tropos','cliches','clichés','tags'], label:'Tropes', sec:'tec', hidden:true },
  { key:'autorGenero', file:'autor genero', aliases:['genero autor','género autor'], label:'Autoría', sec:'tec', hidden:true },
  { key:'blindQuote',  file:'blind quote',  aliases:['quote','frase ciega'],        label:'Blind quote', sec:'tec', hidden:true },
  { key:'link',    file:'link',    aliases:['url'],              label:'Link',    sec:'tec', hidden:true },
  /* — lomo a mano: pisan el color detectado y la fuente sorteada — */
  { key:'spineColor', file:'lomo color', aliases:['color lomo'],  label:'Color del lomo', sec:'tec', hidden:true },
  { key:'spineInk',   file:'lomo tinta', aliases:['tinta lomo'],  label:'Tinta del lomo', sec:'tec', hidden:true },
  { key:'spineFont',  file:'lomo fuente',aliases:['fuente lomo'], label:'Fuente del lomo',sec:'tec', hidden:true },
];
const metaNorm = s => s.toLowerCase().normalize('NFD').replace(new RegExp('[\\u0300-\\u036f]','g'),'').trim();
const META_LOOKUP = (()=>{
  const m = new Map();
  META_FIELDS.forEach(f=>{ m.set(metaNorm(f.file), f); (f.aliases||[]).forEach(a=>m.set(metaNorm(a), f)); });
  return m;
})();

function fechaHoy(){
  const d = new Date();
  const meses = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
  return `${d.getDate()} ${meses[d.getMonth()]} ${d.getFullYear()}`;
}
/* ============================================================
   BITÁCORA — los hechos que se repiten no se pisan, se apilan
   Un libro puede rescatarse 29 veces y las 29 quedan escritas, con
   fecha y con nombre. Cada evento: "fecha · quién · extra",
   separados por " | ". El contador es .length: nunca puede mentir.
   ============================================================ */
const EV_SEP = '|', EV_DOT = '·';
const EV_NOFECHA = 'fecha ?', EV_NOQUIEN = '?';

function evList(b, key){
  return String((b && b[key]) || '').split(EV_SEP).map(s=>s.trim()).filter(Boolean).map(s=>{
    const p = s.split(EV_DOT).map(x=>x.trim());
    return { fecha:p[0]||'', quien:p[1]||'', extra:p.slice(2).join(' '+EV_DOT+' ') };
  });
}
/* "?" solo cuando hace falta para no correr las columnas: si no hay quién ni
   extra, la línea es la fecha sola y punto. */
function evLine(ev){
  const parts = [ev.fecha || EV_NOFECHA];
  if(ev.quien || ev.extra) parts.push(ev.quien || EV_NOQUIEN);
  if(ev.extra) parts.push(ev.extra);
  return parts.join(' '+EV_DOT+' ');
}
/* valor mostrable: los placeholders de lo que nunca se anotó no se muestran */
const evVal = s => (s && s!==EV_NOQUIEN && s!==EV_NOFECHA) ? s : '';
function evWrite(b, key, list){
  if(!list.length) delete b[key];
  else b[key] = list.map(evLine).join(' '+EV_SEP+' ');
  return b[key];
}
/* 🚨 · y | son los delimitadores de la bitácora: un lugar, un nombre o un
   motivo que los traiga parte el registro en dos y corrompe el libro. Esto
   estaba resuelto cinco veces, una por archivo (superLimpia, wfLimpia, tres
   replace sueltos), y cada campo nuevo tenía que acordarse de llamar al suyo.
   Ahora limpia evPush, que es por donde pasa TODO lo que se escribe. */
const evLimpia = t => String(t ?? '').replace(/[·|]/g, '-').trim();
/* apila un hecho nuevo. Sin fecha = hoy. */
function evPush(b, key, ev={}){
  const list = evList(b, key);
  list.push({ fecha: evLimpia(ev.fecha) || fechaHoy(), quien: evLimpia(ev.quien), extra: evLimpia(ev.extra) });
  return evWrite(b, key, list);
}
const evCount  = (b,key)=>evList(b,key).length;
const evLast   = (b,key)=>evList(b,key).slice(-1)[0] || null;
const evFirst  = (b,key)=>evList(b,key)[0] || null;
const evQuien  = (b,key)=>(evLast(b,key)||{}).quien || '';
/* cuántos de estos hechos hizo tal persona (no "si alguna vez lo hizo": cuántas) */
const evPorQuien = (b,key,quien)=>evList(b,key)
  .filter(e=>e.quien && e.quien.toLowerCase() === String(quien||'').toLowerCase()).length;
/* ¿ya está anotado ese hecho para esa fecha? (evita duplicar si se reintenta) */
const evTiene = (b,key,fecha)=>evList(b,key).some(e=>e.fecha===fecha);

/* ---- migración: casillas viejas → bitácora. Corre al parsear y al cargar.
   TIENE que ser idempotente: se ejecuta en cada carga, también sobre datos ya
   migrados. Ojo con parseInt: parseInt('27 feb 2026') devuelve 27, así que un
   contador viejo sólo puede ser un entero PELADO, nada más.               ---- */
const evEsContador = v => /^\d+$/.test(String(v ?? '').trim());
const evVacio = v => v===undefined || v===null || String(v).trim()==='';

/* 📕 LIBROS RENOMBRADOS.
   Cambiar un título a mano en una ficha no alcanza: el club vive en dos
   teléfonos y en la nube, y el que no editó se queda con el nombre viejo.
   Acá se renombra de una vez —corre dentro de migrateBook— y la corrección se
   vuelve a subir sola, igual que con los tropes.
   La clave va normalizada (sin acentos, sin espacios, minúsculas), así que no
   importa cómo esté escrito el título guardado.
   OJO: la tabla de colores (COLOR_CLUB, en 04h-color.js) está indexada por
   título. Cuando agregues un renombre acá, dejá también el título nuevo como
   clave allá, o el libro pierde el texto que explica su color. */
const LIBROS_RENOMBRADOS = {
  'dieznegritos':                  'Y no quedó ninguno',
  'lascosasquedejamossinterminar': 'El amor que dejamos atrás',
};
function renombrarLibro(b){
  const nuevo = LIBROS_RENOMBRADOS[tropeClave(b.titulo)];
  if(nuevo && b.titulo !== nuevo) b.titulo = nuevo;
}

/* 🏷 LOS TROPES VAN TODOS EN CASTELLANO.
   El vocabulario original es el de BOTM y viene en inglés, pero el club se
   habla en castellano: la ficha, la ruleta y el ADN se leen mejor si los
   tropes también. Acá está la traducción completa, y como corre dentro de
   migrateBook se arregla solo cualquier libro que entre —del archivo, de la
   nube o de un respaldo— y la corrección se vuelve a subir sin que nadie
   tenga que editar nada a mano.
   Dos cosas para no romper:
   · Los dibujos siguen atados al nombre inglés. Cada nombre nuevo tiene su
     alias en scripts/gen-bookmoji.js apuntando al mismo SVG.
   · La traducción tiene que ser IDEMPOTENTE: traducir dos veces da lo mismo
     que traducir una. Por eso ningún valor en castellano puede ser, a su vez,
     una clave que lleve a otra cosa (ojo con 'Romance', 'Rural', 'Western').
   Los que ya estaban en castellano de antes —Rebelión, Periodismo, Secta,
   Ensayo, Ruptura— no son clave de nada, así que quedan como están; y su
   versión inglesa cae justo encima de ellos, con lo cual se vuelven a juntar. */
const TROPES_ES = {
  /* --- los que están cargados en las fichas, del más usado al menos --- */
  'emotional':             'Emotivo',
  'sad':                   'Triste',
  'dark':                  'Oscuro',
  'psychological':         'Psicológico',
  'literary':              'Literario',
  '400pages':              'Más de 400 páginas',
  'socialissues':          'Temas sociales',
  'fastread':              'Lectura rápida',
  'firstperson':           'Primera persona',
  'buzzy':                 'Buzzy',
  'characterdriven':       'De personajes',
  'under200pages':         'Menos de 200 páginas',
  'feminist':              'Feminista',
  'unsettling':            'Perturbador',
  'grief':                 'Duelo',
  'international':         'Internacional',
  'creepy':                'Escalofriante',
  'multipleviewpoints':    'Varios puntos de vista',
  'cerebral':              'Cerebral',
  'suspenseful':           'Suspenso',
  'supernatural':          'Sobrenatural',
  'comingofage':           'Coming of age',
  'foundfamily':           'Familia elegida',
  'familydrama':           'Drama familiar',
  'unhinged':              'Desquiciado',
  'brainy':                'Sesudo',
  'nowamovie':             'Ya es película',
  'quirky':                'Peculiar',
  'serious':               'Serio',
  'lgbtqthemes':           'Temas LGBTQ+',
  'identity':              'Identidad',
  'darkhumor':             'Humor negro',
  'snarky':                'Mordaz',
  'teens':                 'Adolescentes',
  'tearjerker':            'Lacrimógeno',
  'romance':               'Romance',
  'famousauthor':          'Autor famoso',
  'marriageissues':        'Marriage issues',
  'lol':                   'LOL',
  'twisty':                'Vueltas de tuerca',
  'multigenerational':     'Multigeneracional',
  'strongfemalelead':      'Protagonista mujer fuerte',
  'gritty':                'Áspero',
  'graphicviolence':       'Violencia explícita',
  'murder':                'Asesinato',
  'basedonaclassic':       'Basado en un clásico',
  'dystopian':             'Distópico',
  'slowbuild':             'Fuego lento',
  'actionpacked':          'Lleno de acción',
  'criticallyacclaimed':   'Aclamado por la crítica',
  'unreliablenarrator':    'Narrador unreliable',
  'nonlineartimeline':     'Timeline no lineal',
  'inspirational':         'Inspirador',
  'atmospheric':           'Atmosférico',
  'cozy':                  'Cozy',
  'scary':                 'Terrorífico',
  'techworld':             'Mundo tech',
  'reallifecharacters':    'Personaje de la vida real',
  'rural':                 'Rural',
  'nature':                'Naturaleza',
  'writerslife':           'Vida de escritor',
  'bookaboutbooks':        'Libro sobre libros',
  'lightread':             'Lectura liviana',
  'femalefriendships':     'Amistad entre mujeres',
  'amnesia':               'Amnesia',
  'quest':                 'Búsqueda',
  'island':                'Isla',
  'drugalcoholuse':        'Drogas y alcohol',
  'siblings':              'Hermanos',
  'forbiddenlove':         'Amor prohibido',
  'dualtimelines':         'Dos épocas',
  'murdermystery':         'Murder mystery',
  'magical':               'Mágico',
  'underdog':              'Underdog',
  'romancesubplot':        'Romance de fondo',
  'satirical':             'Satírico',
  'magicalrealism':        'Realismo mágico',
  'rebellion':             'Rebelión',
  'war':                   'Guerra',
  'movieish':              'Cinematográfico',
  'wittybanter':           'Diálogos con chispa',
  '70s':                   'Años 70',
  'journalism':            'Periodismo',
  'mamadrama':             'Mama drama',
  'sisterdynamic':         'Dinámica de hermanas',
  '80s':                   'Años 80',
  'serialkiller':          'Asesino serial',
  'ornate':                'Prosa recargada',
  'immigration':           'Inmigración',
  'addictionthemes':       'Adicciones',
  'whodunit':              'Whodunit',
  'puzzle':                'Puzzle',
  'catandmouse':           'Cat and mouse',
  'firstinseries':         'Primero de la saga',
  'suburbandrama':         'Drama suburbano',
  'revenge':               'Venganza',
  'wedding':               'Casamiento',
  'glamorous':             'Glamoroso',
  'hardboiled':            'Novela negra',
  'cult':                  'Secta',
  'poetry':                'Poesía',
  'foodie':                'Gastronómico',
  'hauntedhouse':          'Casa embrujada',
  'witchy':                'Brujas',
  'romantasy':             'Romantasía',
  'happy':                 'Feliz',
  'music':                 'Música',
  'essays':                'Ensayo',
  'breakup':               'Ruptura',

  /* --- del vocabulario, todavía sin estrenar --- */
  'enemiestolovers':       'Enemies to lovers',
  'friendstolovers':       'Friends to lovers',
  'fakedating':            'Noviazgo fingido',
  'lovetriangle':          'Triángulo amoroso',
  'secondchanceromance':   'Segunda oportunidad',
  'marriageofconvenience': 'Matrimonio por conveniencia',
  'infidelity':            'Infidelidad',
  'forbidden':             'Prohibido',
  'veryspicy':             'Muy picante',
  'sexualcontent':         'Contenido sexual',
  'salacious':             'Subido de tono',
  'roadtrip':              'Roadtrip',
  'western':               'Western',
  'nyc':                   'Nueva York',
  'winterthemes':          'Invierno',
  'legalthriller':         'Thriller judicial',
  'police':                'Policial',
  'academic':              'Académico',
  'heavyread':             'Lectura densa',
  'noquotes':              'Sin comillas',
  'unlikeablenarrator':    'Narrador insoportable',
  'millennial':            'Millennial',
  '60s':                   'Años 60',
  '90s':                   'Años 90',
  '2000s':                 'Años 2000',
  'secondinseries':        'Segundo de la saga',
  'thirdinseries':         'Tercero de la saga',
  'fourthintheseries':     'Cuarto de la saga',

  /* --- variantes y sinónimos que también hay que atajar --- */
  'graphiccontent':        'Contenido explícito',
  'rugged':                'Curtido',
  'suburban':              'Suburbano',
  'techie':                'Tecnológico',
  'teen':                  'Adolescentes',
  'wellknown':             'Muy conocido',
  'suspense':              'Suspenso',
  'femalefriendship':      'Amistad entre mujeres',
  'enemiestolove':         'Enemies to lovers',
  'multigenerational':     'Multigeneracional',
  'familychosen':          'Familia elegida',
  'drugandalcoholuse':     'Drogas y alcohol',
  'darkhumour':            'Humor negro',
  'essay':                 'Ensayo',
  'breakup':               'Ruptura',
  '400pages':              'Más de 400 páginas',
  'under200':              'Menos de 200 páginas',

  /* --- la primera tanda de traducciones, corregida después: el club llegó
     a guardar estos nombres, así que hay que seguir atajándolos --- */
  'variasvoces':           'Varios puntos de vista',
  'seleerapido':           'Lectura rápida',
  'quienlohizo':           'Whodunit',
  'iniciacion':            'Coming of age',
  'delmomento':            'Buzzy',
  'carcajada':             'LOL',
  'crisisdepareja':        'Marriage issues',
  'protagonistafuerte':    'Protagonista mujer fuerte',
  'narradorpocofiable':    'Narrador unreliable',
  'reconfortante':         'Cozy',
  'tiemponolineal':        'Timeline no lineal',
  'personajesreales':      'Personaje de la vida real',
  'desfavorecido':         'Underdog',
  'misteriodeasesinato':   'Murder mystery',
  'dramamaterno':          'Mama drama',
  'entrehermanas':         'Dinámica de hermanas',
  'gatoyraton':            'Cat and mouse',
  'rompecabezas':          'Puzzle',
  'deenemigosaamantes':    'Enemies to lovers',
  'deamigosaamantes':      'Friends to lovers',
  'viajeenruta':           'Roadtrip',
};
/* misma normalización que bookmojiKey: sin acentos, sin espacios, minúsculas */
const tropeClave = t => String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'')
  .toLowerCase().replace(/[^a-z0-9]/g,'');
function tropesAlCastellano(b){
  if(evVacio(b.tropes)) return;
  const vistos = new Set();
  const lista = String(b.tropes).split(',')
    .map(t => t.trim())
    .filter(Boolean)
    .map(t => TROPES_ES[tropeClave(t)] || t)
    // traducir puede dejar dos iguales (si el libro ya tenía el nombre nuevo)
    .filter(t => { const k = tropeClave(t); if(vistos.has(k)) return false; vistos.add(k); return true; });
  b.tropes = lista.join(', ');
}

function migrateBook(b){
  const num = v => evEsContador(v) ? parseInt(v,10) : 0;
  /* ¿hay que migrar este campo? Sólo si está vacío o es un contador pelado.
     Si ya tiene una bitácora, se deja en paz. */
  const toca = (key, hayViejo) => evEsContador(b[key]) || (evVacio(b[key]) && hayViejo);

  // rescates: era un contador + UNA casilla con el último que lo rescató.
  // Los anteriores no se guardaron nunca: quedan como desconocidos, pero contados.
  if(toca('rescates', b.rescatadoPor || b.rescatadoEl)){
    const n = Math.max(num(b.rescates), (b.rescatadoPor||b.rescatadoEl) ? 1 : 0);
    const list = [];
    for(let i=0;i<n;i++){
      const ultimo = i === n-1;
      list.push({ fecha: ultimo ? (b.rescatadoEl||'') : '', quien: ultimo ? (b.rescatadoPor||'') : '' });
    }
    evWrite(b, 'rescates', list);
  }
  // descartes
  if(toca('descartes', b.descartadoPor || b.descartadoEl) && (b.descartadoPor || b.descartadoEl))
    evWrite(b, 'descartes', [{ fecha:b.descartadoEl||'', quien:b.descartadoPor||'' }]);
  // elegidos: el criterio con el que entró (sin fecha propia → la de su 1ª cosecha)
  if(toca('elegidos', b.elegidoPor) && b.elegidoPor)
    evWrite(b, 'elegidos', [{ fecha:b.cosechadoEn||'', quien:b.elegidoPor }]);
  // victorias
  if(toca('victorias', b.ganadoEl || b.metodo) && (b.ganadoEl || b.metodo))
    evWrite(b, 'victorias', [{ fecha:b.ganadoEl||'', quien:b.metodo||'', extra:b.empate?'empate de honor':'' }]);
  // anulaciones
  if(toca('anulaciones', b.anulado) && b.anulado)
    evWrite(b, 'anulaciones', [{ fecha:b.anulado, quien:'volvieron a sortear' }]);
  // cosechas: era un contador + la fecha/lugar de la PRIMERA
  if(toca('cosechas', b.cosechadoEn)){
    const n = Math.max(num(b.cosechas), b.cosechadoEn ? 1 : 0);
    const list = [];
    for(let i=0;i<n;i++)
      list.push(i===0 ? { fecha:b.cosechadoEn||'', quien:b.lugar||'' } : { fecha:'', quien:'' });
    evWrite(b, 'cosechas', list);
  }
  // vasallajes: contador viejo sin detalle → puestos desconocidos, pero contados
  if(evEsContador(b.vasallajes) && num(b.vasallajes) > evCount(b,'puestos')){
    const list = evList(b,'puestos');
    while(list.length < num(b.vasallajes)) list.unshift({ fecha:'', quien:'Vasallaje', extra:'puesto ?' });
    evWrite(b, 'puestos', list);
  }
  renombrarLibro(b);
  tropesAlCastellano(b);
  META_FIELDS.filter(f=>f.legacy).forEach(f=>delete b[f.key]);
  return b;
}

/* ---- accesos derivados: una sola fuente de verdad, la bitácora ---- */
const primeraCosecha = b => (evFirst(b,'cosechas')||{}).fecha || '';
const lugarPrimera   = b => (evFirst(b,'cosechas')||{}).quien || '';
const ultimoRescate  = b => evQuien(b,'rescates');
const metodoGanador  = b => evQuien(b,'victorias');
const fechaVictoria  = b => (evLast(b,'victorias')||{}).fecha || '';
const esEmpate       = b => evList(b,'victorias').some(e=>/empate/i.test(e.extra||''));
const nVasallajes    = b => evCount(b,'puestos');
/* quién se lleva el crédito: el que lo rescató manda sobre el que lo trajo */
const creditoDe      = b => ultimoRescate(b) || b.traidoPor || '';

/* estampa de participación: se llama al cerrar cada cosecha.
   Idempotente: si ya se anotó hoy, no vuelve a contarla. */
function stampCosecha(book){
  const hoy = fechaHoy();
  if(evTiene(book, 'cosechas', hoy)) return;
  // la temática, si esa noche hubo. Las cláusulas de la Supercosecha NO van acá:
  // tienen su propia bitácora (evento 'clausulas'), que las guarda formateadas.
  evPush(book, 'cosechas', { fecha:hoy, quien:State.cosechaLugar || '',
    extra: State.cosechaTema || '' });
}
/* copia limpia (sin props de runtime) para bóveda/estante */
function cleanBook(b){
  const out = { id:b.id, titulo:b.titulo, portada:b.portada||'', sinopsis:b.sinopsis||'' };
  if(b.readDate) out.readDate = b.readDate;
  META_FIELDS.filter(f=>!f.legacy).forEach(f=>{
    if(b[f.key]!==undefined && b[f.key]!=='' && b[f.key]!==null) out[f.key] = b[f.key];
  });
  return out;
}

/* ---------- PARSER de archivos de texto ---------- */
/* titulo: / portada: / sinopsis: / rescates: (opcional), bloques separados por --- */
function parseBooks(text){
  const books = [];
  const errors = [];
  text = (text||'')
    .replace(/^\uFEFF/, '')
    .replace(/[\u200B\u200C\u200D\uFEFF]/g, '')
    .replace(/\r\n?/g, '\n')
    .normalize('NFC');
  const blocks = text.split(/^[ \t]*-{3,}[ \t]*$/m).map(b=>b.trim()).filter(Boolean);
  blocks.forEach((block, i)=>{
    const book = { id: uid(), titulo:'', portada:'', sinopsis:'' };
    const lines = block.split('\n');
    let currentKey = null;
    lines.forEach(line=>{
      const m = line.match(/^[ \t]*([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ ]{0,24}?)[ \t]*:[ \t]*(.*)$/);
      if(m){
        const raw = metaNorm(m[1]);
        const val = m[2].trim();
        if(raw==='titulo'){ currentKey='titulo'; book.titulo=val; return; }
        if(raw==='portada'){ currentKey='portada'; book.portada=val; return; }
        if(raw==='sinopsis'){ currentKey='sinopsis'; book.sinopsis=val; return; }
        if(raw==='leido'){ book.readDate=val; currentKey=null; return; }
        const f = META_LOOKUP.get(raw);
        if(f){
          if(val !== '') book[f.key] = f.num ? (parseInt(val,10)||val) : val;
          currentKey = null;
          return;
        }
      }
      // línea sin clave conocida: continúa el campo anterior (sinopsis largas)
      if(currentKey && line.trim()) book[currentKey] += ' ' + line.trim();
    });
    // bloques totalmente vacíos o de comentario no cuentan como libro
    if(book.titulo || book.portada || book.sinopsis){
      if(!book.titulo) errors.push(`Bloque ${books.length+1}: no encontré el título.`);
      books.push(migrateBook(book));   // casillas viejas → bitácora, al entrar
    }
  });
  return { books, errors };
}

/* ============================================================
   EL CLUB EN UN SOLO ARCHIVO — estante de honor + bóveda juntos,
   con secciones "===== ESTANTE DE HONOR =====" / "===== THE VAULT =====".
   Los archivos viejos (una lista sola) siguen andando igual.
   ============================================================ */
function parseClub(text){
  const t = (text||'').replace(/\r\n?/g,'\n');
  const RE = /^[ \t]*={3,}[ \t]*([^=\n]+?)[ \t]*={3,}[ \t]*$/gm;
  if(!RE.test(t)) return null;              // no tiene secciones: no es archivo de club
  // sello de última actualización, para saber qué versión es más nueva entre equipos
  const st = t.match(/^#\s*actualizado:\s*(.+)$/mi);
  const stamp = st ? Date.parse(st[1].trim()) : 0;
  RE.lastIndex = 0;
  const secs = []; let m, prev = null;
  while((m = RE.exec(t))){
    if(prev) prev.end = m.index;
    prev = { name: metaNorm(m[1]), start: RE.lastIndex };
    secs.push(prev);
  }
  prev.end = t.length;
  const out = { read:[], vault:[], mazo:null, stamp: isNaN(stamp)?0:stamp };
  secs.forEach(s=>{
    const cuerpo = t.slice(s.start, s.end);
    if(/mazo|carta/.test(s.name)){ out.mazo = parseMazo(cuerpo); return; }
    const books = parseBooks(cuerpo).books;
    if(/honor|estante|leido/.test(s.name)) out.read.push(...books);
    else out.vault.push(...books);
  });
  return out;
}

/* ============================================================
   DESHACER LA ÚLTIMA COSECHA — una sola foto del estado, sacada
   justo antes del único momento irreversible: cerrar el torneo.
   ============================================================ */
async function saveUndo(etiqueta){
  try{
    const raw = JSON.stringify({ etiqueta, fecha: fechaHoy(),
      read: State.read.map(cleanBook), vault: State.vault.map(cleanBook),
      cartas: (typeof Cartas !== 'undefined') ? JSON.parse(JSON.stringify(Cartas)) : null });
    localStorage.setItem('cosecha:undo', raw);
    localStorage.setItem('cosecha:enCurso', etiqueta);   // partida abierta: si se corta, se revierte al arrancar
    if(HAS_STORAGE){ try{ await window.storage.set('cosecha:undo', raw); }catch(e){} }
  }catch(e){}
}
/* la partida terminó (o se abandonó): ya no hay nada abierto que revertir */
function clearEnCurso(){ try{ localStorage.removeItem('cosecha:enCurso'); }catch(e){} }

/* ============================================================
   RESPALDO — anillo de fotos con fecha, para volver a cualquier punto.
   Se guarda una foto en cada cambio real de composición (no en cada
   tecla). Sobreviven al susto de perder la bóveda: el "Deshacer" es una
   sola foto; esto son las últimas 30.
   ============================================================ */
const SNAP_MAX = 30;
function loadSnapshots(){ try{ return JSON.parse(localStorage.getItem('cosecha:snapshots')||'[]'); }catch(e){ return []; } }
const snapFirma = ()=> State.read.length+'/'+State.vault.length+'/'
  + State.read.map(b=>b.id).join(',')+'|'+State.vault.map(b=>b.id).join(',');
function pushSnapshot(){
  try{
    const snaps = loadSnapshots();
    const firma = snapFirma();
    if(snaps.length && snaps[snaps.length-1]._firma === firma) return;   // nada cambió de composición
    const d = new Date();
    snaps.push({
      ts: d.getTime(), fecha: fechaHoy(),
      hora: d.toLocaleTimeString('es-AR', { hour:'2-digit', minute:'2-digit' }),
      _firma: firma, nR: State.read.length, nV: State.vault.length,
      read: State.read.map(cleanBook), vault: State.vault.map(cleanBook),
      cartas: (typeof Cartas !== 'undefined') ? JSON.parse(JSON.stringify(Cartas)) : null,
    });
    while(snaps.length > SNAP_MAX) snaps.shift();
    localStorage.setItem('cosecha:snapshots', JSON.stringify(snaps));
  }catch(e){ /* cuota llena: el respaldo no debe romper la app */ }
}
async function restoreSnapshot(ts){
  const s = loadSnapshots().find(x=>x.ts===ts);
  if(!s) return null;
  await saveUndo('volver antes de restaurar');     // por si el restaurar tampoco gustó
  clearEnCurso();
  State.read = s.read.map(migrateBook);
  State.vault = s.vault.map(migrateBook);
  if(s.cartas && typeof Cartas !== 'undefined'){ Cartas.mano = s.cartas.mano; Cartas.historial = s.cartas.historial; if(typeof persistCartas==='function') persistCartas(); }
  await persist();
  return s;
}
function getUndo(){
  try{ const r = localStorage.getItem('cosecha:undo'); return r ? JSON.parse(r) : null; }
  catch(e){ return null; }
}
/* la foto se saca ANTES de que la partida toque nada; al cerrar, solo se
   le cambia la etiqueta (re-fotografiar tarde fue el bug del vasallaje) */
async function renameUndo(etiqueta){
  try{
    const s = getUndo(); if(!s) return;
    s.etiqueta = etiqueta;
    const raw = JSON.stringify(s);
    localStorage.setItem('cosecha:undo', raw);
    if(HAS_STORAGE){ try{ await window.storage.set('cosecha:undo', raw); }catch(e){} }
  }catch(e){}
  clearEnCurso();                    // la partida cerró bien: el undo queda, pero ya no hay nada "a medias"
}
async function clearUndo(){
  try{ localStorage.removeItem('cosecha:undo'); }catch(e){}
  if(HAS_STORAGE){ try{ await window.storage.delete('cosecha:undo'); }catch(e){} }
  clearEnCurso();
}
/* al arrancar: si la sesión anterior murió a mitad de una partida (cerraron la
   tab, se colgó, se fue la luz), el estante y la bóveda vuelven a como estaban
   antes de empezar. La foto la sacó saveUndo al abrir la partida. */
async function revertirSiQuedoAMedias(){
  let flag = null;
  try{ flag = localStorage.getItem('cosecha:enCurso'); }catch(e){}
  if(!flag) return false;
  const s = getUndo();
  if(!s){ clearEnCurso(); return false; }
  try{
    State.read  = s.read.map(migrateBook);
    State.vault = s.vault.map(migrateBook);
    if(s.cartas && typeof Cartas !== 'undefined'){ Cartas.mano = s.cartas.mano; Cartas.historial = s.cartas.historial; if(typeof persistCartas==='function') await persistCartas(); }
    await persist();
  }catch(e){}
  clearUndo();   // ya se usó, y limpia la marca
  try{ toast('Quedó ' + flag + ' sin terminar · todo volvió a como estaba'); }catch(e){}
  return true;
}
async function restoreUndo(){
  const s = getUndo();
  if(!s) return null;
  clearEnCurso();
  State.read = s.read.map(migrateBook);
  State.vault = s.vault.map(migrateBook);
  await persist();                                  // guarda Y sincroniza el estado restaurado
  if(s.cartas && typeof Cartas !== 'undefined'){    // el mazo también vuelve atrás
    Cartas.mano = s.cartas.mano;
    Cartas.historial = s.cartas.historial;
    persistCartas();
  }
  try{ localStorage.removeItem('cosecha:undo'); }catch(e){}
  if(HAS_STORAGE){ try{ await window.storage.delete('cosecha:undo'); }catch(e){} }
  await persist();
  return s;
}

/* ============================================================
   PUNTAJES ⭐ tipo Letterboxd — "Maru 4.5 | Uri 3", medio punto vale.
   El promedio de los dos es el que se ve en el estante.
   ============================================================ */
function ratingOf(b, quien){
  const q = String(quien||'').toLowerCase();
  const parte = String((b&&b.puntajes)||'').split('|').map(s=>s.trim())
    .find(s=>s.toLowerCase().startsWith(q+' '));
  if(!parte) return null;
  const v = parseFloat(parte.slice(q.length).trim().replace(',','.'));
  return (isNaN(v) || v<0 || v>5) ? null : v;
}
function setRating(b, quien, val){
  const q = String(quien||'').toLowerCase();
  const resto = String(b.puntajes||'').split('|').map(s=>s.trim()).filter(Boolean)
    .filter(s=>!s.toLowerCase().startsWith(q+' '));
  if(val != null) resto.push(`${quien} ${val}`);
  if(resto.length) b.puntajes = resto.join(' | ');
  else delete b.puntajes;
}
function ratingAvg(b){
  const vs = [ratingOf(b, State.players.a), ratingOf(b, State.players.b)].filter(v=>v!=null);
  return vs.length ? vs.reduce((s,x)=>s+x,0)/vs.length : null;
}

const BOOK_TEMPLATE = `titulo: El nombre del libro
portada: https://direccion-de-la-portada.jpg
sinopsis: De qué va el libro, en unas líneas.
---
titulo: Otro libro
portada: https://otra-portada.jpg
sinopsis: Otra sinopsis.
---
titulo: Tercer libro
portada:
sinopsis: La portada es opcional; si falta, se genera una tapa linda.
---
titulo: Cuarto libro
portada:
sinopsis: ...
---
titulo: Quinto libro
portada:
sinopsis: ...`;

function downloadText(filename, txt){
  const blob = new Blob([txt], {type:'text/plain;charset=utf-8'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href), 4000);
}

/* ---------- EXTRACCIÓN DE COLOR de la portada ---------- */
const colorCache = {};
function extractColor(url){
  return new Promise((resolve)=>{
    if(!url){ resolve(null); return; }
    if(colorCache[url]){ resolve(colorCache[url]); return; }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    let done = false;
    const finish = (c)=>{ if(done) return; done=true; if(c) colorCache[url]=c; resolve(c); };
    img.onload = ()=>{
      try{
        const canvas = $('#colorCanvas');
        const ctx = canvas.getContext('2d', { willReadFrequently:true });
        ctx.clearRect(0,0,48,48);
        ctx.drawImage(img,0,0,48,48);
        const data = ctx.getImageData(0,0,48,48).data;
        // promedio ponderado hacia lo saturado + mejor color vívido
        let r=0,g=0,b=0, wsum=0;
        let br=0,bg=0,bb=0, bestScore=-1;
        for(let i=0;i<data.length;i+=4){
          const R=data[i],G=data[i+1],B=data[i+2],A=data[i+3];
          if(A<200) continue;
          const max=Math.max(R,G,B), min=Math.min(R,G,B);
          const sat=max===0?0:(max-min)/max;
          const lum=(R+G+B)/3;
          const w = sat*sat*(lum>30&&lum<235?1:0.25)+0.05;
          r+=R*w; g+=G*w; b+=B*w; wsum+=w;
          const score = sat * (1 - Math.abs(lum-130)/200);
          if(score>bestScore && lum>36 && lum<225){ bestScore=score; br=R;bg=G;bb=B; }
        }
        if(wsum>0){ r=Math.round(r/wsum); g=Math.round(g/wsum); b=Math.round(b/wsum); }
        if(bestScore>0.2){
          r=Math.round(r*0.35+br*0.65);
          g=Math.round(g*0.35+bg*0.65);
          b=Math.round(b*0.35+bb*0.65);
        }
        finish({ r,g,b, css:`rgb(${r},${g},${b})` });
      }catch(e){ finish(null); }
    };
    img.onerror = ()=> finish(null);
    img.src = url;
    setTimeout(()=>finish(null), 4500);
  });
}

/* ---------- COLOR DE LOMO ----------
   El lomo lleva el color DOMINANTE de la tapa entera (cuantizado, sin
   sesgo anti-blanco/negro): una tapa bordó da lomo bordó, una casi negra
   da casi negro, una blanca da blanco. Si el servidor no da CORS,
   reintentamos vía proxy de imágenes para que no haya margen de error. */
const edgeCache = {};
function dominantColor(data){
  const buckets = new Map();
  for(let i=0;i<data.length;i+=4){
    if(data[i+3]<200) continue;
    const r=data[i], g=data[i+1], b=data[i+2];
    const key=((r>>5)<<6)|((g>>5)<<3)|(b>>5);
    const e=buckets.get(key)||{n:0,r:0,g:0,b:0};
    e.n++; e.r+=r; e.g+=g; e.b+=b;
    buckets.set(key,e);
  }
  let best=null;
  buckets.forEach(e=>{ if(!best||e.n>best.n) best=e; });
  if(!best) return null;
  return { r:Math.round(best.r/best.n), g:Math.round(best.g/best.n), b:Math.round(best.b/best.n) };
}
function extractEdgeColor(url){
  if(!url) return Promise.resolve(null);
  if(edgeCache[url]) return edgeCache[url];
  const read = (src)=> new Promise((resolve, reject)=>{
    const img = new Image();
    img.crossOrigin = 'anonymous';
    let done = false;
    img.onload = ()=>{
      if(done) return; done = true;
      try{
        const cv = $('#colorCanvas');
        const ctx = cv.getContext('2d', { willReadFrequently:true });
        ctx.clearRect(0,0,48,48);
        ctx.drawImage(img,0,0,48,48);
        const c = dominantColor(ctx.getImageData(0,0,48,48).data); // dominante de toda la tapa
        c ? resolve(c) : reject(new Error('sin color'));
      }catch(e){ reject(e); }
    };
    img.onerror = ()=>{ if(!done){ done=true; reject(new Error('load')); } };
    img.src = src;
    setTimeout(()=>{ if(!done){ done=true; reject(new Error('timeout')); } }, 6000);
  });
  const finish = (c)=>{ c.css = `rgb(${c.r},${c.g},${c.b})`; return c; };
  edgeCache[url] = read(url).then(finish)
    .catch(()=> read('https://images.weserv.nl/?url='+encodeURIComponent(url)+'&w=48&h=48').then(finish))
    .catch(()=> null);
  return edgeCache[url];
}
/* "#a1b2c3" → {r,g,b,css}. La mano del club pisa cualquier detección. */
function parseHex(hex){
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex||'').trim());
  if(!m) return null;
  const n = parseInt(m[1],16);
  const c = { r:(n>>16)&255, g:(n>>8)&255, b:n&255 };
  c.css = `rgb(${c.r},${c.g},${c.b})`;
  return c;
}
const rgbToHex = c => '#' + [c.r,c.g,c.b].map(x=>Math.max(0,Math.min(255,x|0)).toString(16).padStart(2,'0')).join('');

async function ensureEdgeColor(book){
  const mano = parseHex(book.spineColor);   // si lo eligieron a dedo, manda
  if(mano) return mano;
  if(book._edge) return book._edge;
  let c = await extractEdgeColor(book.portada);
  if(!c) c = book._color || await ensureColor(book);
  book._edge = c;
  return c;
}
/* tinta del título del lomo: la elegida a mano, o blanco/negro por contraste */
const spineInkOf = (b,c) => (b && b.spineInk) ? b.spineInk : contrastText(c);

const FALLBACK_COLORS = [
  {r:122,g:90,b:200}, {r:60,g:130,b:120}, {r:190,g:80,b:70},
  {r:200,g:150,b:60}, {r:70,g:110,b:170}, {r:150,g:70,b:120},
  {r:96,g:130,b:74}, {r:172,g:104,b:64},
];
function fallbackColor(seed){
  const c = FALLBACK_COLORS[hashStr(seed) % FALLBACK_COLORS.length];
  return { ...c, css:`rgb(${c.r},${c.g},${c.b})` };
}
async function ensureColor(book){
  if(book._color) return book._color;
  let c = await extractColor(book.portada);
  if(!c) c = fallbackColor(book.titulo || book.id);
  book._color = c;
  book._haloColor = `rgba(${c.r},${c.g},${c.b},0.55)`;
  return c;
}
/* blanco o negro según luminancia del color */
function contrastText(c){
  const lum = 0.299*c.r + 0.587*c.g + 0.114*c.b;
  return lum > 150 ? 'rgba(10,15,10,.88)' : 'rgba(255,255,255,.92)';
}

/* ============================================================
   LIBRO 3D — renderer
   opts: { size, mode:'cover'|'wrapped', still, tilt, baseY, onClick }
   ============================================================ */
function bookEl(book, opts={}){
  const size = opts.size || 170;
  const depth = Math.round(size*0.16);

  const scene = document.createElement('div');
  scene.className = 'book-scene';
  scene.style.setProperty('--w', size+'px');
  scene.style.setProperty('--d', depth+'px');

  const float = document.createElement('div');
  float.className = 'book-float' + (opts.still ? ' still' : '');

  const b = document.createElement('div');
  b.className = 'book3d';
  if(opts.baseY !== undefined) b.style.setProperty('--baseY', opts.baseY+'deg');

  const halo = document.createElement('div'); halo.className='book-halo';

  const cover = document.createElement('div'); cover.className='bf bf-cover';
  if(book.portada){
    const img = document.createElement('img');
    img.src = book.portada;
    img.alt = book.titulo;
    img.loading = 'lazy';
    img.draggable = false;                     // que arrastrar no "levante" la imagen (cursor X)
    img.onerror = ()=>{ img.remove(); cover.appendChild(noImgCover(book)); };
    cover.appendChild(img);
  } else {
    cover.appendChild(noImgCover(book));
  }

  const hinge = document.createElement('div'); hinge.className='bf-hinge';
  const glare = document.createElement('div'); glare.className='bf bf-glare';
  const back  = document.createElement('div'); back.className='bf bf-back';
  const spine = document.createElement('div'); spine.className='bf bf-spine';
  const pages = document.createElement('div'); pages.className='bf bf-pages';
  const top   = document.createElement('div'); top.className='bf bf-top';
  const bottom= document.createElement('div'); bottom.className='bf bf-bottom';

  // contratapa editorial: la sinopsis atrás, como un libro real (sólo en la ficha)
  if(opts.detail){
    back.classList.add('bf-back-detail');
    back.innerHTML = `<div class="bf-back-in">
      <div class="bf-back-t">${escapeHtml(book.titulo)}</div>
      <div class="bf-back-syn">${escapeHtml(book.sinopsis||'(sin sinopsis)')}</div>
      <div class="bf-back-meta">${[book.autor, book.anio, book.paginas?book.paginas+' págs':''].filter(Boolean).map(escapeHtml).join(' · ')}</div>
    </div>`;
    // el lomo escrito: MISMA tipografía y color que en la vault cerrada
    spine.classList.add('vb-solid');
    const st = document.createElement('div'); st.className = 'vb-title';
    const stSpan = document.createElement('span'); stSpan.textContent = book.titulo;
    st.appendChild(stSpan); spine.appendChild(st);
    if(typeof applySpineFont === 'function') applySpineFont(st, book, 1.35);
    scene._onEdge = (c)=>{
      if(!c) c = book._color || (typeof fallbackColor==='function' ? fallbackColor(book.titulo||book.id) : {r:60,g:60,b:60});
      if(typeof spineInkOf === 'function') spine.style.color = spineInkOf(book, c);
      const lum = 0.299*c.r + 0.587*c.g + 0.114*c.b;
      spine.classList.toggle('spine-light', lum <= 150);
    };
    if(typeof fitSpineTitle === 'function') setTimeout(()=>fitSpineTitle(st, stSpan, 0), 0);
  }

  b.append(halo, back, spine, pages, top, bottom, cover, hinge, glare);

  if(opts.mode === 'wrapped'){
    const wrap = document.createElement('div');
    wrap.className = 'book-wrap-cover';
    wrap.innerHTML = `<div class="wc-label">por leer</div>
      <div class="wc-title">${escapeHtml(book.titulo)}</div>
      <div class="wc-seal">✕</div>`;
    if(typeof applySpineFont === 'function') applySpineFont(wrap.querySelector('.wc-title'), book, 1.4);
    b.appendChild(wrap);
  }

  const shadow = document.createElement('div');
  shadow.className = 'book-shadow' + (opts.still ? ' still' : '');

  float.appendChild(b);
  scene.append(float, shadow);
  scene._book = b;
  scene._float = float;

  ensureColor(book).then(c=>{
    b.style.setProperty('--c', c.css);
    halo.style.setProperty('--halo', book._haloColor);
  });
  // el lomo continúa el color exacto del borde de la tapa
  ensureEdgeColor(book).then(c=>{
    if(c) b.style.setProperty('--sc', c.css);
    if(scene._onEdge) scene._onEdge(c);
  });

  if(opts.orbit) attachOrbit(scene, b, glare);
  else if(opts.tilt !== false) attachTilt(scene, b, glare);

  if(opts.onClick){
    scene.style.cursor='pointer';
    scene.addEventListener('click', ()=>opts.onClick(book, scene));
  }
  return scene;
}

function noImgCover(book){
  const d = document.createElement('div');
  d.className='book-noimg';
  d.innerHTML = `<div class="ni-title">${escapeHtml(book.titulo)}</div><div class="ni-rule"></div>`;
  if(typeof applySpineFont === 'function') applySpineFont(d.querySelector('.ni-title'), book, 1.25);
  return d;
}

/* tilt que sigue el puntero + brillo especular */
function attachTilt(scene, b, glare){
  scene.addEventListener('pointermove', (e)=>{
    if(e.pointerType==='touch') return;
    const r = scene.getBoundingClientRect();
    const px = (e.clientX - r.left)/r.width - .5;
    const py = (e.clientY - r.top)/r.height - .5;
    b.classList.add('snappy');
    b.style.setProperty('--tiltY', (px*30)+'deg');
    b.style.setProperty('--tiltX', (-py*15)+'deg');
    if(glare){
      glare.style.setProperty('--gx', ((px+.5)*100)+'%');
      glare.style.setProperty('--gy', ((py+.5)*100)+'%');
      glare.style.setProperty('--glare', '0.22');
    }
  });
  scene.addEventListener('pointerleave', ()=>{
    b.classList.remove('snappy');
    b.style.setProperty('--tiltY', '0deg');
    b.style.setProperty('--tiltX', '0deg');
    if(glare) glare.style.setProperty('--glare', '0');
  });
}

/* orbit: arrastrar para girar el libro 360° (y verle la contra con la sinopsis) */
function attachOrbit(scene, b, glare){
  let base = parseFloat(b.style.getPropertyValue('--baseY')) || 0;
  let tx = 0, dragging = false, lastX = 0, lastY = 0, moved = false;
  scene.classList.add('orbit');
  const move = (e)=>{
    if(!dragging) return;
    base += (e.clientX - lastX) * 0.6;
    tx = Math.max(-32, Math.min(32, tx - (e.clientY - lastY) * 0.3));
    lastX = e.clientX; lastY = e.clientY; moved = true;
    b.style.setProperty('--baseY', base + 'deg');
    b.style.setProperty('--tiltX', tx + 'deg');
    // ¿estamos mirando la contra? (baseY cerca de 180°) → apagar el brillo de la tapa
    if(glare){ const face = ((base % 360) + 360) % 360; glare.style.setProperty('--glare', (face>90 && face<270) ? '0' : '0.16'); }
  };
  const up = ()=>{ if(!dragging) return; dragging=false;
    b.classList.remove('libre'); b.classList.add('snappy');   // suelta: frena cortito
    scene.classList.toggle('grabbing', false);
    document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up);
    document.removeEventListener('pointercancel', up); };
  scene.addEventListener('dragstart', e=>e.preventDefault());   // nada de arrastrar la imagen
  scene.addEventListener('pointerdown', (e)=>{
    e.preventDefault();
    dragging = true; moved = false; lastX = e.clientX; lastY = e.clientY;
    // 'libre' apaga la transición: sin esto queda la de .55s por defecto y el
    // libro gira siempre atrasado respecto del dedo (se siente duro y trabado)
    b.classList.remove('snappy'); b.classList.add('libre');
    scene.classList.add('grabbing');
    // en el teléfono el dedo se sale del libro enseguida: con la captura los
    // eventos siguen llegando y el giro no se corta a mitad
    try{ scene.setPointerCapture(e.pointerId); }catch(err){}
    document.addEventListener('pointermove', move); document.addEventListener('pointerup', up);
    document.addEventListener('pointercancel', up);
  });
  // un toque/clic (sin arrastrar) da vuelta el libro media vuelta: tapa ↔ contra
  scene.addEventListener('click', ()=>{
    if(moved) return;
    base += 180; b.classList.add('snappy'); b.style.setProperty('--baseY', base + 'deg');
    if(glare){ const face = ((base % 360) + 360) % 360; glare.style.setProperty('--glare', (face>90 && face<270) ? '0' : '0.16'); }
  });
}

function unwrap(scene){
  Sound.fx.unwrap();
  scene._book.classList.add('unwrapped');
}

/* ============================================================
   APP — pantallas, overlays, ambiente, teclado, flowbar
   ============================================================ */
const App = {
  keys: {},

  show(html, opts={}){
    this.keys = {};
    // el telón se cuelga del body para conservar su position:fixed, así que
    // no se va solo al cambiar de pantalla: se limpia acá
    document.querySelectorAll("body > .sc-telon").forEach(e=>e.remove());
    const appEl = $('#app');
    /* Se van TODAS las pantallas que había, no sólo la que tenía .in.
       La clase .in la pone un doble requestAnimationFrame, así que una pantalla
       creada y reemplazada antes de ese cuadro —navegando rápido, o con la
       pestaña en segundo plano, donde rAF no corre— nunca la recibía y no se
       borraba nunca. Quedaba en el DOM sin .in ni .out, y una pantalla sin .out
       sigue en el flujo con min-height:100vh: cada una sumaba una pantalla
       entera de scroll de más. */
    appEl.querySelectorAll('.screen').forEach(old=>{
      old.classList.remove('in');
      old.classList.add('out');           // .out la saca del flujo además de ocultarla
      // sin ids: que los selectores no encuentren la pantalla saliente
      old.querySelectorAll('[id]').forEach(el=>el.removeAttribute('id'));
      old.removeAttribute('id');
      setTimeout(()=>old.remove(), 420);
    });
    const scr = document.createElement('div');
    scr.className = 'screen';
    scr.innerHTML = `<div class="wrap">${html}</div>`;
    appEl.appendChild(scr);
    requestAnimationFrame(()=>requestAnimationFrame(()=>scr.classList.add('in')));
    if(!opts.silent) Sound.fx.whoosh();
    window.scrollTo(0,0);
    return scr;
  },

  /* tiñe el fondo ambiente; sin args vuelve al default */
  ambient(a, b){
    const el = $('#ambient');
    el.style.setProperty('--am1', a || 'rgba(var(--rgb-amber),.055)');
    el.style.setProperty('--am2', b || 'rgba(22,64,32,.4)');
  },
};
function show(html, opts){ return App.show(html, opts); }

/* teclado global: overlays primero, después la pantalla */
document.addEventListener('keydown', (e)=>{
  const tag = document.activeElement && document.activeElement.tagName;
  if(tag==='TEXTAREA' || tag==='INPUT') return;
  const ovs = $$('.overlay.on');
  const ov = ovs[ovs.length-1];
  if(ov){
    if(e.key==='Enter' && tag!=='BUTTON'){
      const b = ov.querySelector('[data-enter]');
      if(b){ e.preventDefault(); b.click(); }
    }
    if(e.key==='Escape'){
      const b = ov.querySelector('[data-esc]');
      if(b) b.click();
    }
    return;
  }
  const fn = App.keys[e.key];
  if(fn) fn(e);
});

function overlay(html, cls=''){
  const ov = document.createElement('div');
  ov.className = 'overlay ' + cls;
  ov.innerHTML = html;
  document.body.appendChild(ov);
  requestAnimationFrame(()=>ov.classList.add('on'));
  return ov;
}
/* ---------- 🕊 los libros liberados ----------
   Un liberado sigue en State.vault: en la biblioteca se ve, en el juego no.
   Todo lo que arme una tanda para jugar —rescate, vasallaje, las ganas— tiene
   que pedir la lista por acá y no leer State.vault derecho, o el libro vuelve
   a entrar por la ventana. */
const estaLiberado = b => evCount(b,'liberaciones') > evCount(b,'regresos');
const bovedaEnJuego = () => (State.vault||[]).filter(b => !estaLiberado(b));
const bovedaLibres  = () => (State.vault||[]).filter(estaLiberado);
/* cuándo y de quién fue la última vez que se lo llevaron */
const ultimaLiberacion = b => evList(b,'liberaciones').slice(-1)[0] || null;

function closeOverlay(ov){
  ov.classList.remove('on');
  ov.classList.add('off');
  setTimeout(()=>ov.remove(), 380);
}

/* ---------- 🤔 preguntar antes de hacer algo que no se deshace ----------
   Quedaban dos confirm() del navegador sueltos (sacar una foto de la mesa,
   sacar un libro de la bóveda). El cuadrito gris del sistema corta el clima
   —tipografía del SO, botones en inglés según el idioma del navegador, y en
   el teléfono bloquea la pantalla entera— justo en el momento en que estás
   por hacer algo que no se deshace. Esta pregunta es del club: se cierra con
   Escape, se acepta con Enter y devuelve true/false como el confirm viejo,
   así reemplazarlo es cambiar una línea.

   tono:'peligro' pinta el botón de rojo; es para lo que destruye algo. */
function confirmar({ titulo, texto='', si='Sí', no='No', ojo='', tono='' } = {}){
  return new Promise(resolve=>{
    try{ Sound.fx.click(); }catch(e){}
    const ov = overlay(`
      <div class="ov-pop center cf-pop">
        ${ojo ? `<div class="eyebrow" style="color:var(--amber);">${escapeHtml(ojo)}</div>` : ''}
        <h2 class="serif cf-t">${escapeHtml(titulo||'¿Seguro?')}</h2>
        ${texto ? `<p class="lead cf-x">${texto}</p>` : ''}
        <div class="row mt-m">
          <button class="btn btn-ghost" data-esc data-cf="no">${escapeHtml(no)}</button>
          <button class="btn ${tono==='peligro'?'btn-danger':'btn-amber'}" data-enter data-cf="si">${escapeHtml(si)}</button>
        </div>
      </div>`);
    /* una sola salida para los cuatro caminos (los dos botones, Escape y el
       clic afuera): si cada uno cerrara por su cuenta, el que llegara segundo
       resolvería una promesa ya resuelta y dejaría el overlay colgado */
    let listo = false;
    const salir = v => {
      if(listo) return; listo = true;
      document.removeEventListener('keydown', tecla, true);
      closeOverlay(ov);
      resolve(v);
    };
    const tecla = e => {
      if(e.key === 'Escape'){ e.preventDefault(); e.stopPropagation(); salir(false); }
      if(e.key === 'Enter'){ e.preventDefault(); e.stopPropagation(); try{ Sound.fx.click(); }catch(e2){} salir(true); }
    };
    document.addEventListener('keydown', tecla, true);
    ov.addEventListener('click', e => {
      const b = e.target.closest('[data-cf]');
      if(b){ try{ Sound.fx.click(); }catch(e2){} return salir(b.dataset.cf === 'si'); }
      if(e.target === ov) salir(false);      // tocar el fondo es decir que no
    });
    /* el foco arranca en el botón seguro: si venís con el dedo no cambia nada,
       pero con teclado el Enter no te dispara lo irreversible de entrada */
    setTimeout(()=>{ const n = ov.querySelector('[data-cf="no"]'); if(n) n.focus(); }, 60);
  });
}

/* ---------- barra de progreso del ritual ---------- */
const Flow = {
  STEPS: ['Carga','Sorteo','Selección','Rescate','Descarte','El juego'],
  set(idx, note=''){
    const bar = $('#flowbar');
    bar.innerHTML = this.STEPS.map((s,i)=>`
      <div class="fb-step ${i<idx?'done':''} ${i===idx?'act':''}">
        <div class="fb-dot"></div><div class="fb-lab">${s}</div>
      </div>${i<this.STEPS.length-1?'<div class="fb-sep"></div>':''}`).join('')
      + `<div class="fb-note">${escapeHtml(note)}</div>`;
    bar.classList.add('on');
    const ab = $('#abortBtn'); if(ab) ab.classList.add('on');
  },
  hide(){
    $('#flowbar').classList.remove('on');
    const ab = $('#abortBtn'); if(ab) ab.classList.remove('on');
  },
};

/* ---------- brillitos ✦ ---------- */
function sparkleAt(x, y, n=6){
  for(let i=0;i<n;i++){
    const s = document.createElement('div');
    s.className='sparkle';
    s.textContent='✦';
    s.style.cssText = `left:${x + (Math.random()-.5)*140}px;top:${y + (Math.random()-.5)*120}px;
      color:${Math.random()<.5?'var(--amber)':'var(--bone)'};position:fixed;
      font-size:${10+Math.random()*16}px;animation-delay:${Math.random()*0.4}s;`;
    document.body.appendChild(s);
    setTimeout(()=>s.remove(), 1600);
  }
}
