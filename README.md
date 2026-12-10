# 🚒 Sistema de Control Operativo para Cuartel de Bomberos

Materia: Metodología de Sistemas II (MSII) — 2026

Grupo: 17

## 👥 Integrantes
Luca Aversano

Dino Detzel

Joaquín Robles

Owen Braggi Bamberger Carrasco

## 📋 Descripción

Este proyecto consiste en un sistema de gestión diseñado para optimizar la logística y la operatividad de un cuartel de bomberos.

La plataforma busca digitalizar y centralizar el control diario de los vehículos, el inventario de materiales y equipamiento, las tareas de electricidad de las autobombas e instalaciones del cuartel y las revisiones periódicas.

El objetivo principal es facilitar el seguimiento del mantenimiento y permitir que las unidades, herramientas y equipamiento críticos se encuentren en condiciones adecuadas para el servicio.

## 🎯 Objetivos

- Centralizar la información operativa del cuartel.

- Facilitar el control y mantenimiento de los vehículos.

- Administrar el inventario de materiales y equipamiento.

- Registrar y realizar revisiones periódicas.

- Gestionar tareas relacionadas con electricidad.

- Visualizar tareas pendientes y necesidades de mantenimiento.

- Facilitar el acceso a la información necesaria para mantener las unidades y equipamientos en condiciones operativas.

## ✅ Funcionalidades actuales

Lo que se puede usar hoy al ejecutar el proyecto en `http://localhost:3000`:

- **Ingreso al sistema:** se ingresa con usuario y contraseña. La pantalla todavía usa un único usuario provisorio (`admin` / `admin1234`) validado en el navegador, aunque la API ya tiene el login real (`POST /api/auth/login`). El navegador recuerda la sesión hasta que se presiona `CERRAR SESIÓN`.
- **Base de datos:** SQLite en `datos/bomberos.db`, que se crea sola al iniciar el servidor con las unidades y checklists de `public/js/data.js`. El primer admin se crea con `npm run crear-admin` (ver la sección *Base de datos y primer usuario*).
- **API:** usuarios y roles (`bombero`, `encargado`, `admin`), guardado y consulta de controles, pendientes, mantenimiento por km y resumen del día. Detalle en [docs/api.md](docs/api.md).
- **Menú de sectores:** acceso a `Materiales`, `Automotores` y `Electricidad`, junto con los datos de los encargados de cada sector.
- **Automotores:** grilla con las 14 unidades del cuartel. Al elegir una se muestra su checklist de control, con carga del nivel de combustible y del kilometraje actual.
- **Materiales:** grilla con las unidades que llevan equipamiento, más `CENTRAL` y `DESTACAMENTO`. Cada checklist muestra la cantidad que debería haber de cada elemento.
- **Checklists de control:** cada ítem se marca como `Bien` o `Mal`; al marcar `Mal` se habilita un campo para detallar el problema. Algunos ítems piden un dato escrito (por ejemplo, horas de uso o cantidad de aire de un cilindro). Cada control incluye la fecha en que se realiza.
- **Agregar unidades:** las grillas y los checklists se generan a partir de `public/js/data.js`, así que para sumar una unidad alcanza con cargar su lista ahí.

> **Importante:** la API ya guarda los controles en la base, pero el botón `GUARDAR CONTROL` de la pantalla todavía es una simulación: no llama a la API, así que lo cargado en un checklist se pierde al salir o recargar la página.

## 🚒 Funcionalidades a implementar

Lo que está planificado y todavía no está implementado:

- **Guardado de los controles desde la pantalla:** conectar `GUARDAR CONTROL` con `POST /api/controles` (la API y la base ya lo soportan) y mostrar el historial.
- **Sector Electricidad:** gestión de tareas sobre las luces de las autobombas y las instalaciones eléctricas del cuartel. Hoy el botón solo muestra un aviso de que está en construcción.
- **Inventario y stock:** administrar altas, bajas y el estado de herramientas y equipamiento especializado (trauma, rescate en altura, riesgo eléctrico, equipos de respiración autónoma).
- **Vencimientos y alertas:** seguimiento de VTV, services y otros vencimientos de las unidades, con avisos de lo que requiere atención.
- **Tareas pendientes:** listado de mantenimientos necesarios y equipos que requieren revisión, generado a partir de los controles con ítems en `Mal`.
- **Login de la pantalla contra la API:** usar `POST /api/auth/login` en lugar del usuario provisorio del navegador.
- **Pantallas de usuarios y pendientes:** los usuarios, roles y pendientes ya existen en la API, pero todavía no tienen pantalla.
- **Checklists desde el backend:** servir los checklists desde la API en lugar de cargarlos en el navegador con `data.js`.

