// routes/eventos.routes.js
const express = require('express');
const router = express.Router();
const db = require('../db');

// ---------- Validaciones simples (espejo en frontend más adelante)
const REGEX = {
  titulo: /^[\p{L}\p{N}\s.,:;()'"\-]{3,100}$/u,
  ubicacion: /^[\p{L}\p{N}\s.,:;()'"/\-]{3,120}$/u,
  tipo: /^(conferencia|fiesta|taller|meetup|otro)$/,
  url: /^https?:\/\/[^\s]+$/i
};

function validarEvento(body, { parcial = false } = {}) {
  const errs = [];

  const isPresent = (v) => v !== undefined && v !== null;

  if (!parcial || isPresent(body.titulo)) {
    const v = String(body.titulo ?? '').trim();
    if (!(REGEX.titulo.test(v))) errs.push('Título inválido (3–100, sin símbolos raros).');
  }

  if (!parcial || isPresent(body.ubicacion)) {
    const v = String(body.ubicacion ?? '').trim();
    if (!(REGEX.ubicacion.test(v))) errs.push('Ubicación inválida (3–120).');
  }

  if (!parcial || isPresent(body.fecha_evento)) {
    const v = String(body.fecha_evento ?? '').trim();
    // Validar formato ISO mínimo YYYY-MM-DDTHH:MM
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v)) errs.push('fecha_evento debe ser ISO YYYY-MM-DDTHH:MM.');
    else {
      const now = new Date();
      const dt = new Date(v);
      if (isNaN(dt.getTime())) errs.push('fecha_evento inválida.');
      // Si querés bloquear pasado, descomentá:
      // if (dt < now) errs.push('fecha_evento no puede ser en el pasado.');
    }
  }

  if (!parcial || isPresent(body.capacidad)) {
    const n = Number(body.capacidad);
    if (!Number.isInteger(n) || n < 0 || n > 100000) errs.push('Capacidad debe ser entero 0–100000.');
  }

  if (!parcial || isPresent(body.tipo)) {
    const v = String(body.tipo ?? '').trim();
    if (!REGEX.tipo.test(v)) errs.push("Tipo inválido (conferencia|fiesta|taller|meetup|otro).");
  }

  // Opcionales
  if (isPresent(body.precio)) {
    const p = Number(body.precio);
    if (!Number.isFinite(p) || p < 0 || p > 1_000_000) errs.push('Precio debe ser 0–1,000,000.');
  }
  if (isPresent(body.url) && body.url !== '') {
    const u = String(body.url).trim();
    if (!REGEX.url.test(u)) errs.push('URL inválida (debe iniciar con http(s)://).');
  }
  if (isPresent(body.estado)) {
    const e = String(body.estado).trim();
    if (!/^(activo|cancelado)$/.test(e)) errs.push('Estado inválido (activo|cancelado).');
  }
  if (isPresent(body.etiquetas)) {
    if (!Array.isArray(body.etiquetas)) errs.push('Etiquetas debe ser un array de strings.');
    else if (body.etiquetas.length > 10) errs.push('Máximo 10 etiquetas.');
    else {
      for (const tag of body.etiquetas) {
        if (typeof tag !== 'string' || !/^[\p{L}\p{N}\s\-]{1,20}$/u.test(tag)) {
          errs.push(`Etiqueta inválida: "${tag}"`);
          break;
        }
      }
    }
  }

  return errs;
}

