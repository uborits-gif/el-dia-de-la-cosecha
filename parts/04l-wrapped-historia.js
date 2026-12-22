/* ============================================================
   🎞️ LAS PLACAS DEL WRAPPED — el año contado de a una cosa por vez

   El tablero (04j-anio.js) muestra todo junto y sirve para consultar. Esto es
   lo otro: una placa por dato, a pantalla completa, para mirarlo de a dos.

   ── Qué se calcula y qué está escrito ──
   Los números del club salen de la metadata cada vez que se abre: si puntúan
   un libro más, las placas se corrigen solas. Lo que NO puede salir de la
   metadata —qué hay dibujado en cada tapa, qué dicen los textos por dentro—
   está anotado a mano en WF_NOTAS, por año. Un año sin notas no tiene placas.

   ── El ranking ──
   Sale de contestar «¿cuál te gustó más?» de a dos libros, sólo con los del
   estante de honor que ya tienen puntaje: son unas 30 preguntas. Las estrellas
   quedan al costado para comparar, no ordenan nada (salvo desempatar). Después
   se puede corregir a mano, y mover un libro NO le cambia las estrellas.
   Lo que se va contestando queda en el teléfono; al mandarlo se guarda en
   State.sorter[año].final, que ya viaja por la nube con el resto del club:
   por eso le llega al otro teléfono sin tocar nada del sync.

   ⚠️ El overlay cuelga del <body>, nunca de #app: el look le pone un `filter`
   a sus contenedores y eso convierte los hijos fixed en absolutos.
   ============================================================ */

const WF_NOTAS = {
  '2026': {
    // tapas en las que el rojo es el color más fuerte (medido por píxeles)
    rojas: ['Dark Matter','Carrie','Distancia de rescate','El final se escribe solo','1984','Best Offer Wins',
            'Good material','Soy un gato','El perfume','Las esferas invisibles','Frankenstein'],
    animales: ['Pedro Páramo','Bajo este sol tremendo','Distancia de rescate','Martyr','Yesteryear',
               'La segunda venida de Hilda Bustamante','Soy un gato','Criaturas luminosas','El buen mal',
               'No silbes de noche','Las indignas','Dorayaki'],
    aves: ['Distancia de rescate','Dorayaki'],
    ojos: ['1984','172 horas en la luna','Los ojos son la mejor parte'],
    olvido: ['Confesión','Las gratitudes','Proyecto Hail Mary','We Were Liars'],
    primera: ['Yo que nunca supe de los hombres','Confesión','Proyecto Hail Mary','Las gratitudes','La vegetariana',
              'Dark Matter','We Were Liars','Pedro Páramo','Vamos a morir todos'],
    // contado sobre el texto de los doce libros, con sus variantes
    amor: 364, muerte: 1157,
  },
};

const WF = { el:null, i:0, y:'2026', placas:[], quien:null, orden:null, st:null, listo:false, editando:false,
             entrega:null, pr:null, anim:null, yoAntes:null };

/* ---------- las cuentas ---------- */
const wfTodos = () => [...(State.read||[]), ...(State.vault||[])];
const wfLibro = t => wfTodos().find(b => rutaSlug(b.titulo) === rutaSlug(t)) || null;
const wfLibros = ts => ts.map(wfLibro).filter(Boolean);
const wfMil = n => String(n).replace(/\B(?=(\d{3})+$)/g, '.');
const wfEst = n => (Math.round(n*10)/10).toString().replace('.', ',');
const wfProm = l => { const v = l.map(ratingAvg).filter(x=>x!=null); return v.length ? v.reduce((a,b)=>a+b,0)/v.length : null; };
const wfNum = n => ['Cero','Uno','Dos','Tres','Cuatro','Cinco','Seis','Siete','Ocho','Nueve','Diez','Once','Doce',
                    'Trece','Catorce','Quince'][n] || String(n);
/* a qué año pertenece un libro: el de su victoria, o el de su lectura. Sin
   esto, abrir el Wrapped de 2026 en marzo de 2027 lo llenaba de libros nuevos
   y le cambiaba el ranking a un año ya cerrado. Lo que no tiene ninguna fecha
   no se le puede negar a ningún año: entra en todos. */
const wfAnioDe = b => {
  // el que abre un año es de ese año, aunque haya jugado cosechas antes
  const ab = evList(b,"aperturas").map(e=>String(e.extra||"").match(/(20\d\d)/)).find(Boolean);
  if(ab) return ab[1];
  const p = parseFecha(winDate(b)); if(p) return String(p.y);
  const m = String(b.readDate||'').match(/(20\d\d)/); if(m) return m[1];
  const c = evList(b,'cosechas').map(e => parseFecha(e.fecha)).filter(Boolean)[0];
  return c ? String(c.y) : '';
};
const wfDelAnio = b => { const a = wfAnioDe(b); return !a || a === WF.y; };
/* los libros del año: todos los que se terminaron, tengan nota o no. Filtrar
   por nota dejaba afuera al último (que todavía no se puntuó) y con eso le daba
   el año a quien no lo ganó: 5 a 4 cuando en realidad iban 5 a 5. */
const wfPuntuados = () => (State.read||[]).filter(wfDelAnio);
const wfClave = nombre => ['a','b'].find(w => String(State.players[w]||'').toLowerCase() === nombre) || null;
const wfTrajo = (b, w) => String(b.traidoPor||'').toLowerCase() === String(State.players[w]||'').toLowerCase();
const wfDia = f => { const p = parseFecha(f); return p ? Date.UTC(p.y, p.m, p.d) : null; };

/* ---------- los rankings ---------- */
function wfFinales(){
  const R = sorterResultados();
  if(!R[WF.y]) R[WF.y] = {};
  if(!R[WF.y].final) R[WF.y].final = {};
  return R[WF.y].final;
}
const wfMandados = () => { const F = ((State.sorter||{})[WF.y]||{}).final || {}; return ['a','b'].filter(w => F[w]); };
const wfEstanLosDos = () => wfMandados().length === 2;
/* si después de mandar puntuaron otro libro, entra al final: el orden que
   alguien eligió a mano no se vuelve a barajar */
function wfOrdenDe(w){
  const libros = wfPuntuados();
  const F = (((State.sorter||{})[WF.y]||{}).final || {})[w];
  if(F && Array.isArray(F.orden)){
    const vistos = F.orden.map(id => libros.find(b => String(b.id) === String(id))).filter(Boolean);
    return [...vistos, ...libros.filter(b => !vistos.includes(b))];
  }
  const nota = b => { const v = ratingOf(b, State.players[w]); return v == null ? -1 : v; };
  return libros.slice().sort((x,z) => nota(z) - nota(x));
}
/* el ranking del año: el promedio de los dos. Se suman los puestos y gana el
   que sumó menos; si empatan, desempatan las estrellas. No es un tercer
   ranking que alguien hizo: es lo que dicen los dos juntos. */
function wfPromedio(){
  if(!wfEstanLosDos()) return [];
  const A = wfOrdenDe('a'), B = wfOrdenDe('b'), suma = b => A.indexOf(b) + B.indexOf(b);
  return wfPuntuados().slice().sort((x,z) => suma(x) - suma(z) || (ratingAvg(z)||0) - (ratingAvg(x)||0));
}
const wfLibroDelAnio = () => wfPromedio()[0] || null;

/* ---------- el ganador del año ----------
   No es quién puntuó mejor: es de quién se leyeron más libros. Si empatan en
   cantidad, gana el que eligió mejor —el promedio de estrellas de lo suyo—,
   que es la única forma de desempatar sin tirar una moneda. */
/* El que gana el año es el que va ganando el marcador, y el marcador es el del
   club (06e-stats.js): goles —libros suyos que se leyeron— más asistencias —el
   que lo rescató de la bóveda y después ganó—. No invento una cuenta aparte:
   si el Wrapped dijera otra cosa que el tablero, habría dos verdades. */
function wfGanador(){
  const rd = wfPuntuados();
  const mio = (b, w) => String(b || '').toLowerCase() === String(State.players[w] || '').toLowerCase();
  const dato = w => {
    const goles = rd.filter(b => wfTrajo(b, w));
    const asis = rd.filter(b => !wfTrajo(b, w) && mio(typeof ultimoRescate === 'function' ? ultimoRescate(b) : '', w));
    const v = goles.map(ratingAvg).filter(x => x != null);
    return { w, nombre: State.players[w] || (w === 'a' ? 'A' : 'B'),
             goles: goles.length, asis: asis.length, n: goles.length + asis.length,
             libros: [...goles, ...asis], prom: v.length ? v.reduce((a,b)=>a+b,0)/v.length : 0 };
  };
  const uno = dato('a'), dos = dato('b');
  const gana = uno.n !== dos.n ? (uno.n > dos.n ? uno : dos) : (uno.prom >= dos.prom ? uno : dos);
  return { uno, dos, gana, pierde: gana === uno ? dos : uno, empate: uno.n === dos.n };
}

/* ---------- lo que queda escrito en los libros ----------
   Dos bitácoras nuevas (ver META_FIELDS): `podio`, el puesto del año, y
   `aperturas`, el libro con el que arranca el año siguiente.
   ⚠️ Los objetos de libro se pisan enteros cuando baja la nube: hay que volver
   a buscarlos por id justo antes de escribirles, o el cambio se escribe en una
   copia huérfana y no viaja a ningún lado. */
