# 📌 Rastreador de Eventos Locales

Aplicación web para **gestionar eventos comunitarios**: crear, buscar, editar y eliminar.  
Incluye **login de usuarios**, validaciones en frontend/backend, y protección contra inyecciones SQL/XSS.

---

## 🛠️ Tecnologías utilizadas

### Backend
- Node.js + Express
- SQLite (base embebida)
- better-sqlite3 (consultas preparadas)
- bcryptjs (hash de contraseñas)
- jsonwebtoken (auth con JWT)
- helmet (seguridad headers)
- cors (CORS)
- express-rate-limit (protección contra abuso)
- dotenv (variables de entorno)

### Frontend
- HTML, CSS y JavaScript vanilla
- DOMPurify (sanitización contra XSS)
- LocalStorage (persistencia de token)
- Fetch API (consumo de API)

---

## 📂 Estructura de carpetas

rastreador-eventos/
├── api/               → Backend (API + DB)
│   ├── server.js      → Configuración Express
│   ├── db.js          → Conexión SQLite
│   ├── init-db.js     → Inicialización DB
│   ├── schema.sql     → Definición de tablas
│   ├── routes/        → Rutas (auth, eventos)
│   └── middleware/    → Middleware auth
├── frontend/          → SPA (HTML, CSS, JS)
    ├── index.html
    ├── styles.css
    ├── app.js

---

## ⚙️ Instalación y ejecución

### 1. Clonar el repo y entrar a `api/`

cd rastreador-eventos/api
npm install

### 2. Inicializar la base de datos

npm run db:init

Esto crea `eventos.db` con las tablas `users` y `eventos`.

### 3. Levantar la API + frontend

npm run dev


La API y la SPA quedan disponibles en:  
👉 [http://localhost:3000](http://localhost:3000)

---

## 🔑 Uso básico

### 1. Crear usuario
- Ir a `http://localhost:3000`
- En **Login** → opción “Registrar usuario nuevo”
- Email válido + contraseña (mínimo 8 caracteres)

### 2. Login
- Completar email/contraseña
- La SPA guarda el **JWT** en `localStorage`

### 3. Eventos
- **Crear**: completar formulario → Guardar  
- **Listar**: búsqueda con filtros + paginación  
- **Editar**: botón *Editar* → precarga formulario  
- **Eliminar**: botón *Borrar* → confirmación  

---

## 🔒 Seguridad implementada

### Validaciones
- **Frontend**: RegEx + DOMPurify (XSS).  
- **Backend**: RegEx + consultas preparadas (SQLi).  

### Autenticación
- Registro/login con bcrypt + JWT.  
- Endpoints protegidos (`POST/PUT/DELETE /api/eventos`) requieren `Authorization: Bearer <token>`.

### Pruebas de inyección
- **SQLi** → Buscar con `' OR 1=1 --`  
  👉 Respuesta: no rompe ni devuelve todos.  
- **XSS** → Descripción: `<script>alert(1)</script>`  
  👉 Respuesta: sanitizado, no ejecuta.  

---

## 📚 Conceptos de testing aplicados

- **Error**: acción equivocada del programador (ej: no sanitizar).  
- **Defecto**: bug en el código (ej: parseo de coma decimal).  
- **Falla**: comportamiento incorrecto en ejecución (ej: no guardar evento).  
- **Falso positivo**: se rechaza dato válido (ej: URL correcta bloqueada).  
- **Falso negativo**: se acepta dato inválido (ej: script que pasa sin sanitizar).  

---

## 🗄️ Base de datos

Archivo: `rastreador-eventos/api/eventos.db`

Abrir con:
- **VS Code** → extensión *SQLite Viewer*.  
- **DB Browser for SQLite** → https://sqlitebrowser.org/  


---

