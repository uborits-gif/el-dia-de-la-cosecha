/* ============================================================
   🏆 EL MOTOR DE ELEGIR DE A DOS
   No es un quiz de preguntas guardadas: es un merge sort donde cada
   comparación la hace una persona. Tuvo pantalla propia («El Sorter») y se
   fue: ordenar el club entero eran 200 duelos y no lo terminaba nadie. Ahora
   el motor trabaja en dos lugares, con pocos libros cada vez:
     · el Wrapped (04l), para el ranking del año, sólo con el estante de honor
     · la bóveda («Las ganas», acá abajo), con los que uno marcó que leería

   El motor (sorterCrear, sorterDuelo, sorterResponder) es puro: no toca el
   DOM ni el State. Se le pasa una lista de ids y responde duelos.
   Los rankings viejos siguen guardados en State.sorter[año].a/.b: nada se borra.
   ============================================================ */

/* ---------- el motor ---------- */
const SORTER_RESP = ['a','b','empate','nada'];

/* un "grupo" es un array de ids empatados entre sí.
   un "run" es un array de grupos, ya ordenado de mejor a peor. */
function sorterCrear(ids, opts={}){
  const items = opts.mezclar === false ? ids.slice() : shuffled(ids);
  const n = items.length;
  const niveles = n > 1 ? Math.ceil(Math.log2(n)) : 0;
  const st = {
    v: 1,
    items,
    n,
    niveles,
    nivel: items.map(id => [[id]]),   // arranca: cada libro es su propio run
    sig: [],
    k: 0, i: 0, j: 0, out: [],
    nivelN: 0,
    puestos: 0,          // elementos colocados (para la barra: n por nivel)
    duelos: 0,
    empates: 0,
    sinop: 0,
    log: [],             // 'a' | 'b' | 'empate' | 'nada', en orden
    fin: false,
    undo: [],
    creado: Date.now(),
  };
  _sorterAvanzar(st);
  return st;
}

const _sorterPeso = g => g.length;

function _sorterAvanzar(st){
  let guarda = 0;
  while(!st.fin){
    if(++guarda > 1e6) break;                      // cinturón: nunca colgarse
    if(st.nivel.length <= 1){ st.fin = true; return; }
    if(st.k + 1 < st.nivel.length){
      const L = st.nivel[st.k], R = st.nivel[st.k+1];
      if(st.i < L.length && st.j < R.length) return;   // ⚔️ acá hace falta una persona
      while(st.i < L.length){ st.out.push(L[st.i]); st.puestos += _sorterPeso(L[st.i]); st.i++; }
      while(st.j < R.length){ st.out.push(R[st.j]); st.puestos += _sorterPeso(R[st.j]); st.j++; }
      st.sig.push(st.out);
      st.k += 2; st.i = 0; st.j = 0; st.out = [];
      continue;
    }
    if(st.k < st.nivel.length) st.sig.push(st.nivel[st.k]);   // el impar pasa derecho
    st.nivel = st.sig; st.sig = [];
    st.k = 0; st.i = 0; st.j = 0; st.out = [];
    st.nivelN++;
  }
}

/* el duelo que toca ahora, o null si ya terminó */
function sorterDuelo(st){
  if(!st || st.fin) return null;
  const L = st.nivel[st.k], R = st.nivel[st.k+1];
  if(!L || !R || st.i >= L.length || st.j >= R.length) return null;
  return { a: L[st.i][0], b: R[st.j][0], grupoA: L[st.i], grupoB: R[st.j] };
}

/* r: 'a' (gana A) · 'b' (gana B) · 'empate' (me gustan los dos) · 'nada' (sin opinión).
   Empate y sin-opinión pegan los dos grupos: quedan en el mismo puesto.
   La diferencia se guarda para el wrapped. */
function sorterResponder(st, r){
  if(!st || st.fin || SORTER_RESP.indexOf(r) < 0) return false;
  const L = st.nivel[st.k], R = st.nivel[st.k+1];
  if(!L || !R || st.i >= L.length || st.j >= R.length) return false;

  st.undo.push(_sorterFoto(st));
  if(st.undo.length > 220) st.undo.shift();

  const A = L[st.i], B = R[st.j];
  if(r === 'a'){ st.out.push(A); st.puestos += _sorterPeso(A); st.i++; }
  else if(r === 'b'){ st.out.push(B); st.puestos += _sorterPeso(B); st.j++; }
  else { const g = A.concat(B); st.out.push(g); st.puestos += _sorterPeso(g); st.i++; st.j++; }

  st.duelos++;
  if(r === 'empate') st.empates++;
  if(r === 'nada') st.sinop++;
  st.log.push(r);
  _sorterAvanzar(st);
  return true;
}

