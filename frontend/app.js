if (!window.DOMPurify) {
  console.warn('DOMPurify no disponible, usando fallback básico.');
  window.DOMPurify = { sanitize: (s) => String(s).replace(/<[^>]*>/g,'') };
}

// app.js
const BASE = ''; // mismo origen

// ---------- Helpers UI ----------
const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);
const setText = (id, txt, ok=false) => {
  const el = typeof id === 'string' ? document.getElementById(id) : id;
  el.textContent = txt || '';
  el.className = 'msg' + (ok ? ' ok' : txt ? ' err' : '');
};

// Persistencia token
const auth = {
  get token(){ return localStorage.getItem('token') || '' },
  set token(t){ localStorage.setItem('token', t) },
  clear(){ localStorage.removeItem('token') }
};

// ---------- Nav / Secciones ----------
function updateNav(){
  const logged = !!auth.token;
  $('#btnIrLogin')?.classList.toggle('hidden', logged);
  $('#btnSalir')?.classList.toggle('hidden', !logged);
}

function showLogin(){
  $('#secLogin').classList.remove('hidden');
  $('#secEventos').classList.add('hidden');
  updateNav();
}

function showEventos(){
  if (!auth.token){
    alert('Debes iniciar sesión para acceder a Eventos.');
    return showLogin();
  }
  $('#secLogin').classList.add('hidden');
  $('#secEventos').classList.remove('hidden');
  updateNav();
}

// Botones header
$('#btnIrLogin').onclick  = showLogin;
$('#btnIrEventos').onclick = showEventos;
$('#btnSalir').onclick = () => { auth.clear(); showLogin(); };

// ---------- Validaciones ----------
const REGEX = {
  titulo: /^[\p{L}\p{N}\s.,:;()'"\-]{3,100}$/u,
  ubicacion: /^[\p{L}\p{N}\s.,:;()'"/\-]{3,120}$/u,
  url: /^https?:\/\/[^\s]+$/i,
  etiqueta: /^[\p{L}\p{N}\s\-]{1,20}$/u
};

function validateForm() {
  let ok = true;
  const titulo = $('#titulo').value.trim();
  if (!REGEX.titulo.test(titulo)) { ok=false; $('#err_titulo').textContent='Título inválido (3–100)'; } else $('#err_titulo').textContent='';

  const ubicacion = $('#ubicacion').value.trim();
  if (!REGEX.ubicacion.test(ubicacion)) { ok=false; $('#err_ubicacion').textContent='Ubicación inválida (3–120)'; } else $('#err_ubicacion').textContent='';

  const fecha = $('#fecha_evento').value.trim();
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(fecha)) { ok=false; $('#err_fecha').textContent='Formato YYYY-MM-DDTHH:MM'; } else $('#err_fecha').textContent='';

  const cap = Number($('#capacidad').value);
  if (!Number.isInteger(cap) || cap<0 || cap>100000){ ok=false; $('#err_capacidad').textContent='0–100000'; } else $('#err_capacidad').textContent='';

  const precio = Number($('#precio').value || 0);
  if (!Number.isFinite(precio) || precio<0 || precio>1_000_000){ ok=false; $('#err_precio').textContent='0–1,000,000'; } else $('#err_precio').textContent='';

  const url = $('#url').value.trim();
  if (url && !REGEX.url.test(url)){ ok=false; $('#err_url').textContent='URL inválida'; } else $('#err_url').textContent='';

  const etiq = $('#etiquetas').value.split(',').map(s=>s.trim()).filter(Boolean);
  if (etiq.length>10){ ok=false; $('#err_etiquetas').textContent='Máx 10'; }
  else if (!etiq.every(t=>REGEX.etiqueta.test(t))){ ok=false; $('#err_etiquetas').textContent='Etiquetas inválidas'; }
  else $('#err_etiquetas').textContent='';
  return ok;
}

// Sanitizar descripción
function cleanHtml(input){
  return DOMPurify.sanitize(input, {ALLOWED_TAGS:['b','i','u','br','ul','ol','li','p','strong','em']});
}

// ---------- Wrapper de fetch con auth ----------
async function apiFetch(url, options = {}) {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) headers.set('Content-Type','application/json');
  const token = auth.token;
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const resp = await fetch(url, { ...options, headers });

  if (resp.status === 401 || resp.status === 403) {
    auth.clear();
    alert('Sesión no válida o expirada. Iniciá sesión nuevamente.');
    showLogin();
    throw new Error('No autorizado');
  }
  return resp;
}

