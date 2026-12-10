// Estado de la aplicación (declarado explícitamente, sin globals implícitos)
let usuarioActivo = null; // { id, usuario, nombre, apellido, rol } que devuelve GET /api/auth/yo
let unidadSeleccionada = "";

// =========================================================
// 1. INICIO DE SESIÓN (contra la API: POST /api/auth/login)
// =========================================================
// En el navegador solo se guarda el token de sesión, nunca la contraseña.
const CLAVE_TOKEN = "tokenBomberos";
// Clave de la versión anterior (guardaba el nombre de usuario sin validar): se borra al entrar
const CLAVE_SESION_VIEJA = "sesionBomberos";

// Llama a la API con el token guardado (si hay) y devuelve { ok, status, cuerpo }
async function pedirApi(ruta, opciones = {}) {
    const token = localStorage.getItem(CLAVE_TOKEN);
    const headers = {};
    if (opciones.body) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;

    const respuesta = await fetch(ruta, { ...opciones, headers });
    const cuerpo = await respuesta.json().catch(() => null);
    return { ok: respuesta.ok, status: respuesta.status, cuerpo };
}

async function iniciarSesion(evento) {
    evento.preventDefault(); // el form no tiene que recargar la pagina
    const usuario = document.getElementById('usuario-login').value.trim();
    const campoPassword = document.getElementById('password-login');
    if (!usuario || !campoPassword.value) {
        return alert("Ingresá usuario y contraseña.");
    }

    const boton = evento.target.querySelector('button[type="submit"]');
    if (boton) boton.disabled = true;
    try {
        const { ok, status, cuerpo } = await pedirApi('/api/auth/login', {
            method: 'POST',
            body: JSON.stringify({ usuario, password: campoPassword.value })
        });
        if (!ok) {
            campoPassword.value = '';
            return alert(status === 401 ? "Usuario o contraseña incorrectos." : (cuerpo?.message || "No se pudo iniciar sesión."));
        }
        localStorage.setItem(CLAVE_TOKEN, cuerpo.token);
        await cargarUsuario();
    } catch {
        alert("No se pudo conectar con el servidor.");
    } finally {
        if (boton) boton.disabled = false;
    }
}

// Pide a la API los datos del usuario del token. Si el token no sirve (vencido,
// usuario dado de baja) se borra y queda la pantalla de login.
async function cargarUsuario() {
    const { ok, cuerpo } = await pedirApi('/api/auth/yo');
    if (!ok) {
        localStorage.removeItem(CLAVE_TOKEN);
        return false;
    }
    usuarioActivo = cuerpo;
    ingresarAlSistema();
    return true;
}

function ingresarAlSistema() {
    document.getElementById('loginScreen').style.display = 'none';
    document.getElementById('homeScreen').style.display = 'block';

    const display = document.getElementById('user-display-name');
    if (display) {
        // textContent en vez de innerHTML: nombre y apellido los carga un admin
        const span = document.createElement('span');
        span.textContent = nombreParaMostrar(usuarioActivo);
        display.replaceChildren(span);
    }

    generarGrillaUnidades();
    generarGrillaMateriales();
}

function cerrarSesion() {
    localStorage.removeItem(CLAVE_TOKEN);
    location.reload();
}

window.addEventListener('load', function() {
    localStorage.removeItem(CLAVE_SESION_VIEJA);
    if (localStorage.getItem(CLAVE_TOKEN)) {
        cargarUsuario().catch(() => alert("No se pudo conectar con el servidor."));
    }
});

// =========================================================
// 2. NAVEGACIÓN DE SECTORES
// =========================================================
function mostrarBotonesUnidades() {
    document.getElementById('homeScreen').style.display = 'none';
    document.getElementById('sistema-gestion').style.display = 'block';
    
    document.getElementById('grilla-unidades').style.display = 'grid';
    document.getElementById('grilla-materiales').style.display = 'none';
    document.getElementById('titulo-control').innerText = "AUTOMOTORES";
}

function mostrarBotonesMateriales() {
    document.getElementById('homeScreen').style.display = 'none';
    document.getElementById('sistema-gestion').style.display = 'block';

    document.getElementById('grilla-materiales').style.display = 'grid';
    document.getElementById('grilla-unidades').style.display = 'none';
    document.getElementById('titulo-control').innerText = "MATERIALES";
}

function entrarElectricidad() {
    alert("Sector Electricidad en construcción para la demo");
}

function volverAlMenu() {
    document.getElementById('sistema-gestion').style.display = 'none';
    document.getElementById('homeScreen').style.display = 'block';
    document.getElementById('grilla-materiales').style.display = 'none';
    document.getElementById('grilla-unidades').style.display = 'none';
    document.getElementById('campos-control').innerHTML = '';
    document.getElementById('btn-nube').style.display = 'none';
}

// Las grillas se generan desde CONTROLES: agregar una unidad en data.js alcanza para que aparezca su botón.
function generarGrilla(idContenedor, sector, prefijo) {
    const contenedor = document.getElementById(idContenedor);
    contenedor.innerHTML = "";
    Object.keys(CONTROLES[sector]).forEach(id => {
        const btn = document.createElement('div');
        btn.className = 'btn-unidad';
        btn.innerText = etiquetaBoton(id, prefijo);
        btn.onclick = (e) => { e.stopPropagation(); seleccionarUnidad(id, sector, btn); };
        contenedor.appendChild(btn);
    });
}

function generarGrillaUnidades() { generarGrilla('grilla-unidades', 'AUTO', 'U-'); }
function generarGrillaMateriales() { generarGrilla('grilla-materiales', 'MAT', 'MAT U-'); }

