// Pantallas de inicio, historial (con detalle) y pendientes.
// Toda la logica sin DOM esta en filtros.js (con tests); aca solo se dibuja.
// Navegacion por hash: #inicio, #historial, #pendientes, #control/12

/* global CONTROLES, crearClienteApi, crearApiFalsa, rangoRapido, validarRango, formatearFecha, puedeResolver,
   agruparPendientes, haceCuanto, textoRacha, nombrePersona, unirConItems, agruparPorCategoria,
   leerToken, borrarToken */

const parametros = new URLSearchParams(location.search);

// Etapa 1: datos de mentira. Con historial.html?api=real usa el backend de verdad.
// El token lo guarda el login de index.html con api.js: se lee con leerToken()
// para usar la misma clave que el resto del sistema.
const USAR_API_REAL = parametros.get("api") === "real";

const api = USAR_API_REAL
    ? crearClienteApi({
        obtenerToken: () => leerToken(),
        alNoAutorizado: () => {
            borrarToken();
            location.href = "index.html";
        }
    })
    : crearApiFalsa({ catalogo: CONTROLES, rol: parametros.get("rol") || "bombero", demoraMs: 250 });

const estado = {
    usuario: null,
    unidades: [],
    itemsPorUnidad: new Map(),
    rangoActivo: "7dias"
};

const $ = (id) => document.getElementById(id);

// Crea un elemento. Los textos van siempre como texto (nunca innerHTML),
// asi una observacion escrita por un usuario no puede meter HTML en la pagina.
function el(etiqueta, props = {}, ...hijos) {
    const nodo = document.createElement(etiqueta);
    for (const [clave, valor] of Object.entries(props)) {
        if (valor === undefined || valor === null || valor === false) continue;
        if (clave === "class") nodo.className = valor;
        else if (clave.startsWith("on")) nodo.addEventListener(clave.slice(2), valor);
        else nodo.setAttribute(clave, valor === true ? "" : valor);
    }
    for (const hijo of hijos.flat()) {
        if (hijo !== null && hijo !== undefined && hijo !== false) nodo.append(hijo);
    }
    return nodo;
}

function mensaje(clase, texto) {
    return el("p", { class: clase }, texto);
}

function mostrarError(id, error) {
    const caja = $(id);
    caja.textContent = error ? error.message || String(error) : "";
    caja.hidden = !error;
}

function nombreDeUnidad(id) {
    const unidad = estado.unidades.find(u => u.id === id);
    return unidad ? unidad.nombre : `Unidad ${id}`;
}

async function itemsDe(unidadId) {
    if (!estado.itemsPorUnidad.has(unidadId)) {
        estado.itemsPorUnidad.set(unidadId, await api.listarItems(unidadId));
    }
    return estado.itemsPorUnidad.get(unidadId);
}

// <select> de unidades agrupadas por sector
function llenarSelectUnidades(select) {
    const sectores = [["AUTO", "Automotores"], ["MAT", "Materiales"]];
    for (const [sector, titulo] of sectores) {
        const grupo = el("optgroup", { label: titulo });
        for (const u of estado.unidades.filter(x => x.sector === sector)) {
            grupo.append(el("option", { value: u.id }, u.nombre));
        }
        select.append(grupo);
    }
}

async function actualizarContadorPendientes() {
    const contador = $("contador-pendientes");
    try {
        const pendientes = await api.listarPendientes();
        contador.textContent = pendientes.length;
        contador.hidden = pendientes.length === 0;
    } catch {
        contador.hidden = true;
    }
}

// ===================== INICIO =====================