## 🛠️ Tecnologías

El proyecto utiliza actualmente:

`Node.js` — entorno de ejecución del backend.

`Express` — framework utilizado para desarrollar el servidor y la API.

`SQLite` (`better-sqlite3`) — base de datos, guardada en un archivo.

`bcryptjs` y `jsonwebtoken` — hash de contraseñas y tokens de sesión.

`HTML` — estructura del frontend.

`CSS` — estilos de la interfaz.

`JavaScript` — lógica del frontend.

Herramientas de desarrollo:

`node:test` y `supertest` — tests automatizados.

`ESLint` — análisis estático del código.

`GitHub Actions` — corre lint y tests en cada push o pull request a `main` y `dev`.

## 📁 Estructura del proyecto

```text
ms2-2026-g17/
│
├── .github/
│   └── workflows/
│       └── ci.yml
│
├── docs/
│   ├── evidencia/
│   │   ├── eslint-antes.txt
│   │   ├── eslint-despues.txt
│   │   └── script.original.js
│   ├── api.md
│   ├── calidad.md
│   ├── decisiones-diseno.md
│   └── testing.md
│
├── public/
│   ├── css/
│   │   └── style.css
│   ├── js/
│   │   ├── app.js          (interfaz, usa el DOM)
│   │   ├── controles.js    (logica sin DOM, se testea)
│   │   └── data.js         (checklists por unidad)
│   └── index.html
│
├── src/
│   ├── auth/               (login con JWT y permisos por rol)
│   ├── db/                 (base SQLite: esquema, carga de data.js, repo y crear-admin)
│   ├── reglas/             (reglas de negocio: reincidentes, mantenimiento, resumen...)
│   ├── routes/             (rutas /api)
│   ├── app.js              (app de Express, se testea)
│   ├── config.js           (variables de entorno)
│   ├── validaciones.js
│   └── server.js           (abre la base y arranca el servidor)
│
├── test/                   (tests de la API, la base, las reglas y el frontend)
│
├── datos/                  (base SQLite local; se crea sola y no se sube a git)
│
├── .env.example
├── .gitignore
├── eslint.config.js
├── package.json
├── package-lock.json
└── README.md
```

## 💻 Requisitos

Para ejecutar el proyecto se necesita tener instalado:

`Node.js`

`npm`

`Git`

Se puede comprobar la instalación mediante:
```bash
node --version
```
```bash
npm --version
```
```bash
git --version
```
**Versión de Node.js:** se necesita Node.js **20.19 o superior, 22.13 o superior, o 24 en adelante** (Node 23 no es compatible con ESLint).

Se recomienda **Node.js 22 LTS**, que es la versión con la que se ejecutan el lint y los tests en GitHub Actions.

## 📥 Instalación

1. Clonar el repositorio:
```bash
git clone https://github.com/DinoDetzel/ms2-2026-g17.git
```
2. Ingresar a la carpeta del proyecto:
```bash
cd ms2-2026-g17
```
3. Instalar las dependencias:
```bash
npm install
```
Las dependencias están declaradas en package.json y sus versiones concretas se registran en package-lock.json.

## ⚙️ Configuración

El proyecto utiliza variables de entorno para configurar determinados parámetros de ejecución.

Se proporciona el archivo .env.example como referencia.

Actualmente contiene:

`PORT=3000`

`DB_RUTA=datos/bomberos.db` (archivo de la base; una ruta relativa se toma desde la carpeta del proyecto)

`JWT_SECRETO=` (clave para firmar las sesiones; si queda vacía se genera una al iniciar y las sesiones se cierran al reiniciar el servidor)

`ADMIN_USUARIO=admin` y `ADMIN_PASSWORD=` (solo para `npm run crear-admin`)

`SERVICE_CADA_KM=10000` (cada cuantos km va al service una unidad AUTO)

`SERVICE_AVISO_KM=1000` (desde cuantos km antes se avisa que le toca)

Para configurar el entorno local, crear un archivo .env tomando como referencia .env.example. El servidor lo lee solo al iniciar; si una variable también está definida en la terminal, gana la de la terminal.