// ---------- GET /api/eventos (listado con filtros y paginación)
router.get('/', (req, res) => {
  const {
    page = '1',
    limit = '10',
    q = '',
    tipo = '',
    desde = '',
    hasta = '',
    estado = ''
  } = req.query;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
  const offset = (pageNum - 1) * limitNum;

  const params = {};
  const where = [];

  if (q) {
    // Buscamos en título y ubicación (evita SQLi al ser parámetros)
    where.push('(titulo LIKE @q OR ubicacion LIKE @q)');
    params.q = `%${q}%`;
  }
  if (tipo && REGEX.tipo.test(tipo)) {
    where.push('tipo = @tipo');
    params.tipo = tipo;
  }
  if (estado && /^(activo|cancelado)$/.test(estado)) {
    where.push('estado = @estado');
    params.estado = estado;
  }
  if (desde) {
    where.push('fecha_evento >= @desde');
    params.desde = desde;
  }
  if (hasta) {
    where.push('fecha_evento <= @hasta');
    params.hasta = hasta;
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const totalStmt = db.prepare(`SELECT COUNT(*) AS c FROM eventos ${whereSql}`);
  const { c: total } = totalStmt.get(params);

  const itemsStmt = db.prepare(`
    SELECT id, titulo, ubicacion, fecha_evento, capacidad, tipo, estado, precio
    FROM eventos
    ${whereSql}
    ORDER BY datetime(fecha_evento) ASC
    LIMIT @limit OFFSET @offset
  `);

  const items = itemsStmt.all({ ...params, limit: limitNum, offset });

  res.json({
    items,
    total,
    page: pageNum,
    limit: limitNum,
    pages: Math.ceil(total / limitNum)
  });
});

// ---------- POST /api/eventos (crear)
router.post('/', (req, res) => {
  const body = req.body || {};
  const errores = validarEvento(body);

  if (errores.length) {
    return res.status(400).json({ message: 'Validación falló', errores });
  }

  // Limpiezas simples server-side
  const titulo = String(body.titulo).trim();
  const descripcion = String(body.descripcion ?? '').trim();
  const ubicacion = String(body.ubicacion).trim();
  const fecha_evento = String(body.fecha_evento).trim();
  const capacidad = Number(body.capacidad);
  const tipo = String(body.tipo).trim();

  const organizador = String(body.organizador ?? '').trim();
  const precio = Number(body.precio ?? 0);
  const etiquetas = Array.isArray(body.etiquetas) ? body.etiquetas : [];
  const url = String(body.url ?? '').trim();
  const estado = String(body.estado ?? 'activo').trim();

  const insert = db.prepare(`
    INSERT INTO eventos
      (titulo, descripcion, ubicacion, fecha_evento, capacidad, tipo,
       organizador, precio, etiquetas, url, estado, created_at, updated_at)
    VALUES
      (@titulo, @descripcion, @ubicacion, @fecha_evento, @capacidad, @tipo,
       @organizador, @precio, @etiquetas, @url, @estado, datetime('now'), datetime('now'))
  `);

  const info = insert.run({
    titulo,
    descripcion,
    ubicacion,
    fecha_evento,
    capacidad,
    tipo,
    organizador,
    precio,
    etiquetas: JSON.stringify(etiquetas),
    url,
    estado
  });

  const row = db.prepare(`
    SELECT *
    FROM eventos
    WHERE id = @id
  `).get({ id: info.lastInsertRowid });

  res.status(201).json(row);
});

module.exports = router;

// ---------- GET /api/eventos/:id (detalle)
router.get('/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: 'ID inválido' });
    }
  
    const row = db.prepare(`SELECT * FROM eventos WHERE id = ?`).get(id);
  
    if (!row) return res.status(404).json({ message: 'Evento no encontrado' });
  
    res.json(row);
  });

  // ---------- PUT /api/eventos/:id (editar)
router.put('/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: 'ID inválido' });
    }
  
    const existing = db.prepare(`SELECT * FROM eventos WHERE id = ?`).get(id);
    if (!existing) return res.status(404).json({ message: 'Evento no encontrado' });
  
    const body = req.body || {};
    const errores = validarEvento(body, { parcial: true });
    if (errores.length) {
      return res.status(400).json({ message: 'Validación falló', errores });
    }
  
    const update = db.prepare(`
      UPDATE eventos
      SET
        titulo = COALESCE(@titulo, titulo),
        descripcion = COALESCE(@descripcion, descripcion),
        ubicacion = COALESCE(@ubicacion, ubicacion),
        fecha_evento = COALESCE(@fecha_evento, fecha_evento),
        capacidad = COALESCE(@capacidad, capacidad),
        tipo = COALESCE(@tipo, tipo),
        organizador = COALESCE(@organizador, organizador),
        precio = COALESCE(@precio, precio),
        etiquetas = COALESCE(@etiquetas, etiquetas),
        url = COALESCE(@url, url),
        estado = COALESCE(@estado, estado),
        updated_at = datetime('now')
      WHERE id = @id
    `);
  
    update.run({
      id,
      titulo: body.titulo ? String(body.titulo).trim() : null,
      descripcion: body.descripcion ? String(body.descripcion).trim() : null,
      ubicacion: body.ubicacion ? String(body.ubicacion).trim() : null,
      fecha_evento: body.fecha_evento ? String(body.fecha_evento).trim() : null,
      capacidad: body.capacidad !== undefined ? Number(body.capacidad) : null,
      tipo: body.tipo ? String(body.tipo).trim() : null,
      organizador: body.organizador ? String(body.organizador).trim() : null,
      precio: body.precio !== undefined ? Number(body.precio) : null,
      etiquetas: Array.isArray(body.etiquetas) ? JSON.stringify(body.etiquetas) : null,
      url: body.url ? String(body.url).trim() : null,
      estado: body.estado ? String(body.estado).trim() : null
    });
  
    const row = db.prepare(`SELECT * FROM eventos WHERE id = ?`).get(id);
    res.json(row);
  });

// ---------- DELETE /api/eventos/:id (eliminar)
router.delete('/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: 'ID inválido' });
    }
  
    const existing = db.prepare(`SELECT * FROM eventos WHERE id = ?`).get(id);
    if (!existing) return res.status(404).json({ message: 'Evento no encontrado' });
  
    // Hard delete
    db.prepare(`DELETE FROM eventos WHERE id = ?`).run(id);
  
    res.json({ message: `Evento ${id} eliminado` });
  });