async function mostrarInicio() {
    const contenedor = $("inicio-contenido");
    contenedor.replaceChildren(mensaje("cargando", "Cargando resumen..."));

    try {
        // GET /api/resumen: el servidor cuenta el dia en hora argentina
        const resumen = await api.resumen();
        const sinControl = resumen.sin_controlar;
        const controladasHoy = resumen.unidades - sinControl.length;

        contenedor.replaceChildren(
            el("article", { class: `tarjeta ancha ${sinControl.length ? "alerta" : "ok"}` },
                el("h2", {}, "Sin controlar hoy"),
                el("p", { class: "numero" }, String(sinControl.length), " ", el("small", {}, `de ${resumen.unidades} unidades`)),
                sinControl.length
                    ? el("div", { class: "chips" }, sinControl.map(u => el("span", { class: "chip" },
                        u.nombre, " ", el("small", {}, `· ${haceCuanto(u.ultimo_control)}`))))
                    : el("p", {}, "Todas las unidades tienen su control de hoy.")
            ),
            el("article", { class: `tarjeta ${resumen.pendientes ? "alerta" : "ok"}` },
                el("h2", {}, "Pendientes"),
                el("p", { class: "numero" }, String(resumen.pendientes)),
                resumen.pendientes_prioritarios
                    ? el("p", { class: "dato-extra" }, `${resumen.pendientes_prioritarios} prioritarios (se repiten)`)
                    : null,
                el("a", { class: "accion", href: "#pendientes" }, "Ver pendientes ›")
            ),
            el("article", { class: "tarjeta" },
                el("h2", {}, "Controladas hoy"),
                el("p", { class: "numero" }, String(controladasHoy)),
                el("a", { class: "accion", href: "#historial", onclick: () => aplicarRango("hoy") }, "Ver en historial ›")
            ),
            el("article", { class: `tarjeta ${resumen.service_proximo ? "alerta" : "ok"}` },
                el("h2", {}, "Service próximo"),
                el("p", { class: "numero" }, String(resumen.service_proximo)),
                el("p", { class: "dato-extra" }, "unidades a menos de 1.000 km del service")
            )
        );
    } catch (error) {
        contenedor.replaceChildren(mensaje("mensaje-error", `No se pudo cargar el resumen: ${error.message}`));
    }
}

// ===================== HISTORIAL =====================

function aplicarRango(opcion) {
    const rango = rangoRapido(opcion);
    if (!rango) return;
    estado.rangoActivo = opcion;
    $("filtro-desde").value = rango.desde;
    $("filtro-hasta").value = rango.hasta;
    marcarRangoActivo();
}

function marcarRangoActivo() {
    for (const boton of document.querySelectorAll("[data-rango]")) {
        boton.classList.toggle("activo", boton.dataset.rango === estado.rangoActivo);
    }
}

function leerFiltros() {
    return {
        unidad: $("filtro-unidad").value,
        desde: $("filtro-desde").value,
        hasta: $("filtro-hasta").value
    };
}

async function buscarHistorial() {
    const filtros = leerFiltros();
    const lista = $("historial-lista");
    const resumen = $("historial-resumen");

    const error = validarRango(filtros);
    mostrarError("error-filtros", error);
    if (error) return;

    resumen.textContent = "";
    lista.replaceChildren(mensaje("cargando", "Buscando..."));
    try {
        const controles = await api.buscarControles(filtros);
        // Los mas nuevos primero
        controles.sort((a, b) => b.fecha.localeCompare(a.fecha));

        resumen.textContent = controles.length === 1 ? "1 control" : `${controles.length} controles`;
        if (controles.length === 0) {
            lista.replaceChildren(mensaje("vacio", "No hay controles con esos filtros."));
            return;
        }
        lista.replaceChildren(...controles.map(c => el("li", {},
            el("a", { class: "fila-control", href: `#control/${c.id}` },
                el("div", {},
                    el("strong", {}, nombreDeUnidad(c.unidad_id)),
                    el("span", {}, formatearFecha(c.fecha) + (c.km !== null ? ` · ${c.km.toLocaleString("es-AR")} km` : ""))
                ),
                el("span", { class: "flecha", "aria-hidden": "true" }, "›")
            )
        )));
    } catch (err) {
        lista.replaceChildren();
        mostrarError("error-filtros", err);
    }
}

// ===================== DETALLE DE UN CONTROL =====================