// ---------- Auth: login/register ----------
$('#formLogin').addEventListener('submit', async (e)=>{
  e.preventDefault();
  setText('loginMsg','');
  try{
    const email = $('#loginEmail').value.trim();
    const password = $('#loginPass').value;
    const r = await fetch(`${BASE}/api/auth/login`, {
      method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({email, password})
    });
    const data = await r.json();
    if (!r.ok) throw new Error(data.message || 'Error de login');
    auth.token = data.token;

    // limpiar formulario y mensaje
    $('#formLogin').reset();
    setText('loginMsg','');

    showEventos();
    await listar(); // cargar lista inicial
  }catch(err){ setText('loginMsg', err.message); }
});

$('#formRegister').addEventListener('submit', async (e)=>{
  e.preventDefault();
  setText('regMsg','');
  try{
    const email = $('#regEmail').value.trim();
    const password = $('#regPass').value;
    const r = await fetch(`${BASE}/api/auth/register`, {
      method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({email, password})
    });
    const data = await r.json();
    if (!r.ok) throw new Error(data.message || 'Error registrando');

    // limpiar formulario y mensaje
    $('#formRegister').reset();
    setText('regMsg','');

  }catch(err){ setText('regMsg', err.message); }
});

// ---------- Crear/Editar evento ----------
$('#formEvento').addEventListener('submit', async (e)=>{
  e.preventDefault();
  setText('formMsg','');

  if (!auth.token){ alert('Debes iniciar sesión.'); return showLogin(); }
  if (!validateForm()) return setText('formMsg','Revisá los campos marcados');

  const body = {
    titulo: $('#titulo').value.trim(),
    descripcion: cleanHtml($('#descripcion').value || ''),
    ubicacion: $('#ubicacion').value.trim(),
    fecha_evento: $('#fecha_evento').value.trim(),
    capacidad: Number($('#capacidad').value),
    tipo: document.querySelector('input[name="tipo"]:checked').value,
    organizador: $('#organizador').value.trim(),
    precio: Number($('#precio').value || 0),
    url: $('#url').value.trim(),
    etiquetas: $('#etiquetas').value.split(',').map(s=>s.trim()).filter(Boolean),
    estado: $('#estado').value
  };

  const id = $('#editId').value;
  const method = id ? 'PUT' : 'POST';
  const url = id ? `${BASE}/api/eventos/${id}` : `${BASE}/api/eventos`;

  try{
    const r = await apiFetch(url, { method, body: JSON.stringify(body) });
    const data = await r.json();
    if (!r.ok) throw new Error(data.message || (data.errores && data.errores.join(', ')) || 'Error guardando');
    setText('formMsg', id ? 'Evento actualizado ✅' : 'Evento creado ✅', true);
    resetForm();
    await listar();
  }catch(err){ setText('formMsg', err.message); }
});

function resetForm(){
  $('#formEvento').reset();
  $('#editId').value = '';
  $('#formTitulo').textContent = 'Nuevo evento';
}
$('#btnResetForm').onclick = resetForm;

// ---------- Listar + paginar + buscar ----------
let state = { page:1, limit:10, total:0, pages:0 };

async function listar(page = 1){
  setText('apiMsg','');
  if (!auth.token){ return showLogin(); }

  const q = $('#q').value.trim();
  const tipo = $('#fTipo').value;
  const desde = $('#fDesde').value.trim();
  const hasta = $('#fHasta').value.trim();

  const params = new URLSearchParams({ page, limit: state.limit });
  if (q) params.set('q', q);
  if (tipo) params.set('tipo', tipo);
  if (desde) params.set('desde', desde);
  if (hasta) params.set('hasta', hasta);

  try{
    const r = await apiFetch(`${BASE}/api/eventos?${params.toString()}`);
    const data = await r.json();
    if (!r.ok) throw new Error(data.message || 'Error listando');

    state.page = data.page; state.limit=data.limit; state.total=data.total; state.pages=data.pages;
    renderLista(data.items);
  }catch(err){ setText('apiMsg', err.message); }
}

