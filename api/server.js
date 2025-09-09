// server.js
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
require('dotenv').config();

const { requireAuth } = require('./middleware/auth');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(helmet());
app.use(cors());
app.use(express.json());

// Health
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// Auth
const authRouter = require('./routes/auth.routes');
app.use('/api/auth', authRouter);

// Eventos (protegido)
const eventosRouter = require('./routes/eventos.routes');
app.use('/api/eventos', requireAuth, eventosRouter);

// server.js (agregar arriba de app.listen)
const path = require('path');

// Servir la SPA estática
const FRONT_DIR = path.join(__dirname, '..', 'frontend');
app.use(express.static(FRONT_DIR));

const georefProxy = require('./routes/georef-proxy');
app.use('/api/georef', georefProxy);

// (opcional) si querés que rutas desconocidas devuelvan index.html
// app.get('*', (req, res) => res.sendFile(path.join(FRONT_DIR, 'index.html')));

// Listen
app.listen(PORT, () => {
  console.log(`API escuchando en http://localhost:${PORT}`);
});