async function mostrarControl(id) {
    const contenedor = $("control-contenido");
    contenedor.replaceChildren(mensaje("cargando", "Cargando control..."));
    try {
        const control = await api.buscarControl(id);
        const items = await itemsDe(control.unidad_id);
        const filas = unirConItems(control.resultados, items);
        const cantidadMal = filas.filter(f => f.estado === "mal").length;

        const datos = [
            ["Fecha", formatearFecha(control.fecha)],
            ["Hecho por", `Usuario #${control.usuario_id}`]
        ];
        if (control.km !== null) datos.push(["Kilometraje", `${control.km.toLocaleString("es-AR")} km`]);
        if (control.combustible) datos.push(["Combustible", control.combustible]);

        contenedor.replaceChildren(
            el("div", { class: "cabecera-control" },
                el("h2", {}, nombreDeUnidad(control.unidad_id)),
                el("dl", { class: "datos-control" }, datos.map(([titulo, valor]) =>
                    el("div", {}, el("dt", {}, titulo), el("dd", {}, valor))
                )),
                el("div", { class: "conteo" },
                    el("span", { class: "etiqueta bien" }, `${filas.length - cantidadMal} bien`),
                    cantidadMal ? el("span", { class: "etiqueta mal" }, `${cantidadMal} mal`) : null
                )
            ),
            ...agruparPorCategoria(filas).map(grupo => el("section", { class: "categoria" },
                el("h3", {}, grupo.categoria),
                grupo.filas.map(fila => el("div", { class: `item-resultado ${fila.estado}` },
                    el("div", {},
                        fila.descripcion,
                        fila.observacion ? el("span", { class: "observacion" }, fila.observacion) : null
                    ),
                    el("span", { class: `etiqueta ${fila.estado === "mal" && fila.resuelto ? "resuelto" : fila.estado}` },
                        fila.estado === "mal" && fila.resuelto ? "resuelto" : fila.estado)
                ))
            ))
        );
    } catch (error) {
        contenedor.replaceChildren(mensaje("mensaje-error", error.status === 404 ? "Ese control no existe." : error.message));
    }
}

// ===================== PENDIENTES =====================

async function mostrarPendientes() {
    const contenedor = $("pendientes-contenido");
    mostrarError("error-pendientes", null);
    contenedor.replaceChildren(mensaje("cargando", "Cargando pendientes..."));
    try {
        const unidad = $("pendientes-unidad").value;
        const pendientes = await api.listarPendientes({ unidad });
        if (pendientes.length === 0) {
            contenedor.replaceChildren(mensaje("vacio", "No hay pendientes. Todo en orden."));
            return;
        }
        // Las descripciones salen de los items de cada unidad
        const grupos = agruparPendientes(pendientes, estado.unidades);
        await Promise.all(grupos.map(g => itemsDe(g.unidad.id).catch(() => [])));

        contenedor.replaceChildren(...grupos.map(grupo => {
            const filas = unirConItems(grupo.pendientes, estado.itemsPorUnidad.get(grupo.unidad.id) || []);
            const titulo = el("span", { class: "contador" }, String(filas.length));
            const seccion = el("section", { class: "grupo-unidad" }, el("h2", {}, grupo.unidad.nombre, titulo));
            seccion.append(...filas.map(fila => tarjetaPendiente(fila, seccion, titulo)));
            return seccion;
        }));
    } catch (error) {
        contenedor.replaceChildren();
        mostrarError("error-pendientes", error);
    }
}

function tarjetaPendiente(fila, seccion, contadorGrupo) {
    const racha = textoRacha(fila.racha);
    const trazabilidad = el("div", { class: "trazabilidad", hidden: true });
    const botonTraza = el("button", { class: "boton-secundario", type: "button" }, "¿Quién lo reportó?");
    botonTraza.addEventListener("click", () => mostrarTrazabilidad(fila.id, trazabilidad, botonTraza));

    const tarjeta = el("article", { class: `pendiente${fila.prioritario ? " prioritario" : ""}`, "data-pendiente": fila.id },
        fila.prioritario ? el("span", { class: "etiqueta mal" }, "Prioritario") : null,
        el("span", { class: "categoria-item" }, fila.categoria),
        el("strong", {}, fila.descripcion),
        el("p", { class: "observacion" }, fila.observacion),
        racha ? el("p", { class: "racha" }, racha) : null,
        el("div", { class: "acciones-pendiente" },
            el("a", { class: "link-control", href: `#control/${fila.control_id}` }, "Ver control completo ›"),
            botonTraza
        ),
        trazabilidad
    );
    // El boton solo se muestra a encargado y admin. Igual la API devuelve 403 si un bombero lo intenta.
    if (puedeResolver(estado.usuario?.rol)) {
        const boton = el("button", { class: "boton-resolver", type: "button" }, "Marcar como resuelto");
        boton.addEventListener("click", () => resolver(fila, tarjeta, boton, seccion, contadorGrupo));
        tarjeta.append(boton);
    }
    return tarjeta;
}

