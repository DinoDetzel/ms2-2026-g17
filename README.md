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

- **Ingreso al sistema:** se ingresa con usuario y contraseña, validados por la API contra la base de datos (las contraseñas se guardan como hash). El navegador guarda solo un token de sesión, que dura 12 horas o hasta que se presiona `Salir`. En la barra superior se muestran el nombre, el apellido y el rol del usuario.
- **Base de datos:** SQLite en `datos/bomberos.db`, que se crea sola al iniciar el servidor con las unidades y checklists de `public/js/data.js`. El primer admin se crea con `npm run crear-admin` (ver la sección *Base de datos y primer usuario*).
- **API:** usuarios y roles (`bombero`, `encargado`, `admin`), guardado y consulta de controles, pendientes, mantenimiento por km y resumen del día. Detalle en [docs/api.md](docs/api.md).
- **Menú según el rol:** todos ven los sectores (`Materiales`, `Automotores` y `Electricidad`), `Control operativo` y los datos de los encargados de cada sector. `Usuarios` aparece solo para el admin. Esconder una opción es solo visual: los permisos los controla la API, que responde 403 a un rol sin permiso.
- **Automotores:** grilla con las 14 unidades del cuartel. Al elegir una se muestra su checklist de control, con carga del nivel de combustible y del kilometraje actual.
- **Materiales:** grilla con las unidades que llevan equipamiento, más `CENTRAL` y `DESTACAMENTO`. Cada checklist muestra la cantidad que debería haber de cada elemento.
- **Checklists de control:** los ítems de cada unidad se piden a la API. Cada ítem se marca como `Bien` o `Mal`; al marcar `Mal` se abre un campo para detallar el problema. El nivel de combustible se elige con botones (`VACIO`, `1/4`, `1/2`, `3/4`, `LLENO`). Algunos ítems piden un dato escrito (por ejemplo, horas de uso o cantidad de aire de un cilindro); esos son opcionales.
- **Barra de progreso:** abajo de la pantalla se ve cuántos ítems obligatorios van revisados (por ejemplo, `28 de 30 revisados`). Mientras falte algo, el botón dice `Faltan N ítems` y no deja guardar; `Ver qué falta` marca los ítems incompletos y lleva al primero.
- **Guardar el control:** `Guardar control` revisa el kilometraje en Automotores y manda el control a `POST /api/controles`. La fecha y el usuario los pone el servidor. Al guardar se avisa cuántos ítems quedaron pendientes de arreglo. Si la sesión venció, vuelve al login.
- **Control operativo (historial y pendientes):** se abre desde el menú. Tiene una pantalla de inicio con el resumen del día (unidades sin controlar, pendientes y avisos de service), el historial de controles con filtros por unidad y por fechas y el detalle de cada control, y los pendientes (ítems marcados `Mal` sin resolver) agrupados por unidad. Solo `encargado` y `admin` pueden marcar un pendiente como resuelto.
- **Usuarios (solo admin):** crear usuarios, cambiar su rol y darlos de baja o reactivarlos. Un admin no puede cambiar su propio rol ni darse de baja.
- **Pensado para celular:** la interfaz se diseñó primero para pantallas chicas (botones grandes, barra de progreso fija abajo) y se adapta a tablet y PC.
- **Agregar unidades:** las grillas y los checklists se generan a partir de `public/js/data.js` (la base carga desde ahí las unidades que falten al iniciar el servidor), así que para sumar una unidad alcanza con cargar su lista ahí.

## 🚒 Funcionalidades a implementar

Lo que está planificado y todavía no está implementado:

- **Sector Electricidad:** gestión de tareas sobre las luces de las autobombas y las instalaciones eléctricas del cuartel. Hoy el botón solo muestra un aviso de que está en construcción.
- **Inventario y stock:** administrar altas, bajas y el estado de herramientas y equipamiento especializado (trauma, rescate en altura, riesgo eléctrico, equipos de respiración autónoma).
- **Vencimientos y alertas:** seguimiento de VTV, services y otros vencimientos de las unidades, con avisos de lo que requiere atención.
- **Grillas desde el backend:** los botones de las grillas todavía salen de `data.js`; los checklists ya se piden a la API.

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
│   │   ├── style.css       (login, menu, control y usuarios)
│   │   └── historial.css
│   ├── js/
│   │   ├── historial/      (inicio, historial y pendientes de Control operativo)
│   │   ├── pantallas/      (login, menu, control y usuarios: usan el DOM)
│   │   ├── api.js          (cliente de la API y token de sesion, se testea)
│   │   ├── app.js          (arranque: conecta las pantallas)
│   │   ├── controles.js    (logica del checklist sin DOM, se testea)
│   │   ├── data.js         (checklists por unidad)
│   │   ├── dom.js          (ayudas para dibujar)
│   │   └── roles.js        (que ve cada rol y alta de usuarios, se testea)
│   ├── historial.html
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

Para entrar hace falta un usuario. El primero tiene que ser un admin, que después crea a los demás desde la pantalla `Usuarios` (o con `POST /api/usuarios`):
```bash
ADMIN_PASSWORD='una-clave-larga' npm run crear-admin
```
En Windows (PowerShell):
```powershell
$env:ADMIN_PASSWORD='una-clave-larga'; npm run crear-admin
```
También se puede poner `ADMIN_PASSWORD` en el `.env` y correr solo `npm run crear-admin`.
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
- `test/controles.test.js`: `obtenerControles`, nombres de unidades, nombre del usuario en el encabezado y armado del control que se envía, con casos normales, límite y de error.
- `test/progreso.test.js`: qué ítems faltan y la barra de progreso (con 0 y con todos revisados), y que use las mismas reglas que el guardado.
- `test/roles.test.js`: qué opciones ve cada rol y el formulario de alta de usuarios.
- `test/api-cliente.test.js` y `test/sesion.test.js`: el cliente de la API del frontend y que el token de sesión se guarde en un solo lugar, compartido por todas las pantallas.
- `test/menu.test.js`: que el menú tenga el acceso a `Control operativo` y que lo vean todos los roles.
- `test/historial-filtros.test.js` y `test/historial-api.test.js`: filtros y fechas del historial, agrupación de pendientes y su cliente de la API.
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

El proyecto se encuentra en desarrollo. El backend en Node.js y Express tiene base de datos SQLite, login con roles y la API completa de controles. El frontend usa el login real, guarda los controles en la base, muestra el historial y los pendientes, y permite administrar usuarios.

Tiene tests automatizados del backend, de la base de datos, de la lógica del frontend (checklist, progreso, roles, historial y cliente de la API) y de los datos. La interfaz (navegación y pantallas) se prueba a mano.
