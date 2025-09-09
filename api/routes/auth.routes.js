// routes/auth.routes.js
const express = require('express');
const router = express.Router();
const db = require('../db');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const JWT_SECRET = process.env.JWT_SECRET || 'cambia_este_secreto';

// (Opcional) Registro rápido: crea usuario si no existe
router.post('/register', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ message: 'Email y password son requeridos' });
  }
  const emailNorm = String(email).trim().toLowerCase();
  if (!/^[\w.\-]+@[\w.\-]+\.\w{2,}$/i.test(emailNorm)) {
    return res.status(400).json({ message: 'Email inválido' });
  }
  if (String(password).length < 8) {
    return res.status(400).json({ message: 'Password mínimo 8 caracteres' });
  }

  const hash = bcrypt.hashSync(String(password), 10);

  try {
    const stmt = db.prepare(`
      INSERT INTO users (email, password_hash, created_at)
      VALUES (@email, @hash, datetime('now'))
    `);
    stmt.run({ email: emailNorm, hash });
  } catch (e) {
    if (String(e.message).includes('UNIQUE')) {
      return res.status(409).json({ message: 'El email ya existe' });
    }
    return res.status(500).json({ message: 'Error creando usuario' });
  }

  res.status(201).json({ message: 'Usuario creado' });
});

// Login: devuelve JWT
router.post('/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ message: 'Email y password son requeridos' });
  }
  const emailNorm = String(email).trim().toLowerCase();

  const user = db.prepare(`SELECT * FROM users WHERE email = ?`).get(emailNorm);
  if (!user) return res.status(401).json({ message: 'Credenciales inválidas' });

  const ok = bcrypt.compareSync(String(password), user.password_hash);
  if (!ok) return res.status(401).json({ message: 'Credenciales inválidas' });

  const token = jwt.sign(
    { sub: user.id, email: user.email },
    JWT_SECRET,
    { expiresIn: '2h' }
  );

  res.json({ token });
});

module.exports = router;
