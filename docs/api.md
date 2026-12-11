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
    { "item_id": 11, "estado": "mal", "observacion": "Freno de mano flojo" },
    { "item_id": 12, "valor": "3/4" }
  ]
}
```

Reglas:
- `km` obligatorio en unidades `AUTO`: entero >= 0 y no menor que el del ultimo control de esa unidad (igual se acepta). Las unidades `MAT` no llevan km.
- `combustible` (opcional, solo `AUTO`): `VACIO`, `1/4`, `1/2`, `3/4`, `LLENO`. Es el nivel del control en general; el de cada item de combustible va en su `valor`.
- Items comunes (`tipo` vacio): `estado` `bien` o `mal`. Si es `mal`, la `observacion` es obligatoria. No llevan `valor`.
- Items con `tipo: "combustible"`: no llevan `estado`, llevan `valor` con el nivel (`VACIO`, `1/4`, `1/2`, `3/4`, `LLENO`), obligatorio.
- Items con `tipo: "escritura"`: no llevan `estado`, llevan `valor` con el dato escrito (opcional, hasta 200 caracteres; vacio se guarda como `null`).
- Los items con `valor` se guardan con `estado: null` y nunca generan pendientes. La `observacion` es opcional en ellos.
- Tienen que venir **todos** los items de la unidad, sin repetir y sin items de otra unidad.
- El usuario sale del token y la fecha la pone el servidor: si la pantalla los manda, se ignoran.

Respuesta `201`: el control guardado (mismo formato que `GET /api/controles/:id`).

| Metodo | Ruta | Respuesta |
|--------|------|-----------|
| GET | `/api/controles?unidad=1&desde=2026-12-01&hasta=2026-12-08` | `[{ id, unidad_id, usuario_id, fecha, km, combustible }]` |
| GET | `/api/controles/:id` | `{ id, unidad_id, usuario_id, fecha, km, combustible, resultados: [{ id, control_id, item_id, estado, valor, observacion, resuelto, resuelto_por }] }` |

Filtros opcionales. Fechas en formato `AAAA-MM-DD`, los dias limite se incluyen. `desde` posterior a `hasta` -> 400.

## Pendientes

| Metodo | Ruta | Quien | Respuesta |
|--------|------|-------|-----------|
| GET | `/api/pendientes?unidad=1` | logueado | resultados con `estado: "mal"` y `resuelto: false`, con `unidad_id`, `racha` y `prioritario` |
| GET | `/api/pendientes/:id` | logueado | trazabilidad del pendiente (abierto o resuelto), ver abajo |
| PATCH | `/api/pendientes/:id` | encargado, admin | el resultado con `resuelto: true` y `resuelto_por` |

### Items reincidentes

Cada pendiente trae:
- `racha`: en cuantos de los ultimos controles **seguidos** de su unidad ese item dio `mal` (contando desde el mas nuevo; un `bien` corta la racha).
- `prioritario`: `true` si la racha es de 3 o mas. Es un problema que se viene arrastrando.

Los prioritarios vienen primero (los de racha mas larga arriba); el resto mantiene el orden del repo.

### Trazabilidad: `GET /api/pendientes/:id`

```json
{
  "id": 11, "estado": "mal", "observacion": "Freno de mano flojo", "resuelto": true,
  "unidad": { "id": 1, "nombre": "U-1", "sector": "AUTO" },
  "item": { "id": 11, "categoria": "DIARIO", "descripcion": "Frenos" },
  "reportado": { "control_id": 4, "fecha": "2026-12-08T13:20:00.000Z", "km": 15230,
                 "por": { "id": 2, "nombre": "Ana", "apellido": "Paz" } },
  "resuelto_por": { "id": 3, "nombre": "Luis", "apellido": "Sosa" }
}
```

`resuelto_por` es `null` si sigue abierto. Si el id es de un resultado `bien` o no existe -> 404.

## Mantenimiento

`GET /api/mantenimiento?estado=proximo` (logueado). Solo unidades `AUTO`, la mas urgente primero:

```json
[{ "unidad_id": 1, "nombre": "U-1", "km": 9500, "proximo_service": 10000, "faltan_km": 500, "estado": "proximo" }]
```

- El service es cada `SERVICE_CADA_KM` km (por defecto 10000): el proximo es el siguiente multiplo despues del km del ultimo control.
- `estado`: `proximo` si faltan `SERVICE_AVISO_KM` km o menos (por defecto 1000), `ok` si falta mas, `sin_datos` si la unidad nunca se controlo (esas van al final).
- Filtro `estado` opcional; otro valor -> 400.
- No se registran los services hechos: es un aviso por km, no un historial de taller.

## Resumen del dia

`GET /api/resumen?fecha=2026-12-08` (logueado). Sin `fecha` usa el dia de hoy. Pensado para la pantalla de inicio.

```json
{
  "fecha": "2026-12-08",
  "unidades": 27,
  "sin_controlar": [{ "id": 2, "nombre": "CENTRAL", "sector": "MAT", "ultimo_control": "2026-12-07T12:00:00.000Z" }],
  "pendientes": 4,
  "pendientes_prioritarios": 3,
  "service_proximo": 1
}
```

- `sin_controlar`: unidades sin ningun control ese dia, con la fecha de su ultimo control hasta ese dia (`null` si nunca).
- El dia se cuenta en **hora argentina**: un control a las 23:30 es de ese dia aunque en UTC ya sea el siguiente.
- Fecha invalida -> 400.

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

`crearApp({ repo, auth })` en `src/app.js` recibe estos dos objetos. Las implementaciones reales son `crearRepo(ruta)` en `src/db` (SQLite con better-sqlite3) y `crearAuth(repo, { secreto })` en `src/auth` (bcryptjs + JWT); `src/server.js` las arma y se las pasa. Las funciones pueden ser sincronicas (better-sqlite3) o devolver promesas: las rutas usan `await` en todas.
En los tests de rutas se usan dobles con esta misma forma: `test/dobles/repoEnMemoria.js` y `test/dobles/authFalso.js`.

Los endpoints de reincidentes, mantenimiento, trazabilidad y resumen **no agregan funciones**: usan solo las de abajo.

**Tests de contrato:** `test/contrato/repo.js` y `test/contrato/auth.js` prueban esta interfaz sin importar la implementacion. Corren contra los dobles y contra el repo y el auth reales (`test/contrato.test.js`). Para probar otra implementacion alcanza con agregar una linea en ese archivo:

```js
probarContratoRepo("SQLite en memoria", () => crearRepo(":memory:"));
```

El repo de prueba tiene que tener al menos una unidad `AUTO` y una `MAT` con items. `resuelto` tiene que salir como `true`/`false` (no `1`/`0`).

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