const wfLimpia = t => String(t || '').replace(/[·|]/g, '-').trim();
const wfVivo = b => (b && typeof sorterLibroPorId === 'function' && sorterLibroPorId(b.id)) || b || null;
const WF_MEDALLAS = ['Oro', 'Plata', 'Bronce'];
const WF_PROX = () => String(+WF.y + 1);

const wfHayPodio = () => wfTodos().some(b => evList(b,'podio').some(e => String(e.quien||'').includes(WF.y)));
async function wfGuardarPodio(){
  const orden = wfPromedio();
  if(orden.length < 3 || wfHayPodio()) return false;
  const hoy = fechaHoy(), n = orden.length;
  orden.forEach((b, i) => {
    const libro = wfVivo(b); if(!libro) return;
    // el último también tiene título, y no es un consuelo
    const titulo = i === n-1 ? 'El peor' : (WF_MEDALLAS[i] || 'Puesto');
    evPush(libro, 'podio', { fecha:hoy, quien:`${titulo} ${WF.y}`, extra:`${i+1}º de ${n}` });
  });
  await persist();
  return true;
}
/* el libro que ya quedó elegido para abrir el año que viene, si hay */
function wfApertura(){
  const marca = 'abre ' + WF_PROX();
  return wfTodos().find(b => evList(b,'aperturas').some(e => String(e.extra||'').includes(marca))) || null;
}
/* Elegirlo no es sólo anotarlo: el libro sube al cuadro de honor como el que
   van a leer, igual que cuando gana una cosecha. Si se quedaba en la bóveda,
   el premio no se notaba en ningún lado. Lo fecha en el año que abre, no en
   el que se cierra, para que cuente en el Wrapped que viene. */
async function wfGuardarApertura(b, nombre){
  const libro = wfVivo(b); if(!libro || wfApertura()) return;
  evPush(libro, 'aperturas', { fecha:fechaHoy(), quien:wfLimpia(nombre), extra:`abre ${WF_PROX()}` });
  const entry = cleanBook(libro);
  entry.readDate = `ene ${WF_PROX()}`;        // el mes en que arranca; el día lo ponen ellos
  delete entry.inicio;                        // todavía no lo empezaron
  State.vault = (State.vault || []).filter(v => String(v.id) !== String(libro.id));
  State.read  = (State.read  || []).filter(r => String(r.id) !== String(libro.id));
  State.read.push(entry);
  await persist();
}
async function wfMandar(){
  const w = WF.quien;
  wfFinales()[w] = { orden: WF.orden.map(b => b.id), fecha: Date.now() };
  WF.editando = false;
  wfBorrador(w, null);
  await persistSorter();
}
/* lo que va contestando cada uno, guardado en el teléfono: si se corta la luz
   en la pregunta 25 no se arranca de cero. {st} mientras responde, {orden} al
   terminar. Si cambió la lista de libros, lo viejo ya no sirve. */
const wfClaveB = w => `cosecha:wf:${WF.y}:${State.players[w]}`;
function wfBorrador(w, d){
  try{ d ? localStorage.setItem(wfClaveB(w), JSON.stringify(d)) : localStorage.removeItem(wfClaveB(w)); }catch(e){}
}
function wfLeerBorrador(w){
  try{
    const d = JSON.parse(localStorage.getItem(wfClaveB(w)) || 'null'); if(!d) return null;
    const firma = l => l.map(String).sort().join(), hoy = firma(wfPuntuados().map(b=>b.id));
    if(d.orden) return firma(d.orden) === hoy ? d : null;
    if(!d.st || firma(d.st.items) !== hoy) return null;
    d.st.undo = []; return d;
  }catch(e){ return null; }
}

/* ---------- las piezas ---------- */
const wfTapa = (b, cls='', attr='') => b ? `<figure class="wf-tapa ${cls}"${attr}><span>${escapeHtml(b.titulo)}</span>${
  b.portada ? `<img src="${escapeHtml(b.portada)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}</figure>` : '';
/* el remate es la frase que cierra la placa y llega tarde, con el apagón */
const wfRemate = t => `<p class="wf-m wf-remate">${t}</p>`;
/* el ancho sale del alto disponible: la grilla nunca ocupa más de la mitad de la
   pantalla, tenga una fila o cuatro */
/* Una grilla con marca se mira en dos tiempos: primero se ven todas las tapas
   encendidas —el dato grande—, y recién después se apaga el resto y quedan las
   que importan. Por eso la clase viaja en data-m y no se aplica al pintar: la
   pone wfRevelar() unos segundos más tarde, junto con el remate. */
const wfGrilla = (l, cols, marca=null) => `<div class="wf-grilla${marca?' tarda':''}" style="--c:${cols};width:min(100%,${Math.round(46*cols/(1.5*Math.ceil(l.length/cols)))}vh)">${
  l.map(b => marca ? wfTapa(b, '', ` data-m="${marca(b)||''}"`) : wfTapa(b)).join('')}</div>`;
const wfBarras = (filas, max) => `<div class="wf-barras">${filas.map(([t,v,txt,cls])=>`
  <div class="wf-barra ${cls||''}"><div class="wf-barra-t"><span>${escapeHtml(t)}</span><b>${txt}</b></div>
  <div class="wf-barra-r"><i style="width:${Math.max(3, v/max*100)}%"></i></div></div>`).join('')}</div>`;
const wfE = n => `★&nbsp;${wfEst(n)}`;
/* la lista de un ranking. Con medallas sólo el promedio: los rankings sueltos
   son opiniones, el premio lo reparte el promedio. */
const wfPodioHTML = (lista, medallas = false) => `<ol class="wf-podio${medallas ? ' medallas' : ''}">${
  lista.map((b, i) => `<li><b>${medallas && i < 3 ? ['🥇','🥈','🥉'][i] : (i+1)}</b>${wfTapa(b)}<span>${escapeHtml(b.titulo)}</span></li>`).join('')}</ol>`;

/* ---------- el segundo tiempo de una placa ----------
   Primero se ve todo el montón —doce portadas con animales, veinte libros de
   más de 400 páginas—, y cuando el ojo ya lo recorrió entero se apaga lo que
   no cuenta y queda el dato chico: dos tienen aves, leyeron uno. Contar algo
   es eso: mostrar el conjunto y después recortarlo. */
function wfRevelar(){
  const caja = WF.el && WF.el.querySelector('.wf-in'); if(!caja) return;
  const grilla = caja.querySelector('.wf-grilla.tarda'), remate = caja.querySelector('.wf-remate');
  if(!grilla && !remate) return;
  const testigo = WF.anim = {};
  // cuanto más grande el montón, más tarda el ojo en recorrerlo
  const n = grilla ? grilla.children.length : 0;
  wfPaso(testigo, Math.min(3400, 1900 + n*70), ()=>{
    if(grilla){
      [...grilla.children].forEach((t, i) => wfPaso(testigo, i*45, ()=>{
        const m = t.dataset.m; if(m) t.classList.add(m);
      }));
      try{ Sound.fx.whoosh ? Sound.fx.whoosh() : Sound.fx.reveal(); }catch(e){}
    }
    if(remate) wfPaso(testigo, Math.min(700, n*45 + 180), ()=>{
      remate.classList.add('ver');
      try{ Sound.fx.reveal(); }catch(e){}
      wfAjustar();
    });
  });
}

/* ---------- los tomates ----------
   El último del ranking se lo ganó. Un tomate sale de abajo, llega a donde
   tocaron y revienta; la mancha queda. No se guarda en ningún lado: es para
   descargarse, no para el registro. */
function wfSplat(){
  try{
    Sound.noise({ dur:0.16, vol:0.3, lp:2600, hp:120, sweepTo:300 });
    Sound.tone({ freq:160, dur:0.12, type:'sine', vol:0.14, glideTo:60 });
  }catch(e){}
}
function tomatazo(caja, x, y){
  if(!caja) return;
  const r = caja.getBoundingClientRect();
  const px = x - r.left, py = y - r.top;
  const t = document.createElement('i');
  t.className = 'tom-vuela'; t.textContent = '🍅';
  t.style.cssText = `left:${px}px;top:${py}px;--dy:${Math.round(r.height - py + 90)}px;--g:${(Math.random()*60-30).toFixed(0)}deg`;
  caja.appendChild(t);
  setTimeout(()=>{
    t.remove();
    const m = document.createElement('u');
    m.className = 'tom-mancha';
    m.style.cssText = `left:${px}px;top:${py}px;--r:${Math.round(Math.random()*360)}deg;--s:${(0.8 + Math.random()*0.7).toFixed(2)}`;
    m.innerHTML = '<s></s><s></s><s></s><s></s>';
    caja.appendChild(m);
    wfSplat();
    const c = caja.querySelector('.tom-n');
    if(c) c.textContent = `${caja.querySelectorAll('.tom-mancha').length} tomatazos`;
  }, 330);
}
/* el mismo juguete, pero desde la ficha: el peor del año se lo gana todo el
   año, no sólo el rato que dura el Wrapped. Cuelga de body, como todo overlay:
   el look le pone filter a #app y eso rompe position:fixed. */
