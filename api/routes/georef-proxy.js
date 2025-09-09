// routes/georef-proxy.js
const express = require('express');
const router = express.Router();

// Cache en memoria (7 días)
let cache = { data: null, ts: 0 };
const TTL_MS = 7 * 24 * 60 * 60 * 1000;

router.get('/localidades', async (_req, res) => {
  try {
    const now = Date.now();

    // Si ya tenemos cache vigente, devolverlo
    if (cache.data && (now - cache.ts) < TTL_MS) {
      return res.json(cache.data);
    }

    // Consultar la API de Georef
    const url = 'https://apis.datos.gob.ar/georef/api/localidades?campos=id,nombre,provincia.nombre,departamento.nombre&max=5000';
    const r = await fetch(url); // Node 18+ tiene fetch integrado
    if (!r.ok) return res.status(502).json({ error: 'Georef no disponible' });

    const data = await r.json();

    // Guardar en cache
    cache = { data, ts: now };

    res.json(data);
  } catch (err) {
    console.error('Proxy Georef error:', err);
    res.status(500).json({ error: 'Error consultando Georef' });
  }
});

module.exports = router;