// GET /api/pendientes/:id: quien lo reporto, cuando, con que km, y quien lo resolvio
async function mostrarTrazabilidad(id, caja, boton) {
    if (!caja.hidden) {
        caja.hidden = true;
        return;
    }
    caja.hidden = false;
    caja.replaceChildren(mensaje("cargando", "Cargando..."));
    boton.disabled = true;
    try {
        const t = await api.buscarPendiente(id);
        const datos = [
            ["Reportado por", nombrePersona(t.reportado.por)],
            ["Fecha", formatearFecha(t.reportado.fecha)]
        ];
        if (t.reportado.km !== null && t.reportado.km !== undefined) {
            datos.push(["Kilometraje", `${t.reportado.km.toLocaleString("es-AR")} km`]);
        }
        datos.push(["Resuelto por", t.resuelto ? nombrePersona(t.resuelto_por) : "Sin resolver"]);
        caja.replaceChildren(el("dl", { class: "datos-control" }, datos.map(([titulo, valor]) =>
            el("div", {}, el("dt", {}, titulo), el("dd", {}, valor))
        )));
    } catch (error) {
        caja.replaceChildren(mensaje("mensaje-error", error.message));
    } finally {
        boton.disabled = false;
    }
}

async function resolver(fila, tarjeta, boton, seccion, contadorGrupo) {
    boton.disabled = true;
    boton.textContent = "Resolviendo...";
    mostrarError("error-pendientes", null);
    try {
        await api.resolverPendiente(fila.id);
        tarjeta.classList.add("saliendo");
        setTimeout(() => {
            tarjeta.remove();
            const quedan = seccion.querySelectorAll(".pendiente").length;
            contadorGrupo.textContent = quedan;
            if (quedan === 0) seccion.remove();
            if (!$("pendientes-contenido").querySelector(".pendiente")) mostrarPendientes();
        }, 300);
        actualizarContadorPendientes();
    } catch (error) {
        boton.disabled = false;
        boton.textContent = "Marcar como resuelto";
        mostrarError("error-pendientes", error.status === 409 ? new Error("Ese pendiente ya lo resolvio otra persona.") : error);
    }
}

// ===================== NAVEGACION =====================

function mostrarVista() {
    const [vista, id] = location.hash.replace("#", "").split("/");
    const nombre = ["inicio", "historial", "pendientes", "control"].includes(vista) ? vista : "inicio";

    for (const seccion of document.querySelectorAll(".vista")) {
        seccion.hidden = seccion.id !== `vista-${nombre}`;
    }
    for (const link of document.querySelectorAll(".pestanas a")) {
        const activa = link.dataset.vista === nombre || (nombre === "control" && link.dataset.vista === "historial");
        link.classList.toggle("activa", activa);
    }
    window.scrollTo(0, 0);

    if (nombre === "inicio") mostrarInicio();
    if (nombre === "historial") buscarHistorial();
    if (nombre === "pendientes") mostrarPendientes();
    if (nombre === "control") mostrarControl(id);
}

function mostrarUsuario() {
    const u = estado.usuario;
    $("usuario-actual").textContent = `${u.nombre} ${u.apellido} · ${u.rol}`;
}

async function iniciar() {
    try {
        [estado.usuario, estado.unidades] = await Promise.all([api.yo(), api.listarUnidades()]);
    } catch (error) {
        $("usuario-actual").textContent = "Sin conexion";
        document.querySelector("main").replaceChildren(mensaje("mensaje-error", `No se pudo conectar: ${error.message}`));
        return;
    }
    mostrarUsuario();
    llenarSelectUnidades($("filtro-unidad"));
    llenarSelectUnidades($("pendientes-unidad"));
    aplicarRango(estado.rangoActivo);

    if (!USAR_API_REAL) {
        $("aviso-prueba").hidden = false;
        $("rol-prueba").value = estado.usuario.rol;
        $("rol-prueba").addEventListener("change", async (evento) => {
            api.cambiarRol(evento.target.value);
            estado.usuario = await api.yo();
            mostrarUsuario();
            mostrarVista();
        });
    }

    for (const boton of document.querySelectorAll("[data-rango]")) {
        boton.addEventListener("click", () => {
            aplicarRango(boton.dataset.rango);
            buscarHistorial();
        });
    }
    // Si se tocan las fechas a mano ya no es un rango rapido
    for (const id of ["filtro-desde", "filtro-hasta"]) {
        $(id).addEventListener("input", () => {
            estado.rangoActivo = null;
            marcarRangoActivo();
        });
    }
    $("filtro-unidad").addEventListener("change", buscarHistorial);
    $("form-filtros").addEventListener("submit", (evento) => {
        evento.preventDefault();
        buscarHistorial();
    });
    $("pendientes-unidad").addEventListener("change", mostrarPendientes);

    window.addEventListener("hashchange", mostrarVista);
    actualizarContadorPendientes();
    mostrarVista();
}

iniciar();