function abrirTomates(b){
  if(!b || document.querySelector('.tom-ov')) return;
  const ov = document.createElement('div');
  ov.className = 'tom-ov';
  ov.innerHTML = `<button class="tom-x" aria-label="Cerrar">✕</button>
    <div class="wf-tom" id="tomCaja"><p class="wf-l"><em>${escapeHtml(b.titulo)}</em></p>${wfTapa(b,'sola')}<b class="tom-n"></b></div>
    <p class="wf-s">Tirale todos los que quieras.</p>`;
  document.body.appendChild(ov);
  const caja = ov.querySelector('#tomCaja');
  caja.addEventListener('pointerdown', e => tomatazo(caja, e.clientX, e.clientY));
  const cerrar = ()=>{ ov.remove(); removeEventListener('keydown', tecla); };
  const tecla = e => { if(e.key === 'Escape') cerrar(); };
  ov.querySelector('.tom-x').addEventListener('click', cerrar);
  addEventListener('keydown', tecla);
}
/* el libro al que le toca: el último del podio del año que sea */
const libroDelTomate = () => [...(State.read||[])].find(b =>
  evList(b,'podio').some(e => /^el peor/i.test(String(e.quien||'')))) || null;

function wfPintarTomates(){
  const caja = document.querySelector('#wfTomates'); if(!caja) return;
  caja.insertAdjacentHTML('beforeend', '<b class="tom-n"></b>');
  const tirar = e => { const p = e.touches ? e.touches[0] : e; tomatazo(caja, p.clientX, p.clientY); };
  caja.addEventListener('pointerdown', tirar);
}

/* ---------- la memoria del año ----------
   Lo que queda escrito cuando el Wrapped llega al final: cómo estaba el club
   ese año. Ya no hay ceremonia de cierre aparte —el Wrapped ES el cierre—, y
   esta foto es con lo que el año que viene va a poder compararse.
   Vive en State.memoria y viaja por la nube (ver 04d-resumen.js). */
function wfMemoriaArmar(){
  const all = wfTodos(), rd = wfPuntuados(), G = wfGanador(), ap = wfApertura();
  const H = (typeof construirHistoria === 'function') ? construirHistoria() : [];
  const tr = (typeof tally === 'function') ? tally(all.flatMap(tropesOf))[0] : null;
  const ficha = (b, i) => ({ titulo:b.titulo, autor:b.autor||'', portada:b.portada||'',
                             puesto:i+1, nota:ratingAvg(b) });
  return {
    cerrado: fechaHoy(),
    jugadores: { a:State.players.a, b:State.players.b },
    libros: all.length, leidos: rd.length, boveda: (State.vault||[]).length,
    paginas: rd.reduce((s,b) => s + (numOf(b.paginas)||0), 0),
    cosechas: H.filter(j => j.tipo !== 'vasallaje' && j.libros.length > 1).length,
    vasallajes: H.filter(j => j.tipo === 'vasallaje').length,
    nota: wfProm(rd),
    trope: tr ? tr[0] : '',
    fotos: (State.fotos||[]).length,
    trajo: ['a','b'].map(w => ({ quien:State.players[w], libros:rd.filter(b => wfTrajo(b,w)).length,
                                 nota:wfProm(rd.filter(b => wfTrajo(b,w))) })),
    ganador: G.gana.nombre,
    podio: wfPromedio().map(ficha),
    rankings: ['a','b'].map(w => ({ quien:State.players[w], orden:wfOrdenDe(w).map(b => b.titulo) })),
    abre: ap ? { titulo:ap.titulo, quien:evQuien(ap,'aperturas') || G.gana.nombre } : null,
  };
}
async function wfGuardarMemoria(){
  if(!wfEstanLosDos() || typeof persistMemoria !== 'function') return false;
  const M = memoriaTodos(), antes = M[WF.y] ? JSON.stringify(M[WF.y]) : '';
  // la fecha de cierre es la del primer cierre, no la de la última vez que lo miraron
  const nueva = wfMemoriaArmar();
  if(M[WF.y] && M[WF.y].cerrado) nueva.cerrado = M[WF.y].cerrado;
  if(JSON.stringify(nueva) === antes) return false;   // nada cambió: no se sube de gusto
  M[WF.y] = nueva;
  await persistMemoria();
  return true;
}

/* ---------- la apertura: redoble de premiación ----------
   Sintetizado como todo lo demás: timbal, metales y platillo. */
function wfGala(){
  try{
    for(let i = 0; i < 16; i++)                                   // el redoble
      Sound.tone({ freq:56 + Math.random()*10, dur:0.1, type:'sine', vol:0.04 + i*0.006, delay:i*0.065 });
    const acorde = (fs, t, dur, vol) => fs.forEach(f => Sound.tone({ freq:f, dur, type:'sawtooth', vol, delay:t, wet:.5 }));
    acorde([261.63, 329.63, 392.00], 1.05, 0.45, 0.045);          // los metales
    acorde([349.23, 440.00, 523.25, 698.46], 1.5, 1.1, 0.05);
    Sound.noise({ dur:1.8, vol:0.05, lp:13000, hp:5200, delay:1.5, wet:.7 });   // el platillo
  }catch(e){}
}

/* ---------- las fotos del año ----------
   Van al principio y a propósito: antes de cualquier número, las caras. */
function wfPintarFotos(){
  const c = document.querySelector('#wfFotos'); if(!c) return;
  const fotos = wfFotosDelAnio();
  c.innerHTML = `<p class="wf-m">Así fue el año.</p>
    <div class="wf-fotos">${fotos.map((f, i) => `<figure class="wf-foto${i ? '' : ' ver'}">
      <img src="${escapeHtml(f.src)}" alt="">
      <figcaption>${escapeHtml([f.fecha, f.lugar, f.libro].filter(Boolean).join(' · '))}</figcaption>
    </figure>`).join('')}</div>`;
  const els = [...c.querySelectorAll('.wf-foto')], testigo = WF.anim = {};
  els.forEach((el, i) => i && wfPaso(testigo, i*1800, ()=>{
    els.forEach(x => x.classList.remove('ver'));
    el.classList.add('ver');
    try{ Sound.fx.pasarPagina(); }catch(e){}
  }));
}
/* hasta doce: con las treinta la tanda se hace eterna y deja de emocionar */
function wfFotosDelAnio(){
  const todas = (State.fotos || [])
    .filter(f => !f.fecha || String(f.fecha).includes(WF.y))
    .sort((x, z) => (fechaOrd(x.fecha)||0) - (fechaOrd(z.fecha)||0));
  const paso = Math.max(1, Math.ceil(todas.length / 12));
  return todas.filter((_, i) => i % paso === 0).slice(0, 12);
}

/* ============================================================
   EL GUION
   Cada placa: { s: sección, p: paleta, h: contenido }.
   ============================================================ */
