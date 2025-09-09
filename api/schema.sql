-- schema.sql
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS eventos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  titulo TEXT NOT NULL,
  descripcion TEXT DEFAULT '',
  ubicacion TEXT NOT NULL,
  fecha_evento TEXT NOT NULL,              -- ISO 8601: YYYY-MM-DDTHH:MM
  capacidad INTEGER NOT NULL CHECK (capacidad >= 0),
  tipo TEXT NOT NULL CHECK (tipo IN ('conferencia','fiesta','taller','meetup','otro')),
  organizador TEXT DEFAULT '',
  precio REAL DEFAULT 0,
  etiquetas TEXT DEFAULT '[]',             -- JSON string de array de strings
  url TEXT DEFAULT '',
  estado TEXT NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo','cancelado')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_eventos_busqueda ON eventos (titulo, ubicacion, tipo, fecha_evento);