Para generar un `JWT_SECRETO`:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## 🗄️ Base de datos y primer usuario

La base es un archivo SQLite (`datos/bomberos.db` por defecto). No hay que instalar nada aparte: se crea sola la primera vez que se inicia el servidor y se cargan las unidades y checklists de `public/js/data.js`. Si después se agrega una unidad en `data.js`, se carga en la base al reiniciar el servidor.

La carpeta `datos/` está en `.gitignore`: cada uno tiene su propia base local.

Para entrar hace falta un usuario. El primero tiene que ser un admin, que después crea a los demás desde la API (`POST /api/usuarios`):
```bash
ADMIN_PASSWORD='una-clave-larga' npm run crear-admin
```
La contraseña tiene que tener al menos 8 caracteres. El usuario es `admin` salvo que se defina `ADMIN_USUARIO`. Si ese usuario ya existe, no se modifica. Mientras no haya ningún admin, el servidor lo avisa al iniciar.

Para empezar de cero, borrar la carpeta `datos/` (se pierden los controles y usuarios cargados).

## ▶️ Ejecución

Para iniciar el proyecto en modo desarrollo:
```bash
npm run dev
```
El servidor estará disponible en:

http://localhost:3000

También se puede iniciar mediante:
```bash
npm start
```
## 🔌 API

### `GET /api/health`

**Objetivo:** comprobar que el backend está funcionando.

**Entrada:** no recibe parámetros, body ni headers especiales.

**Salida:**

| Estado | Cuándo | Respuesta |
|---|---|---|
| `200 OK` | El servidor está funcionando | `{ "status": "ok", "message": "Sistema de Bomberos funcionando" }` |

Con el servidor en marcha, se puede probar abriendo http://localhost:3000/api/health en el navegador.

El resto de la API (login, unidades, controles, pendientes, mantenimiento, resumen y usuarios) está documentado en [docs/api.md](docs/api.md). Todas esas rutas, salvo el login, piden el header `Authorization: Bearer <token>`.

### Errores

Cualquier ruta bajo `/api` que no exista, o un método no admitido (por ejemplo, `POST /api/health`), responde:

| Estado | Respuesta |
|---|---|
| `404 Not Found` | `{ "status": "error", "message": "Ruta no encontrada" }` |

La respuesta de error es JSON (y no la página HTML por defecto de Express) para que un cliente que espera JSON pueda interpretarla.

Estos casos están verificados en `test/api.test.js`.

## ✅ Tests

Los tests están en la carpeta `test/` y usan `node:test` (incluido en Node) y `supertest`.

```bash
npm test
```

Con reporte de cobertura:

```bash
npm run test:coverage
```

Qué se prueba:

- `test/api.test.js`: endpoint `/api/health`, rutas inexistentes y archivos estáticos.
- `test/rutas.test.js`, `test/validaciones.test.js` y los de reglas (`reincidentes`, `mantenimiento`, `trazabilidad`, `resumen`): las rutas de la API y sus reglas.
- `test/contrato.test.js`: que la base SQLite y el login real cumplan la misma interfaz que los dobles de prueba.
- `test/db.test.js`: carga de unidades desde `data.js`, admin inicial, tokens vencidos o ajenos, y un recorrido completo de la API con la base real (en memoria, no deja archivos).
- `test/controles.test.js`: `obtenerControles`, nombres de unidades y validación del login, con casos normales, límite y de error.
- `test/datos.test.js`: que los checklists de `data.js` estén bien cargados.

Si todo está bien la salida termina con `fail 0`. Los tests marcados como `todo` son problemas detectados en los datos que todavía no corregimos; se muestran pero no hacen fallar la corrida.

El detalle de cada caso y por qué lo elegimos está en [docs/testing.md](docs/testing.md).

## 🔍 Calidad de código

```bash
npm run lint     # ESLint
npm run check    # lint + tests
```

Qué encontramos con ESLint y los tests, y qué cambiamos: [docs/calidad.md](docs/calidad.md).

## 🚧 Estado actual

El proyecto se encuentra en desarrollo. El backend en Node.js y Express tiene base de datos SQLite, login con roles y la API completa de controles. El frontend todavía usa el login provisorio, los checklists salen de `data.js` y el guardado del control todavía no llama a la API.

Tiene tests automatizados del backend, de la base de datos, de la lógica del checklist y de los datos. La interfaz (navegación y pantallas) todavía se prueba a mano.