function renderLista(items){
  const cont = $('#lista');
  cont.innerHTML = '';
  if (!items.length){ cont.innerHTML = '<p>No hay eventos.</p>'; actualizarPaginacion(); return; }

  for (const ev of items){
    const div = document.createElement('div');
    div.className = 'cardItem';
    div.innerHTML = `
      <div>
        <strong>${ev.titulo}</strong><br/>
        <span class="badge">${ev.tipo}</span>
        <span class="badge">${ev.estado}</span>
        <div>${ev.ubicacion} • ${ev.fecha_evento}</div>
        <small>Capacidad: ${ev.capacidad} — ARS ${Number(ev.precio||0).toFixed(2)}</small>
      </div>
      <div class="row">
        <button data-id="${ev.id}" class="secondary btn-edit">Editar</button>
        <button data-id="${ev.id}" class="danger btn-del">Borrar</button>
      </div>
    `;
    cont.appendChild(div);
  }

  // acciones
  $$('.btn-edit').forEach(b=>b.onclick = () => cargarParaEditar(b.dataset.id));
  $$('.btn-del').forEach(b=>b.onclick = () => eliminar(b.dataset.id));

  actualizarPaginacion();
}

function actualizarPaginacion(){
  $('#pInfo').textContent = `Página ${state.page} de ${state.pages} (total ${state.total})`;
  $('#prev').disabled = state.page<=1;
  $('#next').disabled = state.page>=state.pages || state.pages===0;
}
$('#prev').onclick = ()=> listar(state.page-1);
$('#next').onclick = ()=> listar(state.page+1);
$('#btnBuscar').onclick = ()=> listar(1);

// Cargar para editar
async function cargarParaEditar(id){
  try{
    const r = await apiFetch(`${BASE}/api/eventos/${id}`);
    const ev = await r.json();
    if (!r.ok) throw new Error(ev.message || 'Error cargando evento');

    $('#titulo').value = ev.titulo;
    $('#descripcion').value = ev.descripcion || '';
    $('#ubicacion').value = ev.ubicacion;
    $('#fecha_evento').value = ev.fecha_evento.slice(0,16);
    $('#capacidad').value = ev.capacidad;
    (document.querySelector(`input[name="tipo"][value="${ev.tipo}"]`) || document.querySelector('input[name="tipo"][value="otro"]')).checked = true;
    $('#organizador').value = ev.organizador || '';
    $('#precio').value = ev.precio || 0;
    $('#url').value = ev.url || '';
    const et = Array.isArray(ev.etiquetas) ? ev.etiquetas : JSON.parse(ev.etiquetas || '[]');
    $('#etiquetas').value = (et||[]).join(', ');
    $('#estado').value = ev.estado || 'activo';

    $('#editId').value = ev.id;
    $('#formTitulo').textContent = `Editar evento #${ev.id}`;
    window.scrollTo({top:0, behavior:'smooth'});
  }catch(err){ setText('formMsg', err.message); }
}

async function eliminar(id){
  if (!confirm(`¿Eliminar evento #${id}?`)) return;
  try{
    const r = await apiFetch(`${BASE}/api/eventos/${id}`, { method:'DELETE' });
    const data = await r.json();
    if (!r.ok) throw new Error(data.message || 'Error eliminando');
    await listar(state.page);
  }catch(err){ setText('apiMsg', err.message); }
}

// ---------- Georef AR: localidades/ciudades ----------
// 👉 Cambio clave: usamos el endpoint del BACKEND (mismo origen)
const GEOREF_URL = '/api/georef/localidades';
const geoCacheKey = 'georef_localidades_v1';
const geoCacheTTLms = 7 * 24 * 60 * 60 * 1000; // 7 días
let LOCALIDADES = []; // [{id, nombre, provincia, departamento}]

function getCachedLocalidades(){
  try {
    const raw = localStorage.getItem(geoCacheKey);
    if (!raw) return null;
    const { ts, data } = JSON.parse(raw);
    if (!ts || !data) return null;
    if (Date.now() - ts > geoCacheTTLms) return null;
    return data;
  } catch { return null; }
}

function setCachedLocalidades(data){
  try {
    localStorage.setItem(geoCacheKey, JSON.stringify({ ts: Date.now(), data }));
  } catch {}
}

async function cargarLocalidades(){
  const cached = getCachedLocalidades();
  if (cached) { LOCALIDADES = cached; return; }
  const r = await fetch(GEOREF_URL);
  if (!r.ok) throw new Error('No se pudo cargar localidades');
  const data = await r.json();
  LOCALIDADES = (data.localidades || []).map(l => ({
    id: l.id,
    nombre: l.nombre,
    provincia: l.provincia?.nombre || '',
    departamento: l.departamento?.nombre || ''
  }));
  setCachedLocalidades(LOCALIDADES);
}

