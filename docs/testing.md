# Tests automatizados - Taller III

Grupo 17 · Sistema de control operativo para cuartel de bomberos

## Herramientas

- `node:test`: el runner de tests que viene con Node. No agrega dependencias y alcanza para lo que necesitamos.
- `node:assert/strict`: para las comprobaciones.
- `supertest`: para hacer requests a la app de Express sin levantar el servidor en un puerto.

Para poder testear el servidor separamos `src/app.js` (crea y exporta la app) de `src/server.js` (solo hace `listen`).
Para poder testear la logica del frontend la movimos a `public/js/controles.js`, que no usa el DOM y recibe los datos por parametro.

## Como se ejecutan

```bash
npm install
npm test
```

Con cobertura:

```bash
npm run test:coverage
```

Lint y tests juntos (lo mismo que corre el workflow de GitHub Actions):

```bash
npm run check
```

## Como leer el resultado

Salida actual de `npm test` (resumen):

```text
ℹ tests 33
ℹ suites 7
ℹ pass 31
ℹ fail 0
ℹ todo 2
```

- `pass`: tests que pasaron.
- `fail`: tests que fallaron. Si hay alguno, `npm test` termina con codigo de error y abajo muestra el test, el archivo y la linea, junto con el valor esperado y el obtenido.
- `todo`: tests que marcamos como pendientes. Se ejecutan y muestran el resultado, pero no hacen fallar la corrida. Los usamos para dos problemas que encontramos en los datos y que todavia no corregimos (ver abajo).

## Casos elegidos

### API (`test/api.test.js`)

| Caso | Tipo | Por que |
|------|------|---------|
| `GET /api/health` devuelve 200 y el JSON esperado | Normal | Es el endpoint que usamos para saber si el backend esta funcionando. |
| Ruta `/api` inexistente devuelve 404 en JSON | Error | Antes respondia con el HTML por defecto de Express. Un cliente que espera JSON no podria leer el error. |
| `POST /api/health` devuelve 404 | Error | El endpoint solo acepta GET. |
| `GET /` sirve `index.html` | Normal | Comprueba que la carpeta `public` se sirve bien. Antes se usaba una ruta relativa que fallaba si el servidor se iniciaba desde otra carpeta. |
| Orden de los scripts en `index.html` | Limite | `app.js` usa `CONTROLES`, que se define en `data.js`. Si el orden cambia, la app tira `ReferenceError` (nos paso en el Taller II). |
| Archivo estatico inexistente devuelve 404 | Error | Para no devolver otra cosa en lugar del archivo pedido. |

### Logica del checklist (`test/controles.test.js`)

| Caso | Tipo | Por que |
|------|------|---------|
| Unidad de AUTO y de MAT devuelven su lista | Normal | Es el comportamiento principal de `obtenerControles`. |
| `CENTRAL` y `DESTACAMENTO` | Limite | Son las unicas unidades con clave de texto y no numero. |
| Id `2` y id `"2"` devuelven la misma lista | Limite | Los botones mandan el id como string porque sale de `Object.keys`. |
| `U-1` no devuelve la lista de `U-10` | Limite | Es el falso positivo que podia dar el `includes('U-1')` del codigo original. |
| Unidad inexistente devuelve `[]` y avisa por consola | Error | Si falta una unidad la pantalla queda vacia pero no se rompe, y queda el aviso. |
| Sector inexistente y unidad que no existe en ese sector | Error | Por ejemplo la U-1 tiene controles de AUTO pero no de MAT. |
| Catalogo `undefined` o dato que no es lista | Error | La funcion no tiene que tirar excepcion. |
| `nombreParaMostrar` con nombre y apellido | Normal | Es lo que se ve en el header al entrar. |
| `nombreParaMostrar` sin nombre ni apellido, o con espacios | Limite | Si faltan datos se muestra el nombre de usuario en vez de un header vacio. |
| `nombreParaMostrar` con `null` o `undefined` | Error | No tiene que romper la pantalla. |
| `nombreUnidad` y `etiquetaBoton` | Normal y limite | El titulo cambia segun el sector y las unidades especiales no llevan prefijo. |
| `buscarUnidadEnApi` encuentra la unidad por sector y clave | Normal | Los ids de la base no son las claves de `data.js`: la pantalla busca la unidad por el nombre del boton. |
| `U-1` no confunde con `U-10`, ni AUTO 2 con MAT U-2 | Limite | Mismo falso positivo que el `includes` original, ahora contra la lista de la API. |
| Unidad inexistente o lista vacia devuelve `null` | Error | La pantalla muestra un aviso en lugar de romperse. |
| `nombreEnBase` es el texto del boton | Normal | La semilla y la pantalla usan la misma funcion, asi no se desincronizan. |
| `armarControl` con AUTO y MAT completos | Normal | Arma el cuerpo de `POST /api/controles`; MAT no lleva km aunque el campo tenga algo. |
| Escritura vacia sin `valor`; km `0` valido; observacion recortada | Limite | Casos borde de lo que se escribe en el formulario. |
| Item sin marcar, `Mal` sin detalle, combustible sin nivel, km vacio o no entero, sin respuestas | Error | Se avisa antes de mandar con el primer problema; igual la que decide es la API. |