function _sorterFoto(st){
  const { undo, ...resto } = st;
  return JSON.stringify(resto);
}
function sorterDeshacer(st){
  if(!st || !st.undo.length) return false;
  const o = JSON.parse(st.undo.pop());
  Object.keys(o).forEach(k => { st[k] = o[k]; });
  return true;
}
function sorterPuedeDeshacer(st){ return !!(st && st.undo && st.undo.length); }

/* la barra: cada nivel coloca exactamente n elementos, y los niveles
   son siempre ceil(log2(n)). Así el porcentaje es exacto y nunca retrocede. */
function sorterProgreso(st){
  if(!st) return { pct:0, duelos:0, estimado:0, nivel:0, niveles:0 };
  const tot = Math.max(1, st.n * st.niveles);
  const pct = st.fin ? 100 : Math.min(99, Math.round(st.puestos / tot * 100));
  const estimado = Math.max(st.duelos, Math.round(st.n * st.niveles - st.n + 1));
  return { pct, duelos:st.duelos, estimado, nivel:Math.min(st.nivelN+1, st.niveles), niveles:st.niveles };
}

/* el ranking final: array de puestos, cada uno con los ids que empataron.
   El puesto salta como en el deporte: 1, 2, 2, 4. */
function sorterRanking(st){
  if(!st || !st.fin) return [];
  const run = st.nivel[0] || [];
  const out = []; let puesto = 1;
  run.forEach(g => { out.push({ puesto, ids: g.slice() }); puesto += g.length; });
  return out;
}

const _sorterTodos = () => [...(State.read||[]), ...(State.vault||[])];
const sorterLibroPorId = id => _sorterTodos().find(b => String(b.id) === String(id)) || null;

/* ============================================================
   DÓNDE VIVE — mientras lo estás haciendo es privado y local
   (nadie del otro lado lo ve a medio hacer). Cuando termina,
   el resultado entra al club y viaja a la nube.
   ============================================================ */
const sorterKeyCurso = who => 'cosecha:sorter-curso:' + who;

function sorterGuardarCurso(who, st){
  try{
    const { undo, ...resto } = st;
    localStorage.setItem(sorterKeyCurso(who), JSON.stringify(resto));
  }catch(e){}
}
function sorterLeerCurso(who){
  try{
    const raw = localStorage.getItem(sorterKeyCurso(who));
    if(!raw) return null;
    const st = JSON.parse(raw);
    if(!st || !st.n || st.fin) return null;
    st.undo = [];
    return st;
  }catch(e){ return null; }
}
function sorterBorrarCurso(who){ try{ localStorage.removeItem(sorterKeyCurso(who)); }catch(e){} }

/* los resultados terminados: State.sorter = { '2026': { a:{…}, b:{…} } } */
function sorterResultados(){
  if(!State.sorter || typeof State.sorter !== 'object') State.sorter = {};
  return State.sorter;
}
async function persistSorter(){
  const raw = JSON.stringify(sorterResultados());
  if(HAS_STORAGE){ try{ await window.storage.set('cosecha:sorter', raw); }catch(e){} }
  try{ localStorage.setItem('cosecha:sorter', raw); }catch(e){}
  if(typeof onLocalChange === 'function') onLocalChange();
}
async function loadSorter(){
  let raw = null;
  if(HAS_STORAGE){ try{ const r = await window.storage.get('cosecha:sorter'); if(r && r.value) raw = r.value; }catch(e){} }
  if(!raw){ try{ raw = localStorage.getItem('cosecha:sorter'); }catch(e){} }
  try{ State.sorter = raw ? (JSON.parse(raw)||{}) : {}; }catch(e){ State.sorter = {}; }
}

/* ============================================================
   📖 LAS GANAS — de la bóveda, ¿cuál leerías primero?
   Primero se marcan los que uno leería y después se pregunta sólo entre esos.
   Con los 49 de la bóveda serían más de 200 preguntas; con diez, unas 25.
   El resultado entra al club en State.sorter.ganas y lo ven los dos.
   ============================================================ */
