# Calidad de codigo - Taller III

Grupo 17 · Sistema de control operativo para cuartel de bomberos

## Herramientas

- **ESLint** (`eslint.config.js`): analisis estatico. Usamos las reglas recomendadas mas `eqeqeq`, `prefer-const`, `no-var` y `curly`.
  Hay dos configuraciones: una para Node (`src/`, `test/`) y otra para el navegador (`public/js/`), porque los globals son distintos.
- **Tests automatizados** con `node:test` y `supertest` (detalle en `docs/testing.md`).
- **GitHub Actions** (`.github/workflows/ci.yml`): en cada push o pull request a `main` o `dev` instala dependencias con `npm ci` y corre lint y tests. No era obligatorio, lo agregamos para que nadie mergee algo que rompe los tests.

```bash
npm run lint    # solo eslint
npm test        # solo tests
npm run check   # las dos cosas
```

## Que encontramos y que cambiamos

### 1. ESLint

Salida del primer analisis: `docs/evidencia/eslint-antes.txt`

| Problema | Archivo | Que hicimos |
|----------|---------|-------------|
| `sectorActivo` se asignaba y nunca se leia | `public/js/app.js` | Se elimino. Era estado que quedo del codigo viejo. |
| `mostrarCantidad` declarada con `let` sin reasignarse | `public/js/app.js` | Paso a `const`. Mas adelante, al reemplazar `innerHTML` por `createElement` (punto 4), esa parte de `renderizarChecklist` se reescribio y la variable dejo de existir: hoy la cantidad se agrega en `crearItemComun` (`public/js/pantallas/control.js`). |

Despues de los cambios `npm run lint` no da errores (`docs/evidencia/eslint-despues.txt`).

En la configuracion tuvimos que declarar como usadas las funciones que se llamaban desde `onclick` en `index.html` (`iniciarSesion`, `volverAlMenu`, etc.), porque ESLint solo mira los `.js` y las marcaba como no usadas. Al separar `app.js` en modulos (punto 7), `index.html` dejo de usar `onclick`: los eventos se conectan desde JavaScript. Como los scripts se cargan con `<script>` y comparten el espacio global, cada archivo declara con `/* global ... */` lo que usa de otros archivos y con `/* exported ... */` lo que define para los demas; asi ESLint no los marca como no definidos o no usados.

### 2. Servidor dificil de testear y ruta relativa

`src/server.js` creaba la app y hacia `listen` en el mismo archivo, entonces no se podia importar en un test sin levantar el servidor.
Lo separamos en `src/app.js` y `src/server.js`.

Ademas `express.static("public")` usaba una ruta relativa a la carpeta desde donde se ejecuta `node`. Si se iniciaba desde otra carpeta el frontend daba 404. Ahora se usa `path.join(__dirname, "..", "public")`.

Tambien agregamos un 404 en JSON para las rutas `/api` que no existen.

### 3. Logica mezclada con el DOM

`obtenerControles` y el armado de nombres estaban dentro de `app.js`, que no se puede ejecutar en Node. Las movimos a `public/js/controles.js`:

- `obtenerControles(catalogo, sector, id)`: ahora recibe el catalogo por parametro en vez de leer la variable global, asi en los tests se le puede pasar cualquier dato.
- `nombreUnidad`, `etiquetaBoton`, `esUnidadEspecial`: antes eran condicionales repetidos dentro de `seleccionarUnidad` y `generarGrilla`.
- `nombreParaMostrar`: el texto del header con el usuario logueado (nombre y apellido, o el nombre de usuario si faltan).

Antes tambien estaba `validarLogin`, que comparaba contra credenciales fijas (`admin` / `admin1234`) escritas en el navegador: cualquiera las veia en el codigo. Se borro cuando se conecto el login real (`POST /api/auth/login`, ver punto 6).

`controles.js` y `data.js` exportan con `module.exports` solo si existe `module` (en Node). En el navegador se cargan como antes con `<script>`.

### 4. innerHTML dentro del bucle (pendiente del Taller II)

