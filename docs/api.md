# API - Contrato entre backend y frontend

Todas las respuestas son JSON. Los errores tienen siempre esta forma:

```json
{ "status": "error", "message": "texto para mostrar" }
```

| Codigo | Cuando |
|--------|--------|
| 400 | Dato invalido (validacion, JSON mal formado) |
| 401 | Sin token, token invalido o vencido, login incorrecto |
| 403 | El rol no tiene permiso |
| 404 | No existe (unidad, control, pendiente, usuario o ruta) |
| 409 | El pendiente ya estaba resuelto |

## Autenticacion

Todas las rutas menos `/api/health` y `/api/auth/login` piden el header:

```
Authorization: Bearer <token>
```

| Metodo | Ruta | Quien | Cuerpo / query | Respuesta |
|--------|------|-------|----------------|-----------|
| POST | `/api/auth/login` | todos | `{ usuario, password }` | `{ token }` |
| GET | `/api/auth/yo` | logueado | - | `{ id, usuario, nombre, apellido, rol }` |

Si el usuario no existe o la contrasena esta mal, la respuesta es la misma (401, mismo mensaje).

## Unidades

| Metodo | Ruta | Quien | Respuesta |
|--------|------|-------|-----------|
| GET | `/api/unidades?sector=AUTO` | logueado | `[{ id, sector, nombre }]` (`sector`: `AUTO` o `MAT`, opcional) |
| GET | `/api/unidades/:id/items` | logueado | `[{ id, unidad_id, categoria, descripcion, tipo, cantidad }]` |

## Controles

`POST /api/controles` (logueado)

```json
{
  "unidad_id": 1,
  "km": 15230,
  "combustible": "3/4",
  "resultados": [
    { "item_id": 10, "estado": "bien" },
    { "item_id": 11, "estado": "mal", "observacion": "Freno de mano flojo" }
  ]
}
```

Reglas:
- `km` obligatorio en unidades `AUTO`: entero >= 0 y no menor que el del ultimo control de esa unidad (igual se acepta). Las unidades `MAT` no llevan km.
- `combustible` (opcional, solo `AUTO`): `VACIO`, `1/4`, `1/2`, `3/4`, `LLENO`.
- `estado`: `bien` o `mal`. Si es `mal`, la `observacion` es obligatoria.
- Tienen que venir **todos** los items de la unidad, sin repetir y sin items de otra unidad.
- El usuario sale del token y la fecha la pone el servidor: si la pantalla los manda, se ignoran.

Respuesta `201`: el control guardado (mismo formato que `GET /api/controles/:id`).

| Metodo | Ruta | Respuesta |
|--------|------|-----------|
| GET | `/api/controles?unidad=1&desde=2026-12-01&hasta=2026-12-08` | `[{ id, unidad_id, usuario_id, fecha, km, combustible }]` |
| GET | `/api/controles/:id` | `{ id, unidad_id, usuario_id, fecha, km, combustible, resultados: [{ id, control_id, item_id, estado, observacion, resuelto, resuelto_por }] }` |

Filtros opcionales. Fechas en formato `AAAA-MM-DD`, los dias limite se incluyen. `desde` posterior a `hasta` -> 400.

## Pendientes

| Metodo | Ruta | Quien | Respuesta |
|--------|------|-------|-----------|
| GET | `/api/pendientes?unidad=1` | logueado | resultados con `estado: "mal"` y `resuelto: false`, con `unidad_id` |
| PATCH | `/api/pendientes/:id` | encargado, admin | el resultado con `resuelto: true` y `resuelto_por` |

## Usuarios (solo admin)

| Metodo | Ruta | Cuerpo | Respuesta |
|--------|------|--------|-----------|
| GET | `/api/usuarios` | - | `[{ id, usuario, nombre, apellido, rol, activo }]` |
| POST | `/api/usuarios` | `{ usuario, nombre, apellido, password, rol }` | `201` usuario creado |
| PATCH | `/api/usuarios/:id` | `{ rol?, activo? }` | usuario actualizado |

- `rol`: `bombero`, `encargado` o `admin`. Contrasena de al menos 8 caracteres. Usuario repetido -> 400.
- El admin no se puede dar de baja ni quitarse el rol de admin a si mismo -> 400.
- Nunca se devuelve `password_hash`.

---

## Interfaz interna: lo que la API espera de `src/db` y `src/auth` (parte [1])

`crearApp({ repo, auth })` en `src/app.js` recibe estos dos objetos. Las funciones pueden ser sincronicas (better-sqlite3) o devolver promesas: las rutas usan `await` en todas.
En los tests de rutas se usan dobles con esta misma forma: `test/dobles/repoEnMemoria.js` y `test/dobles/authFalso.js`.

### repo

| Funcion | Devuelve |
|---------|----------|
| `listarUnidades({ sector })` | array de unidades (sin filtro si `sector` es undefined) |
| `buscarUnidad(id)` | unidad o `null` |
| `listarItems(unidadId)` | array de items |
| `ultimoKm(unidadId)` | km del ultimo control de la unidad o `null` |
| `guardarControl({ unidad_id, usuario_id, fecha, km, combustible, resultados })` | id del control nuevo |
| `buscarControles({ unidad, desde, hasta })` | array de controles (filtros opcionales, fechas inclusivas) |
| `buscarControl(id)` | control con `resultados` o `null` |
| `listarPendientes({ unidad })` | resultados mal sin resolver, con `unidad_id` |
| `buscarResultado(id)` | resultado o `null` |
| `resolverPendiente(id, usuarioId)` | - |
| `listarUsuarios()` | array de usuarios |
| `buscarUsuario(usuario)` | usuario (por nombre de usuario) o `null` |
| `buscarUsuarioPorId(id)` | usuario o `null` |
| `crearUsuario({ usuario, nombre, apellido, password, rol })` | usuario creado (el repo hashea la contrasena con bcryptjs) |
| `actualizarUsuario(id, { rol?, activo? })` | usuario actualizado |

### auth

| Funcion | Comportamiento |
|---------|----------------|
| `login(usuario, password)` | token (string) o `null` si no existe, contrasena mal o usuario inactivo |
| `requiereLogin` | middleware: 401 si no hay token valido; si es valido deja `req.usuario = { id, usuario, nombre, apellido, rol }` |
| `requiereRol(...roles)` | devuelve un middleware: 403 si `req.usuario.rol` no esta en `roles` |