const Ganas = { st:null, who:null, marcados:null };
const ganasDe = w => {
  const r = ((State.sorter||{}).ganas||{})[w]; if(!r) return null;
  const enBoveda = new Set((State.vault||[]).map(b=>String(b.id)));
  // el que ya salió de la bóveda se leyó: deja de ser una gana
  return r.orden.filter(id => enBoveda.has(String(id))).map(sorterLibroPorId).filter(Boolean);
};

function screenGanas(){
  if(typeof Ruta === 'object') Ruta.marcar('/ganas');
  App.keys = {}; Flow.hide();
  App.ambient('rgba(var(--rgb-amber),.05)', 'rgba(12,30,16,.55)');
  const A = ganasDe('a'), B = ganasDe('b');
  const comunes = A && B ? A.filter(b => B.includes(b)).sort((x,z) => (A.indexOf(x)+B.indexOf(x)) - (A.indexOf(z)+B.indexOf(z))) : [];
  const col = (w, L) => { const curso = sorterLeerCurso('ganas:'+w); return `<div class="ga-col ${w}">
    <h3>${escapeHtml(State.players[w])}</h3>
    ${L && L.length ? `<ol>${L.map((b,i)=>`<li data-id="${escapeHtml(String(b.id))}"><b>${i+1}</b><div class="so-rk-cov" ${cov(b)}></div><span>${escapeHtml(b.titulo)}</span></li>`).join('')}</ol>` : '<p class="st-note">Todavía no eligió.</p>'}
    <button class="btn ${L?'btn-ghost':'btn-amber'}" data-w="${w}">${curso ? 'Seguir' : L ? 'Hacerlo de nuevo' : `Soy ${escapeHtml(State.players[w])}`}</button></div>`; };
  show(`
    <div class="eyebrow">La bóveda</div>
    <h1 class="title" style="font-size:clamp(32px,5vw,52px);">¿Cuál tenés más ganas de leer?</h1>
    <p class="lead mt-s">Marcás los que leerías y después elegís de a dos.</p>
    ${comunes.length ? `<div class="st-band gold mt-m">El que más quieren los dos: <b>${escapeHtml(comunes[0].titulo)}</b></div>`
      : A && B ? '<div class="st-band mt-m">No coincidieron en ninguno.</div>' : ''}
    <div class="ga-cols mt-l">${col('a',A)}${col('b',B)}</div>
    <div class="row mt-l" style="justify-content:flex-start;"><button class="btn btn-ghost" id="backBtn">← La bóveda</button></div>
  `);
  $('#backBtn').addEventListener('click', ()=>{ try{ Sound.fx.click(); }catch(e){} screenVault(); });
  $$('.ga-col [data-w]').forEach(el => el.addEventListener('click', ()=>{
    try{ Sound.fx.click(); }catch(e){}
    Ganas.who = el.dataset.w;
    const curso = sorterLeerCurso('ganas:'+Ganas.who);
    if(curso && curso.items.every(id => (State.vault||[]).some(b => String(b.id) === String(id)))){ Ganas.st = curso; return ganasDuelo(); }
    ganasMarcar();
  }));
  $$('.ga-col li').forEach(el => el.addEventListener('click', ()=>{
    const i = State.vault.findIndex(b => String(b.id) === el.dataset.id);
    if(i >= 0) showPlacard(State.vault, i, { source:'vault' });
  }));
}