// =========================================================
// 3. FUNCIÓN REFACTORIZADA (TALLER II)
// =========================================================

// obtenerControles, nombreUnidad y etiquetaBoton estan en controles.js
// (sin DOM) para poder probarlas con tests automaticos.

function seleccionarUnidad(num, tipo, btn) {
    unidadSeleccionada = nombreUnidad(tipo, num);

    document.querySelectorAll('.btn-unidad').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    const cont = document.getElementById('campos-control');
    cont.innerHTML = "";
    document.getElementById('btn-nube').style.display = 'block';
    document.getElementById('titulo-control').innerText = unidadSeleccionada;
    document.getElementById('contenedor-km').style.display = tipo === 'AUTO' ? 'block' : 'none';

    // --- REFACTORING CLEAN CODE: ELIMINACIÓN DE CONDICIONALES ---
    const listaItems = obtenerControles(CONTROLES, tipo, num);

    // --- REFACTORING CLEAN CODE: EXTRACT METHOD ---
    renderizarChecklist(listaItems, cont, tipo);
}

// Crea un elemento con clase y texto opcionales. El texto se asigna con textContent:
// si un control contiene HTML se muestra como texto y nunca se interpreta.
function crearElemento(etiqueta, clase, texto) {
    const elemento = document.createElement(etiqueta);
    if (clase) elemento.className = clase;
    if (texto !== undefined) elemento.textContent = texto;
    return elemento;
}

const OPCIONES_COMBUSTIBLE = ['VACIO', '1/4', '1/2', '3/4', 'LLENO'];

function crearItemCombustible(control) {
    const opciones = crearElemento('div', 'fuel-options');
    OPCIONES_COMBUSTIBLE.forEach(valor => {
        const boton = crearElemento('div', 'fuel-btn', valor);
        boton.addEventListener('click', () => setFuel(valor, boton));
        opciones.appendChild(boton);
    });

    const fila = crearElemento('div', 'check-item-row');
    fila.style.display = 'block';
    fila.append(crearElemento('span', 'item-combustible-titulo', control.item), opciones);

    const contenedor = crearElemento('div', 'check-item-container');
    contenedor.appendChild(fila);
    return contenedor;
}

function crearItemEscritura(control, idx) {
    const titulo = crearElemento('div', '', control.item);
    titulo.style.marginBottom = '5px';
    titulo.style.fontWeight = 'bold';

    const entrada = crearElemento('input', 'form-input');
    entrada.type = 'text';
    entrada.id = `input-escritura-${idx}`;
    entrada.placeholder = 'Escriba aquí...';
    entrada.style.width = '100%';

    const fila = crearElemento('div', 'check-item-row');
    fila.style.display = 'block';
    fila.append(titulo, entrada);

    const contenedor = crearElemento('div', 'check-item-container item-escritura');
    contenedor.appendChild(fila);
    return contenedor;
}

function crearOpcionBienMal(idx, valor, texto, mostrarObservacion) {
    const radio = crearElemento('input');
    radio.type = 'radio';
    radio.name = `ctrl-${idx}`;
    radio.value = valor;
    radio.addEventListener('click', () => toggleObs(idx, mostrarObservacion));

    const etiqueta = crearElemento('label');
    etiqueta.append(radio, ` ${texto}`);
    return etiqueta;
}

function crearItemControl(control, idx, tipo) {
    const descripcion = crearElemento('span', '', control.item);
    if (tipo === 'MAT' && control.cant) {
        descripcion.append(' ', crearElemento('span', 'cantidad-material', `(Cant: ${control.cant})`));
    }

    const acciones = crearElemento('div', 'item-actions');
    acciones.append(
        crearOpcionBienMal(idx, 'bien', 'Bien', false),
        crearOpcionBienMal(idx, 'mal', 'Mal', true)
    );

    const fila = crearElemento('div', 'check-item-row');
    fila.append(descripcion, acciones);

    const observacion = crearElemento('textarea', 'form-input obs-textarea');
    observacion.id = `obs-${idx}`;
    observacion.placeholder = 'Detalle el problema...';

    const contenedorObs = crearElemento('div');
    contenedorObs.id = `obs-container-${idx}`;
    contenedorObs.style.display = 'none';
    contenedorObs.appendChild(observacion);

    const contenedor = crearElemento('div', 'check-item-container');
    contenedor.append(fila, contenedorObs);
    return contenedor;
}

// Función extraída para cumplir SRP y limpiar HTML de JS principal.
// Arma todo en un fragmento y lo inserta una sola vez (antes se hacía innerHTML += por cada ítem).
function renderizarChecklist(listaItems, cont, tipo) {
    const fragmento = document.createDocumentFragment();
    let currentCat = "";
    listaItems.forEach((c, idx) => {
        if (c.cat && c.cat !== currentCat) {
            currentCat = c.cat;
            fragmento.appendChild(crearElemento('h3', 'categoria-titulo', currentCat));
        }
        if (c.tipo === "combustible") {
            fragmento.appendChild(crearItemCombustible(c));
        } else if (c.tipo === "escritura") {
            fragmento.appendChild(crearItemEscritura(c, idx));
        } else {
            fragmento.appendChild(crearItemControl(c, idx, tipo));
        }
    });
    cont.appendChild(fragmento);
}

function setFuel(val, btn) {
    const parent = btn.parentElement;
    parent.querySelectorAll('.fuel-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
}

function toggleObs(idx, mostrar) {
    const el = document.getElementById(`obs-container-${idx}`);
    if(el) el.style.display = mostrar ? 'block' : 'none';
}

function finalizarYEnviar(){
    alert("Simulación: Control guardado con éxito.");
    volverAlMenu();
}