function wfGuion(){
  const N = WF_NOTAS[WF.y], all = wfTodos(), rd = wfPuntuados();
  const con = t => all.filter(b => tropesOf(b).includes(t));
  const ev = (b,k) => evList(b,k);
  const criterio = c => rd.filter(b => ev(b,'elegidos').some(e => e.quien === c));
  const enLeidos = b => (State.read||[]).includes(b);
  const u = wfClave('uri'), m = wfClave('maru');
  const nU = State.players[u]||'Uri', nM = State.players[m]||'Maru';
  const de = (w, l=all) => l.filter(b => wfTrajo(b, w));
  const P = [];
  const add = (s, p, h, x={}) => P.push({ s, p, h, ...x });
  const largo = t => `<p class="wf-l">${t}</p>`, medio = t => `<p class="wf-m">${t}</p>`, chico = t => `<p class="wf-s">${t}</p>`;
  const cifra = t => `<p class="wf-n">${t}</p>`;

  /* --- arranque --- */
  add(0,'lima', cifra(WF.y) + largo('Un club.<br>Dos personas.') + chico('Tocá para seguir'));
  if(wfFotosDelAnio().length) add(0,'noche', '<div id="wfFotos"></div>', {tipo:'fotos', denso:1});
  add(0,'hueso', medio('Todo empezó el 27 de febrero.') + wfTapa(wfLibro('Yo que nunca supe de los hombres'),'sola'));
  add(0,'noche', cifra(all.length) + largo('libros pasaron por la mesa.'));
  add(0,'cielo', medio('Terminaron') + cifra(rd.length) + largo(`${wfMil(rd.reduce((s,b)=>s+(numOf(b.paginas)||0),0))} páginas.`));

  /* --- cómo eligen --- */
  add(1,'rosa', largo('¿Se puede juzgar un libro por la portada?') +
    '<div class="wf-bots"><button class="wf-bot" data-sigue>Sí</button><button class="wf-bot" data-sigue>No</button></div>');
  const cr = [['La portada','portada'],['El título','titulo'],['La sinopsis','sinopsis']].map(([t,c]) => [t, wfProm(criterio(c))]).filter(x=>x[1]!=null);
  add(1,'rosa', largo('Ustedes sí.') + medio('Lo que les gustó cada libro, según lo que vieron al elegirlo:') +
    wfBarras(cr.map(([t,v],i)=>[t, v, wfE(v), i?'':'fuerte']), 5));
  const rojas = wfLibros(N.rojas), anim = wfLibros(N.animales), ojos = wfLibros(N.ojos);
  const aves = anim.filter(b => N.aves.includes(b.titulo));
  add(1,'rojo', medio('El color del año:') + cifra('rojo') + wfGrilla(rojas, 4) + wfRemate(`El más fuerte en ${rojas.length} portadas.`), {denso:1});
  add(1,'ambar', largo(`${anim.length} portadas tienen animales.`) + wfGrilla(anim, 4, b => aves.includes(b)?'marca':'baja') +
    wfRemate(`${aves.length === 1 ? 'Solo una, un ave' : `Solo ${wfNum(aves.length).toLowerCase()}, aves`}.`), {denso:1});
  add(1,'noche', largo(`${wfNum(ojos.length)} portadas son un ojo gigante.`) + wfGrilla(ojos, 3));
  const osc = con('Oscuro').length;
  add(1,'noche', medio('El trope del año:') + cifra('oscuro') + largo(`${osc} de ${all.length} libros.`));
  const esc = con('Escalofriante');
  add(1,'bosque', medio('El que menos les gusta:') + largo('Escalofriante.') + cifra(wfE(wfProm(esc))) + medio(`Igual trajeron ${esc.length}.`));
  const rom = con('Romance');
  if(!rom.some(enLeidos)) add(1,'rosa', largo(`Llevaron ${wfNum(rom.length).toLowerCase()} romances a la mesa.`) +
    wfGrilla(rom, 4, ()=>'baja') + wfRemate('No leyeron ninguno.'), {denso:1});
  const gordos = all.filter(b => (numOf(b.paginas)||0) >= 400), gl = gordos.filter(enLeidos);
  if(gl.length === 1) add(1,'hueso', largo(`${gordos.length} libros de más de 400 páginas.`) +
    wfGrilla(gordos, 5, b => enLeidos(b)?'marca':'baja') + wfRemate('Leyeron uno.'), {denso:1});
  const arg = all.filter(b => /argentina/i.test(b.pais||'')), al = arg.filter(enLeidos);
  if(al.length === 1) add(1,'cielo', largo(`${arg.length} libros argentinos.`) +
    wfGrilla(arg, 4, b => enLeidos(b)?'marca':'baja') + wfRemate(`Leyeron uno. Le pusieron ${wfE(ratingAvg(al[0]))}.`), {denso:1});

  /* --- la bóveda --- */
  const res = all.reduce((s,b) => s + ev(b,'rescates').length, 0);
  const resL = rd.filter(b => ev(b,'rescates').length);
  if(resL.length === 1) add(2,'ambar', largo(`Rescataron libros ${res} veces.`) + wfTapa(resL[0],'sola') +
    largo(`Leyeron uno.<br>Le pusieron ${wfE(ratingAvg(resL[0]))}.`));
  const camp = (State.read||[]).filter(b => ev(b,'victorias').some(e => /vasallaje/i.test(e.quien)));
  const nadie = camp.filter(b => !ev(b,'elegidos').length);
  add(2,'noche', largo(`${wfNum(camp.length)} campeones de vasallaje.`) + wfGrilla(camp, 3, b => nadie.includes(b)?'marca':'baja') +
    wfRemate(`A ${wfNum(nadie.length).toLowerCase()} no los había elegido nadie en su cosecha.`), {denso:1});
  /* la que más veces fue a la mesa sin ganar nunca: sale de las bitácoras, así
     que el año que viene va a ser otra sin tocar una línea */
  const porfiado = all.filter(b => !ev(b,'victorias').length && ev(b,'cosechas').length >= 3)
    .sort((x,z) => ev(z,'cosechas').length - ev(x,'cosechas').length)[0];
  if(porfiado){
    const n = ev(porfiado,'cosechas').length;   // todas, con fecha o sin ella: la ficha las cuenta igual
    add(2,'violeta', wfTapa(porfiado,'sola') + medio(`<em>${escapeHtml(porfiado.titulo)}</em> fue a`) + cifra(wfNum(n).toLowerCase()) +
      largo('cosechas.') + wfRemate('No ganó ninguna.' + (porfiado.traidoPor ? ` Y ${escapeHtml(porfiado.traidoPor)} la sigue llevando.` : '')));
  }
  const pp = wfLibro('Pedro Páramo');
  if(pp){ const d0 = wfDia((ev(pp,'cosechas')[0]||{}).fecha), d1 = wfDia((ev(pp,'victorias')[0]||{}).fecha);
    if(d0 && d1) add(2,'hueso', wfTapa(pp,'sola') + medio('esperó') + cifra(Math.round((d1-d0)/864e5)) + largo('días para ganar.')); }
  const co = wfLibro('Condenada'), va = wfLibro('Vamos a morir todos');
  const fin = co ? ev(co,'puestos').filter(e => /^final$/i.test(e.extra)).length : 0;
  if(co) add(2,'rojo', wfTapa(co,'sola') + largo(`Llegó a ${wfNum(fin).toLowerCase()} finales.`) + largo(`Perdió las ${wfNum(fin).toLowerCase()}.`));
  if(co && va){
    add(2,'noche', medio('Octubre') + `<div class="wf-duelo">${wfTapa(co,'marca')}${wfTapa(va,'baja')}</div>` + largo('<em>Condenada</em> eliminó a <em>Vamos a morir todos</em>.'));
    add(2,'lima', medio('Diciembre. La final.') + `<div class="wf-duelo">${wfTapa(co,'baja')}${wfTapa(va,'marca')}</div>` + largo('Ganó <em>Vamos a morir todos</em>.'));
  }

  /* --- lo que leyeron --- */
  const rap = rd.filter(b => numOf(b.diasLectura)).sort((x,z) => numOf(x.diasLectura)-numOf(z.diasLectura))[0];
  if(rap) add(3,'ambar', medio('El más rápido:') + wfTapa(rap,'sola') + cifra(numOf(rap.diasLectura)) + largo('días.'));
  const tarde = rd.filter(b => wfDia(winDate(b)) >= wfDia('29 ago 2026'));   // ojo: fechaOrd cuenta los meses desde 0
  if(tarde.length && tarde.every(b => ratingAvg(b) <= 3)) add(3,'bosque', largo('Desde fines de agosto, ningún libro pasó de ★&nbsp;3.') + wfGrilla(tarde, 4));
  add(3,'violeta', medio('Tema del año:') + `<p class="wf-n wf-borra">${[...'olvidarse'].map((c,i)=>`<i style="--k:${i}">${c}</i>`).join('')}</p>`);
  const olv = wfLibros(N.olvido), resto = rd.filter(b => !olv.includes(b));
  add(3,'violeta', largo(`${wfNum(olv.length)} libros donde alguien pierde la memoria.`) + wfGrilla(olv, 2), {denso:1});
  add(3,'violeta', largo('Y son los que más les gustaron.') + wfBarras([['Con olvido', wfProm(olv), wfE(wfProm(olv)),'fuerte'],['El resto', wfProm(resto), wfE(wfProm(resto))]], 5));
  const pri = rd.filter(b => N.primera.includes(b.titulo)), ter = rd.filter(b => !pri.includes(b));
  add(3,'cielo', largo('Les gusta que les hablen en primera persona.') + wfBarras([['Primera persona', wfProm(pri), wfE(wfProm(pri)),'fuerte'],['Tercera persona', wfProm(ter), wfE(wfProm(ter))]], 5));
  add(3,'noche', medio('Los libros que leyeron dicen “amor”') + `<p class="wf-n chica">${wfMil(N.amor)}</p>` + medio('veces. Y “muerte”,') + cifra(wfMil(N.muerte)));
  add(3,'noche', '<div class="wf-luna"></div>' + largo('Un libro pasa en la luna.') + medio('<em>Pedro Páramo</em> la nombra casi igual de seguido.'));

  /* --- los dos --- */
  if(u && m){
    const dU = de(u), dM = de(m), t = (l,x) => l.filter(b => tropesOf(b).includes(x)).length;
    add(4,'hueso', largo(`${escapeHtml(nU)} trae emotivos.`) + medio(`${t(dU,'Emotivo')} de ${dU.length} libros.`) +
                   largo(`${escapeHtml(nM)} trae oscuros.`) + medio(`${t(dM,'Oscuro')} de ${dM.length} libros.`));
    add(4,'rojo', largo('Libros con acción.') + `<div class="wf-vs"><div><b>${t(dU,'Lleno de acción')}</b><span>${escapeHtml(nU)}</span></div><div><b>${t(dM,'Lleno de acción')}</b><span>${escapeHtml(nM)}</span></div></div>`);
    const comunes = [...new Set(dU.map(b => b.autor))].filter(a => a && dM.some(b => b.autor === a));
    if(comunes.length) add(4,'bosque', largo(`${wfNum(comunes.length)} autores que trajeron los dos.`) +
      `<div class="wf-pares">${comunes.map(a => `<div>${wfTapa(dU.find(b=>b.autor===a))}${wfTapa(dM.find(b=>b.autor===a))}<span>${escapeHtml(a)}</span></div>`).join('')}</div>`, {denso:1});
    add(4,'ambar', largo('Vasallajes ganados.') + `<div class="wf-vs"><div><b>${de(m,camp).length}</b><span>${escapeHtml(nM)}</span></div><div><b>${de(u,camp).length}</b><span>${escapeHtml(nU)}</span></div></div>`);
    const dif = b => Math.abs(ratingOf(b,nU) - ratingOf(b,nM));
    const gr = rd.filter(b => ratingOf(b,nU)!=null && ratingOf(b,nM)!=null).sort((x,z) => dif(z)-dif(x))[0];
    if(gr) add(4,'cielo', medio('Lo que más los separó:') + wfTapa(gr,'sola') +
      `<div class="wf-vs chico"><div><b>${wfE(ratingOf(gr,nU))}</b><span>${escapeHtml(nU)}</span></div><div><b>${wfE(ratingOf(gr,nM))}</b><span>${escapeHtml(nM)}</span></div></div>`);
    const suyo = l => { const v = l.map(b => ratingOf(b,nU)).filter(x=>x!=null); return v.length ? v.reduce((a,b)=>a+b,0)/v.length : null; };
    const s1 = suyo(de(u,rd)), s2 = suyo(de(m,rd));
    if(s1!=null && s2!=null && s2 > s1) add(4,'lima', largo(`${escapeHtml(nU)}, tus libros no son tus favoritos.`) +
      wfBarras([['Los tuyos', s1, wfE(s1)],[`Los de ${nM}`, s2, wfE(s2),'fuerte']], 5));
  }

  /* --- el ranking --- */
  add(5,'noche', largo(`${wfNum(rd.length)} libros.`) + largo('Solo uno puede ser el primero.'));
  add(5,'violeta', '<div id="wfRank"></div>', {tipo:'rank', denso:1});
  add(5,'lima', largo('Los dos rankings están adentro.'), {tipo:'enviado'});
  if(wfEstanLosDos()){
    /* primero el de cada uno y recién después el promedio: ver el propio al
       lado del del otro antes de que se mezclen es la mitad de la gracia */
    ['a','b'].forEach(w => add(5, w === 'a' ? 'cielo' : 'rosa',
      medio(`El ranking de ${escapeHtml(State.players[w])}`) + wfPodioHTML(wfOrdenDe(w)), {denso:1}));
    add(5,'lima', medio(`El promedio de los dos.<br>El ranking del club ${WF.y}.`) +
      wfPodioHTML(wfPromedio(), true), {tipo:'promedio', denso:1});
  }
  const la = wfLibroDelAnio();
  if(la){
    const f0 = (ev(la,'cosechas')[0]||{}).fecha;
    const solo = ev(la,'cosechas').length > 1 && !ev(la,'elegidos').some(e => e.fecha === f0);
    add(5,'lima', medio(`🥇 Oro ${WF.y}. El libro del año.`) + wfTapa(la,'sola grande') + `<p class="wf-l"><em>${escapeHtml(la.titulo)}</em></p>` + (solo ? medio('La primera noche no lo eligió nadie.') : ''));
    const peor = wfPromedio()[wfPromedio().length-1];
    if(peor && peor !== la) add(5,'hueso', medio(`🍅 El peor de ${WF.y}.`) +
      `<div id="wfTomates" class="wf-tom"><p class="wf-l"><em>${escapeHtml(peor.titulo)}</em></p>${wfTapa(peor,'sola')}</div>` +
      chico('Tocalo. Tirale todos los que quieras.'), {tipo:'tomates', quieto:1});
  } else add(5,'lima', largo('El libro del año.') + medio('Se abre cuando lleguen los dos rankings.'));

  /* --- el premio del año --- */
  if(wfEstanLosDos()){
    const G = wfGanador(), ap = wfApertura();
    add(6,'noche', largo('Falta una cosa.') + medio('¿De quién se leyeron más libros este año?') +
      largo(`¿De ${escapeHtml(G.uno.nombre)}<br>o de ${escapeHtml(G.dos.nombre)}?`) + chico('Tocá para saberlo'));
    add(6,'ambar', '<div id="wfGana"></div>', {tipo:'gana', denso:1});
    add(6,'violeta', '<div id="wfPremio"></div>', {tipo:'premio', denso:1, ancho:1, quieto:1});
    if(ap) add(6,'lima', medio(`El primer libro de ${WF_PROX()}:`) + wfTapa(ap,'sola grande') +
      `<p class="wf-l"><em>${escapeHtml(ap.titulo)}</em></p>` +
      medio(`Lo eligió <b>${escapeHtml(evQuien(ap,'aperturas') || G.gana.nombre)}</b>.`));
  }

  /* --- cierre --- */
  add(7,'noche', '<canvas id="wfAfiche" width="1080" height="1920" role="img" aria-label="Afiche del año para compartir"></canvas><div class="wf-bots"><button class="wf-bot" id="wfCompartir">Compartir</button></div>', {tipo:'afiche', denso:1});
  add(7,'lima', largo('Nos vemos en la próxima cosecha.') + '<div class="wf-bots"><button class="wf-bot" id="wfFin">Cerrar</button></div>');
  return P;
}