function ganasMarcar(){
  const sel = Ganas.marcados = new Set((ganasDe(Ganas.who)||[]).map(b=>String(b.id)));
  /* 🕊 un liberado ya salió del juego: no tiene sentido pelear por las ganas
     de leer algo que no va a volver a la mesa */
  const libros = bovedaEnJuego();
  show(`
    <button class="btn btn-ghost btn-sm" id="backBtn" style="margin-bottom:22px;">← Volver</button>
    <div class="eyebrow" style="color:var(--p${Ganas.who});">${escapeHtml(State.players[Ganas.who])}</div>
    <h1 class="title" style="font-size:clamp(28px,4.4vw,44px);">¿Cuáles leerías?</h1>
    <p class="lead mt-s">Marcá todos los que quieras. Con diez son unas 25 preguntas.</p>
    <div class="ga-grid mt-m">${libros.map(b=>`
      <button class="so-mini ${sel.has(String(b.id))?'on':''}" aria-pressed="${sel.has(String(b.id))}" data-id="${escapeHtml(String(b.id))}">
        <div class="so-mini-cov" ${cov(b)}></div><div class="so-mini-t">${escapeHtml(short(b.titulo,30))}</div></button>`).join('')}</div>
    <div class="ga-pie"><button class="btn btn-amber" id="gaGo"></button></div>
  `);
  const go = $('#gaGo');
  const pinta = ()=>{ go.disabled = sel.size < 2; go.textContent = sel.size < 2 ? 'Marcá al menos dos' : `Empezar con ${sel.size}`; };
  pinta();
  $$('.so-mini').forEach(el => el.addEventListener('click', ()=>{
    const id = el.dataset.id; sel.has(id) ? sel.delete(id) : sel.add(id);
    el.classList.toggle('on', sel.has(id)); el.setAttribute('aria-pressed', sel.has(id)); pinta();
  }));
  $('#backBtn').addEventListener('click', ()=>{ try{ Sound.fx.click(); }catch(e){} screenGanas(); });
  go.addEventListener('click', ()=>{
    try{ Sound.fx.chosen(); }catch(e){}
    Ganas.st = sorterCrear([...sel]); sorterGuardarCurso('ganas:'+Ganas.who, Ganas.st); ganasDuelo();
  });
}

function ganasDuelo(){
  const st = Ganas.st, w = Ganas.who, d = sorterDuelo(st);
  if(!d) return ganasTerminar();
  const lado = (id, k) => { const b = sorterLibroPorId(id); return `<button class="so-lado ${k}" data-r="${k}">
      <div class="so-cov" ${cov(b)}></div>
      <div class="so-info"><div class="so-t">${escapeHtml(b ? b.titulo : '—')}</div>${b && b.autor ? `<div class="so-a">${escapeHtml(b.autor)}</div>` : ''}</div>
      <div class="so-elegir">Este</div></button>`; };
  const pr = sorterProgreso(st);
  show(`
    <div class="so-top"><div class="so-top-l">${escapeHtml(State.players[w])}</div><div class="so-top-r">${pr.pct}%</div></div>
    <div class="so-bar"><i style="width:${pr.pct}%"></i></div>
    <h2 class="so-preg">¿Cuál tenés más ganas de leer?</h2>
    <div class="so-ring" id="soRing">${lado(d.a,'a')}<div class="so-vs">o</div>${lado(d.b,'b')}</div>
    <div class="so-acciones"><button class="so-alt" data-r="empate">Los dos igual</button></div>
    <div class="so-pie"><button class="btn btn-ghost btn-sm" id="soUndo" ${sorterPuedeDeshacer(st)?'':'disabled'}>↶ Deshacer</button>
      <button class="btn btn-ghost btn-sm" id="soPausa">Guardar y salir</button></div>
  `);
  // una respuesta por duelo: mientras corre la animación no se acepta otra
  let cerrado = false;
  const sigue = fn => ()=>{ if(cerrado) return; cerrado = true; fn(); };
  const responde = r => sigue(()=>{
    try{ Sound.fx.chosen(); }catch(e){}
    $('#soRing').classList.add(r==='a'?'gana-a':r==='b'?'gana-b':'empatan');
    setTimeout(()=>{ sorterResponder(st, r); sorterGuardarCurso('ganas:'+w, st); ganasDuelo(); }, 230);
  })();
  const deshace = ()=>{ if(!cerrado && sorterDeshacer(st)){ cerrado = true; sorterGuardarCurso('ganas:'+w, st); ganasDuelo(); } };
  $$('[data-r]').forEach(el => el.addEventListener('click', ()=>responde(el.dataset.r)));
  $('#soUndo').addEventListener('click', deshace);
  $('#soPausa').addEventListener('click', sigue(()=>screenGanas()));
  const tecla = fn => e => { if(e && e.preventDefault) e.preventDefault(); fn(); };
  App.keys = { ArrowLeft:tecla(()=>responde('a')), ArrowRight:tecla(()=>responde('b')), Backspace:tecla(deshace) };
}

async function ganasTerminar(){
  const R = sorterResultados(); if(!R.ganas) R.ganas = {};
  R.ganas[Ganas.who] = { orden: sorterRanking(Ganas.st).flatMap(p => p.ids), fecha: Date.now() };
  sorterBorrarCurso('ganas:'+Ganas.who);
  await persistSorter();
  try{ Sound.fx.fanfare(); }catch(e){}
  screenGanas();
}