// ---------- Sugerencias de ubicación (autocompletar teclado+mouse) ----------
let sugTimer = null;
const ulSugs = document.getElementById('sugUbic');
const inputUbic = document.getElementById('ubicacion');
let sugIndex = -1; // índice seleccionado
let sugResultados = []; // resultados actuales

function escapeHtml(s) {
  return String(s)
    .replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
    .replaceAll('"','&quot;').replaceAll("'",'&#39;');
}

function highlight(text, query){
  if (!query) return escapeHtml(text);
  const idx = text.toLowerCase().indexOf(query.toLowerCase());
  if (idx === -1) return escapeHtml(text);
  const before = escapeHtml(text.slice(0, idx));
  const mid    = escapeHtml(text.slice(idx, idx + query.length));
  const after  = escapeHtml(text.slice(idx + query.length));
  return `${before}<mark>${mid}</mark>${after}`;
}

function closeSugs(){
  ulSugs.classList.add('hidden');
  ulSugs.innerHTML = '';
  sugIndex = -1;
  sugResultados = [];
}

function openSugs(){
  if (ulSugs.innerHTML.trim() !== '') ulSugs.classList.remove('hidden');
}

async function ensureLocalidades(){
  if (LOCALIDADES.length) return;
  try { await cargarLocalidades(); } catch(e){ console.warn('No se pudo precargar localidades:', e); }
}

function renderSugerencias(query){
  if (!sugResultados.length){ closeSugs(); return; }
  ulSugs.innerHTML = sugResultados.map((l, i) => {
    const nombre = highlight(l.nombre, query);
    const depto  = l.departamento ? `${l.departamento}, ` : '';
    const prov   = l.provincia || '';
    const extra  = escapeHtml(`${depto}${prov}`);
    const active = (i === sugIndex) ? ' class="active"' : '';
    return `<li data-idx="${i}"${active}><strong>${nombre}</strong> <small>(${extra})</small></li>`;
  }).join('');
  openSugs();
  ulSugs.querySelectorAll('li').forEach(li=>{
    li.onclick = () => {
      const i = Number(li.getAttribute('data-idx'));
      elegirSugerencia(i);
    };
  });
}

function elegirSugerencia(i){
  const l = sugResultados[i];
  if (!l) return;
  const provincia = l.provincia ? `, ${l.provincia}` : '';
  inputUbic.value = `${l.nombre}${provincia}`;
  closeSugs();
}

async function filtrarSugerencias(q){
  const query = (q || '').trim();
  if (!query) return closeSgs();
  await ensureLocalidades();

  const ql = query.toLowerCase();
  sugResultados = LOCALIDADES
    .filter(l =>
      (l.nombre && l.nombre.toLowerCase().includes(ql)) ||
      (l.provincia && l.provincia.toLowerCase().includes(ql)) ||
      (l.departamento && l.departamento.toLowerCase().includes(ql))
    )
    .slice(0, 12);

  sugIndex = -1;
  renderSugerencias(query);
}

// Input con debounce
inputUbic.addEventListener('input', (e)=>{
  clearTimeout(sugTimer);
  sugTimer = setTimeout(()=> filtrarSugerencias(e.target.value), 120);
});

// Navegación con teclado
inputUbic.addEventListener('keydown', (e)=>{
  const open = !ulSugs.classList.contains('hidden') && sugResultados.length > 0;
  if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
    filtrarSugerencias(inputUbic.value);
    return;
  }
  if (!open) return;

  if (e.key === 'ArrowDown') {
    e.preventDefault();
    sugIndex = (sugIndex + 1) % sugResultados.length;
    renderSugerencias(inputUbic.value.trim());
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    sugIndex = (sugIndex - 1 + sugResultados.length) % sugResultados.length;
    renderSugerencias(inputUbic.value.trim());
  } else if (e.key === 'Enter') {
    e.preventDefault();
    if (sugIndex >= 0) elegirSugerencia(sugIndex);
    else closeSugs();
  } else if (e.key === 'Escape') {
    e.preventDefault();
    closeSugs();
  }
});

// Cerrar al hacer click fuera
document.addEventListener('click', (e)=>{
  const isInside = e.target === inputUbic || ulSugs.contains(e.target);
  if (!isInside) closeSugs();
});

// ---------- Arranque ----------
(async function init(){
  try { await ensureLocalidades(); } catch {}
  if (auth.token){ showEventos(); listar(); }
  else { showLogin(); }
})();