/* ============================================================
   EL REPRODUCTOR
   ============================================================ */
const wfTieneAnio = y => !!WF_NOTAS[String(y)];
function wfAbrir(y){
  if(WF.el) return;
  WF.y = String(y || '2026'); if(!WF_NOTAS[WF.y]) return;
  // siempre se pregunta quién sos, aunque el teléfono ya lo sepa: el Wrapped se
  // mira de a dos y el mismo teléfono pasa de mano
  Object.assign(WF, { i:0, quien:null, orden:null, st:null, listo:false, editando:false, tocado:false,
                      entrega:null, pr:null, anim:null });
  // el teléfono pasa de mano durante el Wrapped, pero el muro no tiene por qué
  // enterarse: al cerrar vuelve a ser de quien era
  WF.yoAntes = (typeof yoValido === 'function') ? yoValido() : null;
  const el = document.createElement('div');
  el.className = 'wf'; el.setAttribute('role','dialog'); el.setAttribute('aria-label', 'Wrapped ' + WF.y);
  el.innerHTML = `<div class="wf-prog"></div>
    <button class="wf-x" aria-label="Cerrar">✕</button><div class="wf-placa" aria-live="polite"></div>
    <button class="wf-ant" aria-label="Placa anterior">‹</button><button class="wf-sig" aria-label="Placa siguiente">›</button>`;
  document.body.appendChild(el); WF.el = el;
  document.documentElement.style.overflow = 'hidden';
  el.querySelector('.wf-x').addEventListener('click', wfCerrar);
  el.querySelector('.wf-ant').addEventListener('click', ()=>wfIr(-1));
  el.querySelector('.wf-sig').addEventListener('click', ()=>wfIr(1));
  el.querySelector('.wf-placa').addEventListener('click', e=>{
    // las placas `quieto` no pasan al tocarlas: adentro está el premio y un
    // toque al aire se llevaba por delante toda la ceremonia
    if(e.target.closest('button,#wfRank,#wfPremio') || (WF.placas[WF.i]||{}).quieto) return;
    wfIr(e.clientX < innerWidth*.3 ? -1 : 1);
  });
  addEventListener('keydown', wfTecla, true);
  addEventListener('hashchange', wfHash);
  wfGala();
  wfRefrescar();
}
function wfCerrar(){
  if(!WF.el) return;
  WF.el.remove(); WF.el = null;
  document.documentElement.style.overflow = '';
  removeEventListener('keydown', wfTecla, true);
  removeEventListener('hashchange', wfHash);
  WF.anim = null;
  if(typeof yoSoy === 'function') yoSoy(WF.yoAntes || null);
  if(/\/ver$/.test(location.hash)) screenWrapped(WF.y);
}
/* el botón «atrás» del teléfono es la forma natural de salir: sin esto cambiaba
   la pantalla de abajo y las placas quedaban tapando todo */
function wfHash(){ if(!/\/ver$/.test(location.hash)) wfCerrar(); }
function wfTecla(e){
  if(e.key === 'Escape'){ e.preventDefault(); e.stopPropagation(); wfCerrar(); return; }
  if(e.target.closest && e.target.closest('.wf-lista')) return;
  const duelo = WF.el.querySelector('.wf-elige');
  if(duelo && /^Arrow(Left|Right)$/.test(e.key)){ e.preventDefault(); e.stopPropagation(); wfResponder(e.key==='ArrowLeft'?'a':'b'); return; }
  if(e.key === 'ArrowRight' || e.key === 'ArrowLeft'){ e.preventDefault(); e.stopPropagation(); wfIr(e.key==='ArrowRight'?1:-1); }
}
function wfIr(d){
  const n = WF.i + d;
  if(n < 0 || n >= WF.placas.length || WF.editando) return;
  // la placa de «enviado» no se alcanza sin haber mandado: sería mentira
  const sin = WF.placas[n].tipo === 'enviado' && !(WF.quien && wfMandados().includes(WF.quien));
  WF.i = sin ? n + d : n;
  wfPintar();
}
/* se llama al abrir y cada vez que baja algo de la nube. Con el ranking a medio
   editar no se toca nada: la nube no te puede barajar lo que estás ordenando */