### Datos (`test/datos.test.js`)

Revisan los checklists de `public/js/data.js`. Como para agregar una unidad alcanza con cargar su lista ahí, un error de tipeo en una propiedad pasaba desapercibido: la app no se rompe, simplemente muestra mal el ítem o no lo muestra.

| Caso | Tipo | Por qué |
|------|------|---------|
| Existen los sectores `AUTO` y `MAT` | Normal | Las grillas de Automotores y Materiales se generan a partir de esas dos claves. Si una se renombra, el sector queda vacío. |
| Cada sector tiene al menos una unidad | Límite | Con un sector sin unidades, la grilla se muestra vacía y no hay nada para controlar. |
| `MAT` incluye `CENTRAL` y `DESTACAMENTO` | Límite | Son las únicas unidades con clave de texto en lugar de número y llevan un nombre especial en pantalla. |
| Ninguna lista está vacía | Límite | Una unidad con lista vacía muestra su botón, pero al elegirla no aparece ningún control. |
| Todos los ítems tienen `cat` e `item` con texto | Error | Sin `item` la fila queda sin descripción; sin `cat` el ítem no muestra su título y queda mezclado con la categoría anterior. |
| Todos los ítems tienen `cant` con texto | Error | En materiales, si falta, `renderizarChecklist` no muestra la cantidad esperada y no hay ningún aviso. En automotores vale `"-"` porque no aplica. |
| El `tipo` de cada ítem es válido (`combustible`, `escritura` o ninguno) | Error | Un tipo mal escrito (por ejemplo `"combustibel"`) no da error: el ítem se dibuja como un control común de Bien/Mal y se pierde el selector de combustible. |
| Cada unidad de automotores tiene el control de combustible | Normal | Todo control de un vehículo incluye el nivel de combustible. |
| No hay ítems repetidos dentro de una misma categoría (`todo`) | Error | Detectó repeticiones reales, como "Escalera" dos veces en `TECHO` de MAT U-2. Puede ser un error de carga o dos elementos iguales; queda pendiente de confirmar con el cuartel. |
| Las categorías no tienen espacios de más (`todo`) | Error | Detectó categorías como `"TECHO "`. En pantalla no se nota, pero al agrupar por categoría quedarían dos grupos distintos. |

### Contrato del repo y del auth (`test/contrato/`, `test/contrato.test.js`)

Los tests de rutas usan dobles en memoria. Si el doble se comporta distinto que la base real, los tests pasan igual y no prueban nada. Por eso la interfaz de `docs/api.md` tiene su propia bateria de tests que corre contra **cualquier** implementacion: los dobles y tambien el repo SQLite (`src/db`) y el auth real (`src/auth`).

| Caso | Tipo | Por que |
|------|------|---------|
| Guardar un control y encontrarlo por unidad (y no en otra) | Normal | Es lo minimo para que el historial funcione. |
| Filtro de fechas con los dias limite incluidos | Limite | `hasta=2026-12-08` tiene que traer los controles del 8, no cortar en las 00:00. |
| Item mal aparece en pendientes; resuelto desaparece y guarda quien lo resolvio | Normal | Es el circuito completo de un pendiente. |
| `ultimoKm` es `null` sin controles | Limite | La validacion de km del primer control depende de eso. |
| La contrasena no aparece en ningun campo del usuario | Error | Encontro que el doble devolvia la contrasena dentro del usuario (`_password`). Se corrigio. |
| Login con usuario dado de baja -> `null` | Error | Un bombero dado de baja no tiene que poder entrar. |
| Token inventado o sin `Bearer` -> 401; rol que no alcanza -> 403 | Error | Son las dos barreras de seguridad de todas las rutas. |

### Base de datos y auth real (`test/db.test.js`)