En `docs/decisiones-diseno.md` habiamos dejado anotado que `renderizarChecklist` usaba `cont.innerHTML +=` por cada item. Cada `+=` obliga al navegador a volver a parsear todo el contenido del contenedor (MAT U-9 tiene 271 items).
Ahora cada item se arma con `createElement` dentro de un `DocumentFragment` y se inserta una sola vez en el contenedor; los textos se asignan con `textContent`, así que si un control contiene HTML se muestra como texto.

### 5. Nombre de usuario con innerHTML

El nombre que escribe el usuario en el login se mostraba con `innerHTML`. Si alguien escribia HTML (por ejemplo `<b>Perez</b>`) se interpretaba. Ahora se usa `textContent`.

### 6. Login real con base de datos

El login del navegador era provisorio y la sesion era solo el nombre guardado en `localStorage`: cualquiera podia escribir otro nombre ahi y "entrar".

- Las contrasenas se guardan en SQLite como hash de `bcryptjs`, nunca en texto plano.
- Al entrar, la API entrega un token firmado (JWT, 12 h). El navegador guarda solo el token y lo manda en `Authorization: Bearer`. Sin la clave del servidor (`JWT_SECRETO`) no se puede fabricar uno.
- En cada pedido el servidor vuelve a leer el usuario de la base: si un admin lo da de baja o le cambia el rol, vale en el momento, sin esperar a que el token se venza.
- El repo y el auth reales pasan los mismos tests de contrato que los dobles (`test/contrato.test.js`).

### 7. app.js separado en modulos

`public/js/app.js` habia crecido a 383 lineas con todas las pantallas juntas (login, menu, grilla, checklist y guardado) y estado global compartido. Lo separamos por responsabilidad (SRP):

- `public/js/pantallas/`: `login.js`, `menu.js`, `control.js` y `usuarios.js`. Cada pantalla deja visible un solo objeto (`pantallaControl`, etc.) y lo demas queda privado adentro.
- `public/js/app.js`: solo arranca y conecta las pantallas. Cada una recibe por parametro lo que necesita (la API, que hacer al volver) en vez de leer variables globales.
- `public/js/dom.js`: ayudas para dibujar (`crearElemento` con `textContent`, avisos).
- La logica sin DOM sigue aparte y con tests: `controles.js` (ahora tambien el progreso del checklist), `roles.js` y `api.js`.

Ademas, los `alert` se reemplazaron por avisos en pantalla que no traban la pagina, y el checklist usa un solo listener para todos los items (delegacion de eventos) en vez de uno por item.

### 8. Token de sesion guardado con dos nombres

El login guardaba el token en `localStorage` como `tokenBomberos` y la pantalla de historial lo buscaba como `token`: con la API real, el historial no encontraba la sesion y mandaba de vuelta al login. Ahora el token se guarda y se lee solo desde `public/js/api.js` (`leerToken`, `guardarToken`, `borrarToken`) y lo usan todas las pantallas. Hay un test que falla si otro archivo de `public/js` vuelve a usar `localStorage` (`test/sesion.test.js`).

### 9. Estilos que se pisaban

El logo de la barra superior (un emoji) se veia muy chico. La regla `.marca span`, pensada para el subtitulo, tambien alcanzaba al logo porque es un `<span>` dentro de `.marca`, y por ser mas especifica le pisaba el tamaño. Se cambio el selector a `.marca-texto span`, que solo alcanza al texto.

## Verificacion

- `npm run check`: lint sin errores y 340 tests pasando (2 `todo`).
- Probado a mano en `localhost:3000`, en celular y en PC: login, grilla de materiales (13 botones), checklist de MAT U-2 (118 items), unidad 3 de automotores con sus dos controles de combustible, barra de progreso y `Ver que falta`, guardado de un control con un item en `Mal`, `Control operativo` con cada rol, alta, cambio de rol y baja de usuarios, y que el nombre con HTML se muestra como texto.

## Pendientes

- Corregir los datos repetidos y las categorias con espacios que encontraron los tests (ver `docs/testing.md`).
- `CONTROLES` sigue siendo global en el navegador y depende del orden de los `<script>`. Hay un test que controla ese orden.
- No hay tests de interfaz.
