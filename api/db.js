// db.js
const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'eventos.db');

// Abrimos la conexión (persistente en el proceso)
const db = new Database(DB_PATH, { verbose: null });

// Buenas prácticas SQLite
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

module.exports = db;