Lo que el contrato no cubre. Usan SQLite en memoria (`crearRepo(":memory:")`), asi que no dejan archivos.

| Caso | Tipo | Por que |
|------|------|---------|
| Se cargan todas las unidades de `data.js` con sus items en el mismo orden | Normal | `data.js` es la unica fuente de los checklists; si se pierde un item, nadie lo controla. |
| Al reabrir la base no se duplican las unidades y lo guardado sigue | Limite | La carga corre cada vez que arranca el servidor. |
| Usuario repetido o control con un item inexistente -> la base lo rechaza y no guarda nada | Error | La base tiene que protegerse sola, aunque falle la validacion de la API. |
| Admin inicial: sin contrasena, con una corta o si ya existe -> no se crea | Error | El admin no se puede pisar ni quedar con una clave debil. |
| Token firmado con otro secreto o vencido -> 401 | Error | Un token fabricado o viejo no puede servir. |
| Usuario dado de baja despues de entrar -> su token deja de servir | Error | La baja tiene que valer en el momento. |
| Recorrido completo de la API con la base real | Normal | Admin crea un bombero, el bombero carga un control, el admin resuelve el pendiente y la trazabilidad dice quien hizo cada cosa. |

### Reglas de negocio (`test/reincidentes.test.js`, `mantenimiento.test.js`, `trazabilidad.test.js`, `resumen.test.js`)

Cada regla es una funcion pura en `src/reglas/` (se testea sola) y ademas se prueba la ruta con supertest.

| Caso | Tipo | Por que |
|------|------|---------|
| Item mal en 3 controles seguidos -> prioritario y primero | Normal | Un problema que se arrastra no puede quedar escondido entre los nuevos. |
| Racha igual al umbral es prioritario, una menos no | Limite | El borde del umbral es donde mas facil se equivoca un `>` por `>=`. |
| Un `bien` en el medio corta la racha | Limite | Si se arreglo y volvio a fallar es una falla nueva, no reincidente. |
| Service: faltan justo 1000 km -> `proximo`; faltan 1001 -> `ok` | Limite | Mismo motivo: el borde del aviso. |
| Km justo en un multiplo de 10.000 -> el proximo es el siguiente | Limite | Si no, una unidad recien salida del service quedaria con "faltan 0". |
| Unidad nunca controlada -> `sin_datos` y al final | Error | No hay km para calcular; no se puede inventar. |
| Valores invalidos en `SERVICE_CADA_KM` -> valor por defecto | Error | Un `.env` mal escrito no puede romper el aviso. |
| Trazabilidad de un pendiente resuelto dice quien lo cerro y nunca muestra `password_hash` | Normal y error | Queda registro de quien firmo que se arreglo, sin exponer datos sensibles. |
| Control a las 23:30 cuenta para ese dia y no para el siguiente | Limite | Las fechas se guardan en UTC (UTC-3 aca): sin pasar a hora argentina, la unidad apareceria "sin controlar" aunque se haya controlado. |
| Consultar un dia pasado ignora los controles posteriores | Limite | El resumen de ayer no puede cambiar por lo que se hizo hoy. |

### Lo que encontraron los tests (pendiente)

- Items repetidos en la misma categoria: por ejemplo "Escalera" dos veces en `TECHO` de MAT U-2 y U-8, y "Apositos" dos veces en `BOLSO DE TRAUMA`. Puede ser un error de carga o que realmente haya dos elementos iguales con distinta cantidad. Lo dejamos como `todo` hasta confirmarlo con el cuartel.
- Categorias con espacios de mas (`"TECHO "`). En pantalla no se nota, pero si se agrupara por categoria quedarian dos grupos distintos.

## Limitaciones

- No hay tests de interfaz: `app.js` usa el DOM (`document`, `localStorage`, `alert`) y no se ejecuta en Node. La navegacion, el login, el dibujo del checklist y la lectura del formulario al guardar los seguimos probando a mano en `localhost:3000`. Lo que se puede probar sin DOM (buscar la unidad y armar el cuerpo del control) esta en `controles.js`.
- La cobertura que muestra `npm run test:coverage` (100%) es solo de los archivos que cargan los tests (`src/app.js`, `controles.js`, `data.js`). `app.js` del frontend no aparece en el reporte.
- El token vencido no esta en el contrato porque depende de como se arme el token; esta en `test/db.test.js`.
- En los tests bcrypt usa un costo bajo (`rondasHash: 4`) para que corran rapido; el servidor usa el costo normal (10).
