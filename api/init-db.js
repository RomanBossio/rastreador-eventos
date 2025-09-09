// init-db.js
const fs = require('fs');
const path = require('path');
require('dotenv').config();
const db = require('./db');

const schemaPath = path.join(__dirname, 'schema.sql');
const sql = fs.readFileSync(schemaPath, 'utf8');

db.exec(sql);
console.log('✅ Base de datos inicializada con schema.sql');