function wfRefrescar(){
  if(!WF.el || WF.editando || (WF.st && !WF.st.fin)) return;
  if(wfTodos().length < 20){
    WF.el.dataset.p = 'lima'; WF.el.querySelector('.wf-placa').innerHTML = '<div class="wf-in"><p class="wf-l">Bajando el club…</p></div>'; return;
  }
  WF.placas = wfGuion();
  WF.i = Math.min(WF.i, WF.placas.length-1);
  wfPintar();
}
function wfPintar(){
  const p = WF.placas[WF.i], el = WF.el; if(!p || !el) return;
  WF.anim = null;                                   // lo que estaba animando ya no manda
  el.dataset.p = p.p;
  const caja = el.querySelector('.wf-placa');
  caja.scrollTop = 0;
  caja.innerHTML = `<div class="wf-in${p.denso?' denso':''}${p.ancho?' ancho':''}">${p.h}</div>`;
  // una barra por sección, y las secciones cambian según lo que haya pasado:
  // mientras falte un ranking, el premio todavía no existe
  const secs = [...new Set(WF.placas.map(x=>x.s))];
  const prog = el.querySelector('.wf-prog');
  if(prog.children.length !== secs.length) prog.innerHTML = '<i><b></b></i>'.repeat(secs.length);
  prog.querySelectorAll('i').forEach((s,k)=>{
    const idx = WF.placas.map((x,i)=>x.s===secs[k]?i:-1).filter(i=>i>=0);
    const v = WF.i > idx[idx.length-1] ? 1 : WF.i < idx[0] ? 0 : (WF.i-idx[0]+1)/idx.length;
    s.style.flexGrow = idx.length; s.firstChild.style.width = v*100 + '%';
  });
  el.querySelector('.wf-ant').disabled = WF.i === 0;
  el.querySelector('.wf-sig').disabled = WF.i === WF.placas.length-1;
  caja.querySelectorAll('[data-sigue]').forEach(b => b.addEventListener('click', ()=>wfIr(1)));
  const f = caja.querySelector('#wfFin'); if(f) f.addEventListener('click', wfCerrar);
  wfAjustar(); if(document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(wfAjustar);
  wfRevelar();
  if(p.tipo === 'fotos') wfPintarFotos();
  if(p.tipo === 'tomates') wfPintarTomates();
  if(p.tipo === 'rank') wfPintarRank();
  if(p.tipo === 'afiche') wfAfiche();
  // el podio se escribe al verlo, no al calcularlo: hasta que no lo miran los
  // dos juntos no es el ranking del año, es una cuenta
  if(p.tipo === 'promedio') wfGuardarPodio().then(wfGuardarMemoria);
  if(p.tipo === 'gana') wfPintarGana();
  if(p.tipo === 'premio') wfPintarPremio();
}

/* las cifras no parten renglón: si no entran a lo ancho, se achican */
function wfAjustar(){
  if(!WF.el) return;
  WF.el.querySelectorAll('.wf-n,.wf-vs b').forEach(n=>{
    n.style.fontSize = '';
    const r = n.scrollWidth / Math.max(1, n.clientWidth);
    if(r > 1) n.style.fontSize = Math.floor(parseFloat(getComputedStyle(n).fontSize) / r * .98) + 'px';
  });
}

/* ---------- la placa del ranking ----------
   Cuatro momentos: quién sos → sé honesto → las preguntas → tu lista. */
function wfPintarRank(){
  const c = document.querySelector('#wfRank'); if(!c) return;
  const w = WF.quien;
  /* el que terminó no sigue solo: el teléfono cambia de mano acá y el Wrapped
     no avanza hasta que están los dos rankings */
  if(WF.entrega){
    const otro = WF.entrega, n = escapeHtml(State.players[otro] || '');
    c.innerHTML = `<p class="wf-l">Listo, ${escapeHtml(State.players[w] || '')}.</p>
      <p class="wf-m">Ahora le toca a <b>${n}</b>.<br>Pasale el teléfono: esto se mira de a dos.</p>
      <div class="wf-bots"><button class="wf-bot" id="wfPaso">Soy ${n}</button></div>`;
    c.querySelector('#wfPaso').addEventListener('click', ()=>{
      try{ Sound.fx.click(); }catch(e){}
      WF.entrega = null; wfSoy(otro, true);
    });
    return;
  }
  if(!w){
    const n = k => escapeHtml(State.players[k]);
    c.innerHTML = `<p class="wf-l">¿Sos ${n('a')} o sos ${n('b')}?</p><div class="wf-bots">${['a','b'].map(k=>`<button class="wf-bot" data-w="${k}">${n(k)}</button>`).join('')}</div>`;
    c.querySelectorAll('[data-w]').forEach(b => b.addEventListener('click', ()=>wfSoy(b.dataset.w)));
    return;
  }
  if(WF.listo) return wfPintarLista(c);
  if(WF.st) return wfPintarDuelo(c);
  const nombre = State.players[w];
  c.innerHTML = `<p class="wf-l">${escapeHtml(nombre)}, necesito que seas ${/^maru/i.test(nombre) ? 'honesta' : 'honesto'}.</p>
    <p class="wf-m">Te muestro dos libros. Vos decís cuál te gustó más.</p>
    <div class="wf-bots"><button class="wf-bot" id="wfDale">Dale</button></div>`;
  c.querySelector('#wfDale').addEventListener('click', ()=>{
    WF.st = sorterCrear(wfPuntuados().map(b => String(b.id)));
    wfPintarRank();
  });
}
/* `suyo` lo pone el pase de teléfono: cuando le toca al segundo, le toca el
   sorter sí o sí. Sin esto, si ya había un ranking guardado de ese año —uno
   viejo, o uno que bajó de la nube— el segundo veía la lista ya hecha y nunca
   le preguntaban nada: el Wrapped lo hacía uno solo. */
function wfSoy(w, suyo){
  Object.assign(WF, { quien:w, orden:null, st:null, listo:false, tocado:false });
  yoSoy(State.players[w]);
  const d = wfLeerBorrador(w);
  if(d && d.orden && !suyo){ WF.orden = d.orden.map(sorterLibroPorId); WF.listo = WF.tocado = true; }
  else if(d && d.st) WF.st = d.st;
  else if(!suyo && wfMandados().includes(w)) WF.listo = true;
  wfPintarRank();
}
function wfPintarDuelo(c){
  const st = WF.st, d = sorterDuelo(st);
  if(!d){                                   // terminó: los empates los rompen las estrellas
    const nota = b => ratingOf(b, State.players[WF.quien]) || 0;
    WF.orden = sorterRanking(st).flatMap(p => p.ids.map(sorterLibroPorId).filter(Boolean).sort((x,z) => nota(z)-nota(x)));
    WF.listo = WF.tocado = true; WF.st = null;
    wfBorrador(WF.quien, { orden: WF.orden.map(b=>b.id) });
    return wfPintarLista(c);
  }
  const lado = (id,k) => { const b = sorterLibroPorId(id); return `<button data-r="${k}" aria-label="${escapeHtml(b.titulo)}">${wfTapa(b)}<span>${escapeHtml(b.titulo)}</span></button>`; };
  c.innerHTML = `<p class="wf-l">¿Cuál te gustó más?</p>
    <div class="wf-elige">${lado(d.a,'a')}${lado(d.b,'b')}</div>
    <div class="wf-avance"><i style="width:${sorterProgreso(st).pct}%"></i></div>
    <div class="wf-bots"><button class="wf-bot suave" data-r="empate">Los dos igual</button>
      <button class="wf-bot suave" id="wfAtras" ${sorterPuedeDeshacer(st)?'':'disabled'}>Deshacer</button></div>`;
  c.querySelectorAll('[data-r]').forEach(b => b.addEventListener('click', ()=>wfResponder(b.dataset.r)));
  c.querySelector('#wfAtras').addEventListener('click', ()=>{ if(WF.trabado || !sorterDeshacer(st)) return; const { undo, ...resto } = st; wfBorrador(WF.quien, { st:resto }); wfPintarDuelo(c); });
  WF.trabado = false;
}
/* una respuesta por pregunta: dos toques seguidos contestaban la siguiente a ciegas */
function wfResponder(r){
  const c = document.querySelector('#wfRank'); if(!c || !WF.st || WF.trabado) return;
  WF.trabado = true;
  const caja = c.querySelector('.wf-elige'); if(caja) caja.dataset.gano = r;
  setTimeout(()=>{
    WF.trabado = false; if(!WF.st) return;
    sorterResponder(WF.st, r);
    const { undo, ...st } = WF.st; wfBorrador(WF.quien, { st });
    const hoy = document.querySelector('#wfRank'); if(hoy) wfPintarDuelo(hoy);
  }, 260);
}
function wfPintarLista(c){
  const w = WF.quien, nombre = State.players[w];
  // un orden tocado y sin mandar no se pierde por ir y volver de placa
  if(!WF.editando && !WF.tocado) WF.orden = wfOrdenDe(w);
  const mandado = wfMandados().includes(w), cerrado = wfEstanLosDos();
  c.innerHTML = `<p class="wf-s">${escapeHtml(nombre)}</p><p class="wf-m">${WF.editando ? 'Arrastrá para ordenar.' : 'Este es tu ranking.'}</p>
    <ol class="wf-lista${WF.editando?' edita':''}">${WF.orden.map((b,i)=>{ const n = ratingOf(b,nombre); return `
      <li data-id="${escapeHtml(String(b.id))}"${WF.editando?` tabindex="0" aria-label="${escapeHtml(b.titulo)}, puesto ${i+1}. Flechas para mover."`:''}>
        <b>${i+1}</b>${wfTapa(b)}<span>${escapeHtml(b.titulo)}</span><em>${n==null?'—':'★ '+wfEst(n)}</em>${WF.editando?'<u aria-hidden="true">≡</u>':''}</li>`; }).join('')}</ol>
    <div class="wf-bots">${cerrado ? '' : `<button class="wf-bot suave" id="wfEditar">${WF.editando?'Listo':'Editar'}</button>`}
      <button class="wf-bot" id="wfMandar">${mandado && !WF.tocado && !WF.editando ? 'Seguir' : 'Mandar'}</button></div>`;
  const ed = c.querySelector('#wfEditar');
  if(ed) ed.addEventListener('click', ()=>{
    WF.editando = !WF.editando;             // «Listo» deja el orden armado, todavía sin mandar
    if(!WF.editando && WF.tocado) wfBorrador(w, { orden: WF.orden.map(b=>b.id) });
    wfPintarLista(c);
  });
  c.querySelector('#wfMandar').addEventListener('click', async ()=>{
    if(!mandado || WF.editando || WF.tocado) await wfMandar();
    WF.tocado = false; WF.placas = wfGuion();
    const otro = w === 'a' ? 'b' : 'a';
    if(!wfMandados().includes(otro)){ WF.entrega = otro; return wfPintarRank(); }
    wfIr(1);
  });
  if(WF.editando) wfArrastre(c.querySelector('.wf-lista'));
}
function wfArrastre(ul){
  const numerar = ()=>{
    WF.orden = [...ul.children].map(li => WF.orden.find(b => String(b.id) === li.dataset.id));
    [...ul.children].forEach((li,i)=>{ li.firstElementChild.textContent = i+1; });
    WF.tocado = true;
  };
  ul.addEventListener('pointerdown', e=>{
    const li = e.target.closest('li'); if(!li) return;
    e.preventDefault(); li.focus({preventScroll:true}); li.classList.add('va');
    try{ ul.setPointerCapture(e.pointerId); }catch(_){}
    const mueve = ev => {
      const otro = [...ul.children].find(x => { if(x === li) return false; const r = x.getBoundingClientRect(); return ev.clientY > r.top && ev.clientY < r.bottom; });
      if(!otro) return;
      const r = otro.getBoundingClientRect(), baja = [...ul.children].indexOf(otro) > [...ul.children].indexOf(li);
      // recién cambia al pasar la mitad: si no, dos filas se pelean el lugar
      if(baja && ev.clientY > r.top + r.height*.4) otro.after(li);
      else if(!baja && ev.clientY < r.top + r.height*.6) otro.before(li);
    };
    const suelta = ()=>{ li.classList.remove('va'); ul.removeEventListener('pointermove', mueve); ul.removeEventListener('pointerup', suelta); ul.removeEventListener('pointercancel', suelta); numerar(); };
    ul.addEventListener('pointermove', mueve); ul.addEventListener('pointerup', suelta); ul.addEventListener('pointercancel', suelta);
  });
  ul.addEventListener('keydown', e=>{
    const li = e.target.closest('li'); if(!li || !/^Arrow(Up|Down)$/.test(e.key)) return;
    e.preventDefault(); e.stopPropagation();
    const o = e.key === 'ArrowUp' ? li.previousElementSibling : li.nextElementSibling; if(!o) return;
    e.key === 'ArrowUp' ? o.before(li) : o.after(li); li.focus(); numerar();
  });
}

/* ============================================================
   🏆 EL PREMIO DEL AÑO
   Cuando están los dos rankings, el Wrapped deja de contar el año y lo cierra:
   quién ganó —de quién se leyeron más libros— y qué se lleva por ganar.
   El premio es elegir con qué libro de la bóveda arranca el año que viene, y
   eso queda escrito en el libro (bitácora `aperturas`), no en una variable.
   ============================================================ */

/* el golpe de cada tapa al caer. Sube de tono con la tanda: cuarenta golpes
   idénticos dejan de ser una ceremonia y pasan a ser un martillo neumático */
function wfPum(p){
  try{
    Sound.tone({ freq: 86 + p*64, dur:0.12, type:'sine', vol:0.17, glideTo: 44 + p*26 });
    Sound.noise({ dur:0.06, vol:0.05, lp: 1700 + p*2800, hp:320 });
  }catch(e){}
}
/* una ceremonia son muchos setTimeout encadenados, y todos tienen que morirse
   si la placa cambió mientras tanto. El testigo es una referencia que
   wfPintar() tira a la basura: si ya no es la que manda, el paso no corre. */
function wfPaso(testigo, ms, fn){
  setTimeout(()=>{ if(WF.anim === testigo && WF.el) fn(); }, ms);
}

/* ---------- la revelación ---------- */
function wfPintarGana(){
  const c = document.querySelector('#wfGana'); if(!c) return;
  const G = wfGanador(), testigo = WF.anim = {};
  // las tapas van apareciendo con el contador: así se ve de dónde sale cada
  // número y, si el marcador no es el que llevan ellos, se ve cuál falta
  const col = d => `<div data-w="${d.w}"><b>0</b><span>${escapeHtml(d.nombre)}</span>
    <div class="wf-mini">${d.libros.map(b => `<i data-t="${escapeHtml(b.titulo)}">${wfTapa(b)}</i>`).join('')}</div></div>`;
  const asis = G.uno.asis + G.dos.asis;
  c.innerHTML = `<p class="wf-m">El marcador del año${asis ? ': libros propios que se leyeron, más rescates que terminaron ganando' : ', según quién trajo cada libro'}:</p>
    <div class="wf-vs wf-cuenta">${col(G.uno)}${col(G.dos)}</div><div id="wfGanaT"></div>`;
  try{ Sound.fx.riser(1.4); }catch(e){}
  // los dos contadores tardan lo mismo aunque tengan números distintos: así el
  // silencio del final llega junto y recién ahí se sabe
  [G.uno, G.dos].forEach(d => {
    const b = c.querySelector(`[data-w="${d.w}"] b`); if(!b) return;
    const paso = 1150 / Math.max(1, d.n), minis = c.querySelectorAll(`[data-w="${d.w}"] .wf-mini i`);
    for(let k = 1; k <= d.n; k++) wfPaso(testigo, Math.round(paso*k), ()=>{
      b.textContent = k;
      if(minis[k-1]) minis[k-1].classList.add('ver');
      try{ Sound.fx.tick(k / Math.max(1, d.n)); }catch(e){}
    });
  });
  wfPaso(testigo, 1600, ()=>{
    const gana = c.querySelector(`[data-w="${G.gana.w}"]`), pierde = c.querySelector(`[data-w="${G.pierde.w}"]`);
    if(gana) gana.classList.add('gana');
    if(pierde) pierde.classList.add('pierde');
    const t = c.querySelector('#wfGanaT');
    if(t) t.innerHTML = `<p class="wf-l">Ganó ${escapeHtml(G.gana.nombre)}.</p>` +
      (G.empate ? `<p class="wf-s">Empataron en libros. Desempató el promedio de estrellas de lo que trajo cada uno.</p>` : '');
    try{ Sound.fx.fanfare(); }catch(e){}
    wfAjustar();
  });
}

/* ---------- el premio ----------
   Cuatro momentos: el aviso → caen todas las tapas de la bóveda, una por una →
   el cartel que dice qué se ganó y se va → elegir, con confirmación. */
function wfPintarPremio(){
  const c = document.querySelector('#wfPremio'); if(!c) return;
  const ya = wfApertura();
  if(ya) return wfPremioHecho(c, ya);
  // volver a entrar a la placa no vuelve a tirar las tapas: ya cayeron
  if(WF.pr && WF.pr.y === WF.y && WF.pr.fase === 'elegir') return wfPremioElegir(c);
  WF.pr = { y:WF.y, fase:'aviso' };
  const testigo = WF.anim = {};
  c.innerHTML = '<p class="wf-l">Ah, y hay un premio.</p>';
  wfPaso(testigo, 1700, ()=> wfPremioLluvia(c, testigo));
}
/* la grilla tiene que terminar llenando la pantalla, no quedar en una tira:
   las tapas son 2:3, así que de las proporciones de la placa sale cuántas
   columnas entran sin que la última fila se vaya abajo del borde */
function wfLluviaHTML(libros, ya){
  const caja = WF.el && WF.el.querySelector('.wf-placa');
  const an = Math.min((caja ? caja.clientWidth : innerWidth) - 48, 1032);
  const al = Math.max(220, (caja ? caja.clientHeight : innerHeight) - 160);
  const cols = Math.max(3, Math.min(libros.length, Math.round(Math.sqrt(1.5 * libros.length * an / al))));
  return `<div class="wf-lluvia" style="--c:${cols}">${libros.map(b => `
    <button class="wf-pick${ya ? ' ya' : ''}" data-id="${escapeHtml(String(b.id))}"${ya ? '' : ' tabindex="-1"'}
      aria-label="${escapeHtml(b.titulo)}">${wfTapa(b)}</button>`).join('')}</div>`;
}
function wfPremioLluvia(c, testigo){
  const libros = (State.vault || []);
  if(!libros.length){
    c.innerHTML = `<p class="wf-l">La bóveda está vacía.</p>
      <div class="wf-bots"><button class="wf-bot" id="wfSigue">Seguir</button></div>`;
    return c.querySelector('#wfSigue').addEventListener('click', ()=>wfIr(1));
  }
  c.innerHTML = wfLluviaHTML(libros, false);
  const picks = [...c.querySelectorAll('.wf-pick')];
  let t = 0;
  picks.forEach((el, i) => {
    const p = i / Math.max(1, picks.length - 1);
    t += 150 - p*96;                                    // arranca lento, termina rápido
    wfPaso(testigo, Math.round(t), ()=>{ el.classList.add('ya'); wfPum(p); });
  });
  wfPaso(testigo, Math.round(t) + 600, ()=> wfPremioCartel(c, testigo));
}
function wfPremioCartel(c, testigo){
  const G = wfGanador(), cartel = document.createElement('div');
  cartel.className = 'wf-manda';
  cartel.innerHTML = `<p class="wf-l">${escapeHtml(G.gana.nombre)},<br>ganaste el año.</p>
    <p class="wf-m">Elegí cualquier libro de la bóveda: ese abre ${WF_PROX()}.<br>El que quieras.</p>
    <p class="wf-m">${escapeHtml(G.pierde.nombre)} se tiene que morder el orto.</p>`;
  c.appendChild(cartel);
  try{ Sound.fx.reveal(); }catch(e){}
  wfPaso(testigo, 6400, ()=>{
    cartel.classList.add('va');
    wfPaso(testigo, 760, ()=>{ cartel.remove(); WF.pr = { y:WF.y, fase:'elegir' }; wfPremioElegir(c); });
  });
}
function wfPremioElegir(c){
  const G = wfGanador(), libros = (State.vault || []);
  if(!c.querySelector('.wf-lluvia')) c.innerHTML = wfLluviaHTML(libros, true);
  const grilla = c.querySelector('.wf-lluvia');
  grilla.classList.add('elige');
  grilla.querySelectorAll('.wf-pick').forEach(el => {
    el.tabIndex = 0;
    el.onclick = ()=> wfPremioConfirmar(c, el.dataset.id);
  });
  if(!c.querySelector('.wf-pie')) c.insertAdjacentHTML('afterbegin',
    `<p class="wf-pie wf-m">${escapeHtml(G.gana.nombre)}: tocá el que quieras.</p>`);
}
function wfPremioConfirmar(c, id){
  const b = (State.vault || []).find(x => String(x.id) === String(id)); if(!b) return;
  try{ Sound.fx.click(); }catch(e){}
  const ov = document.createElement('div');
  ov.className = 'wf-conf';
  ov.innerHTML = `${wfTapa(b,'sola')}<p class="wf-l"><em>${escapeHtml(b.titulo)}</em></p>
    <p class="wf-m">¿Con este arranca ${WF_PROX()}?</p>
    <div class="wf-bots"><button class="wf-bot" data-si>Sí, ese</button>
      <button class="wf-bot suave" data-no>No, otro</button></div>`;
  c.appendChild(ov);
  ov.querySelector('[data-no]').addEventListener('click', ()=>{ try{ Sound.fx.click(); }catch(e){} ov.remove(); });
  ov.querySelector('[data-si]').addEventListener('click', async ()=>{
    ov.querySelectorAll('button').forEach(x => x.disabled = true);
    await wfGuardarApertura(b, wfGanador().gana.nombre);
    await wfGuardarMemoria();
    ov.remove();
    WF.pr = { y:WF.y, fase:'listo' };
    WF.placas = wfGuion();                     // ahora el guion tiene la placa del elegido
    try{ Sound.fx.fanfare(); }catch(e){}
    wfPremioHecho(c, wfApertura() || b);
  });
}
function wfPremioHecho(c, b){
  const quien = evQuien(b, 'aperturas') || wfGanador().gana.nombre;
  c.innerHTML = `<p class="wf-m">El primer libro de ${WF_PROX()} ya está elegido.</p>
    ${wfTapa(b,'sola')}<p class="wf-l"><em>${escapeHtml(b.titulo)}</em></p>
    <p class="wf-m">Lo eligió <b>${escapeHtml(quien)}</b>.</p>
    <div class="wf-bots"><button class="wf-bot" id="wfSigue">Seguir</button></div>`;
  c.querySelector('#wfSigue').addEventListener('click', ()=>{ try{ Sound.fx.click(); }catch(e){} wfIr(1); });
}

/* ---------- el afiche: el año en una placa ----------
   Se dibuja sin las portadas a propósito: vienen de otros sitios y con una sola
   adentro el navegador ya no deja exportar el canvas. En su lugar van los lomos:
   el alto sale de las páginas. */
function wfResumen(){
  const all = wfTodos(), rd = wfPuntuados(), H = construirHistoria();
  const dosA = wfEstanLosDos(), tr = tally(all.flatMap(tropesOf))[0];
  return {
    cifras: [
      [all.length, 'libros en total'], [rd.length, 'leídos'], [(State.vault||[]).length, 'en la bóveda'],
      [wfMil(rd.reduce((s,b)=>s+(numOf(b.paginas)||0),0)), 'páginas'],
      // la primera jornada fue un libro solo, antes de que existieran las cosechas
      [H.filter(j => j.tipo !== 'vasallaje' && j.libros.length > 1).length, 'cosechas'],
      [H.filter(j => j.tipo === 'vasallaje').length, 'vasallajes'],
    ],
    filas: [
      ['Nota promedio', '★ ' + wfEst(wfProm(rd))],
      ...(tr ? [['Trope del año', tr[0]]] : []),
      ['Color del año', 'Rojo'],
      ...(dosA ? ['a','b'].map(w => ['El favorito de ' + State.players[w], wfOrdenDe(w)[0].titulo]) : []),
      ...(dosA ? [['Ganó el año', wfGanador().gana.nombre]] : []),
      ...(wfApertura() ? [['Abre ' + WF_PROX(), wfApertura().titulo]] : []),
    ],
  };
}
async function wfAfiche(){
  const cv = document.querySelector('#wfAfiche'); if(!cv) return;
  try{ await document.fonts.ready; }catch(e){}
  // esperar las fuentes es esperar: si mientras tanto pasaron de placa, el
  // canvas ya no está en pantalla y seguir era un error en la consola
  if(!cv.isConnected) return;
  const x = cv.getContext('2d'), F = '"sztos-variable","Oswald",sans-serif', S = "'Fraunces',serif", I = "'Inter',sans-serif";
  const libros = wfPuntuados(), la = wfLibroDelAnio(), R = wfResumen(), T = '#0A1209';
  x.textAlign = 'left'; x.textBaseline = 'alphabetic';
  x.fillStyle = '#C9F839'; x.fillRect(0,0,1080,1920); x.fillStyle = T;
  // escribe achicando hasta que entre en el ancho que le toca
  const pone = (t, px, y, max, peso, fam, ancho, der) => {
    let s = max; do{ x.font = `${peso} ${s}px ${fam}`; s -= 2; } while(x.measureText(t).width > ancho && s > 18);
    x.textAlign = der ? 'right' : 'left'; x.fillText(t, px, y); x.textAlign = 'left';
  };
  pone('El Día de la Cosecha', 80, 178, 92, 800, F, 620); pone(WF.y, 1000, 178, 150, 800, F, 270, true);

  const base = 700, an = 920/libros.length, mx = Math.max(...libros.map(b=>numOf(b.paginas)||200));
  libros.forEach((b,i)=>{
    const h = 300 + 160*((numOf(b.paginas)||200)/mx), px = 80 + i*an, w = an-8;
    const hex = b.spineColor || (COLORES[(colorDeLibro(b)||'').split('-')[0]]||{}).hex || '#102D16';
    x.fillStyle = hex; x.fillRect(px, base-h, w, h);
    const v = parseInt(hex.slice(1),16), luz = ((v>>16)*299 + ((v>>8)&255)*587 + (v&255)*114)/1000;
    x.save(); x.translate(px+w/2, base-18); x.rotate(-Math.PI/2); x.fillStyle = luz > 140 ? T : '#F2F5EC'; x.textBaseline = 'middle';
    let s = 32; do{ x.font = `600 ${s}px ${S}`; s -= 1; } while(x.measureText(b.titulo).width > h-36 && s > 13);
    x.fillText(b.titulo, 0, 0); x.restore();
  });
  x.fillStyle = T; x.fillRect(80, base, 920, 10);

  pone('Libro del año', 80, 790, 36, 600, I, 920);
  if(la) pone(la.titulo, 80, 918, 138, 900, S, 920);
  else pone('Se sabe cuando voten los dos', 80, 880, 62, 700, S, 920);

  R.cifras.forEach(([n,t],i)=>{
    const px = 80 + (i%3)*316, y = 1128 + Math.floor(i/3)*210;
    pone(String(n), px, y, 142, 800, F, 252); pone(t, px, y+48, 34, 600, I, 280);
  });
  const paso = 78; let y = 1450;
  R.filas.forEach(([k,v])=>{
    x.globalAlpha = .3; x.fillRect(80, y, 920, 2); x.globalAlpha = 1;
    pone(k, 80, y+53, 37, 500, I, 400); pone(v, 1000, y+53, 39, 700, I, 500, true); y += paso;
  });

  const bot = document.querySelector('#wfCompartir'); if(!bot) return;
  bot.onclick = ()=> cv.toBlob(async blob=>{
    const nombre = `cosecha-${WF.y}.png`, file = new File([blob], nombre, {type:'image/png'});
    if(navigator.canShare && navigator.canShare({files:[file]})){ try{ await navigator.share({files:[file]}); }catch(e){} return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href), 4000);
  }, 'image/png');
}
