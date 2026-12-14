// Pantalla de control

/* global CONTROLES, etiquetaBoton, nombreUnidad, buscarUnidadEnApi, armarControl,
   faltanItems, calcularProgreso, textoProgreso, crearElemento, mostrarPantalla, mostrarAviso, mensajeDeError */
/* exported pantallaControl */

const pantallaControl = (() => {
    const NOMBRES_SECTOR = { AUTO: "Automotores", MAT: "Materiales" };
    const PREFIJOS_SECTOR = { AUTO: "U-", MAT: "MAT U-" };
    const OPCIONES_COMBUSTIBLE = ["VACIO", "1/4", "1/2", "3/4", "LLENO"];

    let api = null;
    let sectorActual = null;
    let unidadesApi = null;
    let unidadActual = null;
    let nombreActual = "";
    let itemsActuales = [];
    let pedidoChecklist = 0;

    const $ = (id) => document.getElementById(id);

    function generarGrilla(sector) {
        const grilla = $("grilla-unidades");
        grilla.replaceChildren(...Object.keys(CONTROLES[sector]).map(id => {
            const boton = crearElemento("button", "btn-unidad", etiquetaBoton(id, PREFIJOS_SECTOR[sector]));
            boton.type = "button";
            boton.addEventListener("click", () => seleccionarUnidad(id, boton));
            return boton;
        }));
    }

    async function obtenerUnidadesApi() {
        if (!unidadesApi) {
            const respuesta = await api.listarUnidades();
            if (!respuesta.ok) throw new Error(mensajeDeError(respuesta, "No se pudieron cargar las unidades."));
            unidadesApi = respuesta.cuerpo;
        }
        return unidadesApi;
    }

    function cerrarChecklist() {
        pedidoChecklist++;
        unidadActual = null;
        itemsActuales = [];
        $("campos-control").replaceChildren();
        $("km-control").value = "";
        $("checklist").hidden = true;
        $("pie-control").hidden = true;
        $("titulo-control").textContent = NOMBRES_SECTOR[sectorActual] || "Control";
        for (const boton of document.querySelectorAll(".btn-unidad")) boton.classList.remove("activa");
    }

    async function seleccionarUnidad(id, boton) {
        cerrarChecklist();
        const pedido = pedidoChecklist;
        nombreActual = nombreUnidad(sectorActual, id);
        boton.classList.add("activa");

        $("titulo-control").textContent = nombreActual;
        $("fecha-control").textContent = new Date().toLocaleDateString("es-AR");
        $("contenedor-km").hidden = sectorActual !== "AUTO";
        $("checklist").hidden = false;
        $("campos-control").replaceChildren(crearElemento("p", "mensaje-checklist", "Cargando checklist..."));

        try {
            const unidad = buscarUnidadEnApi(await obtenerUnidadesApi(), sectorActual, id);
            if (!unidad) throw new Error(`${nombreActual} no está cargada en la base de datos.`);
            const respuesta = await api.listarItems(unidad.id);
            if (!respuesta.ok) throw new Error(mensajeDeError(respuesta, "No se pudo cargar el checklist."));
            if (pedido !== pedidoChecklist) return;

            unidadActual = unidad;
            itemsActuales = respuesta.cuerpo;
            $("campos-control").replaceChildren(renderizarChecklist(itemsActuales));
            $("pie-control").hidden = false;
            actualizarProgreso();
            $("checklist").scrollIntoView({ behavior: "smooth", block: "start" });
        } catch (error) {
            if (pedido !== pedidoChecklist) return;
            const texto = error instanceof TypeError ? mensajeDeError(error) : error.message;
            $("campos-control").replaceChildren(crearElemento("p", "mensaje-checklist", texto));
        }
    }

    function contenedorItem(item, claseExtra) {
        const contenedor = crearElemento("div", `item${claseExtra ? " " + claseExtra : ""}`);
        contenedor.dataset.itemId = item.id;
        return contenedor;
    }

    function crearItemCombustible(item) {
        const opciones = crearElemento("div", "niveles");
        opciones.setAttribute("role", "group");
        opciones.setAttribute("aria-label", item.descripcion);
        for (const valor of OPCIONES_COMBUSTIBLE) {
            const boton = crearElemento("button", "nivel", valor);
            boton.type = "button";
            boton.dataset.valor = valor;
            boton.setAttribute("aria-pressed", "false");
            opciones.appendChild(boton);
        }
        const contenedor = contenedorItem(item, "item-combustible");
        contenedor.append(crearElemento("p", "item-titulo", item.descripcion), opciones);
        return contenedor;
    }

    function crearItemEscritura(item) {
        const etiqueta = crearElemento("label", "item-titulo", item.descripcion);
        etiqueta.append(" ", crearElemento("span", "opcional", "(opcional)"));
        const entrada = crearElemento("input", "campo-texto");
        entrada.type = "text";
        entrada.name = "valor";
        entrada.placeholder = "Escribí el dato...";
        entrada.maxLength = 200;
        etiqueta.appendChild(entrada);

        const contenedor = contenedorItem(item, "item-escritura");
        contenedor.appendChild(etiqueta);
        return contenedor;
    }

    function crearOpcionBienMal(item, valor, texto) {
        const radio = crearElemento("input");
        radio.type = "radio";
        radio.name = `estado-${item.id}`;
        radio.value = valor;
        const etiqueta = crearElemento("label", `opcion opcion-${valor}`);
        etiqueta.append(radio, crearElemento("span", "", texto));
        return etiqueta;
    }

    function crearItemComun(item) {
        const titulo = crearElemento("p", "item-titulo", item.descripcion);
        if (unidadActual && unidadActual.sector === "MAT" && item.cantidad && item.cantidad !== "-") {
            titulo.append(" ", crearElemento("span", "cantidad", `Cant: ${item.cantidad}`));
        }

        const opciones = crearElemento("div", "opciones-estado");
        opciones.append(crearOpcionBienMal(item, "bien", "Bien"), crearOpcionBienMal(item, "mal", "Mal"));

        const observacion = crearElemento("textarea", "campo-texto observacion");
        observacion.name = "observacion";
        observacion.placeholder = "Detallá el problema...";
        observacion.rows = 2;
        observacion.hidden = true;

        const contenedor = contenedorItem(item);
        contenedor.append(titulo, opciones, observacion);
        return contenedor;
    }

    function renderizarChecklist(items) {
        const fragmento = document.createDocumentFragment();
        let categoriaActual = null;
        for (const item of items) {
            if (item.categoria && item.categoria !== categoriaActual) {
                categoriaActual = item.categoria;
                fragmento.appendChild(crearElemento("h3", "categoria", categoriaActual));
            }
            if (item.tipo === "combustible") fragmento.appendChild(crearItemCombustible(item));
            else if (item.tipo === "escritura") fragmento.appendChild(crearItemEscritura(item));
            else fragmento.appendChild(crearItemComun(item));
        }
        return fragmento;
    }

    function elementoDeItem(id) {
        return $("campos-control").querySelector(`[data-item-id="${id}"]`);
    }

    function leerRespuestas(items) {
        const respuestas = {};
        for (const item of items) {
            const elemento = elementoDeItem(item.id);
            if (!elemento) continue;
            if (item.tipo === "combustible") {
                const elegido = elemento.querySelector('.nivel[aria-pressed="true"]');
                respuestas[item.id] = { valor: elegido ? elegido.dataset.valor : "" };
            } else if (item.tipo === "escritura") {
                respuestas[item.id] = { valor: elemento.querySelector('[name="valor"]').value };
            } else {
                const marcado = elemento.querySelector('input[type="radio"]:checked');
                respuestas[item.id] = {
                    estado: marcado ? marcado.value : "",
                    observacion: elemento.querySelector('[name="observacion"]').value
                };
            }
        }
        return respuestas;
    }

    function actualizarProgreso() {
        const progreso = calcularProgreso(itemsActuales, leerRespuestas(itemsActuales));
        const faltan = progreso.total - progreso.revisados;

        $("texto-progreso").textContent = textoProgreso(progreso);
        $("relleno-progreso").style.width = `${progreso.porcentaje}%`;
        $("barra-progreso").setAttribute("aria-valuenow", String(progreso.porcentaje));
        $("ir-faltante").hidden = progreso.completo;

        const guardar = $("btn-guardar");
        guardar.disabled = !progreso.completo;
        guardar.textContent = progreso.completo ? "Guardar control" : `Faltan ${faltan} ${faltan === 1 ? "ítem" : "ítems"}`;

        const pendientes = new Set(faltanItems(itemsActuales, leerRespuestas(itemsActuales)).map(f => String(f.id)));
        for (const elemento of $("campos-control").querySelectorAll(".item.falta")) {
            if (!pendientes.has(elemento.dataset.itemId)) quitarMarcaFaltante(elemento);
        }
    }

    function quitarMarcaFaltante(elemento) {
        elemento.classList.remove("falta");
        const motivo = elemento.querySelector(".motivo-falta");
        if (motivo) motivo.remove();
    }

    function irAlPrimeroQueFalta() {
        const faltan = faltanItems(itemsActuales, leerRespuestas(itemsActuales));
        for (const faltante of faltan) {
            const elemento = elementoDeItem(faltante.id);
            quitarMarcaFaltante(elemento);
            elemento.classList.add("falta");
            elemento.appendChild(crearElemento("p", "motivo-falta", faltante.motivo));
        }
        if (faltan.length) {
            const primero = elementoDeItem(faltan[0].id);
            primero.scrollIntoView({ behavior: "smooth", block: "center" });
            const campo = primero.querySelector("input, textarea:not([hidden]), button");
            if (campo) campo.focus({ preventScroll: true });
        }
    }

    function alTocarNivel(evento) {
        const nivel = evento.target.closest(".nivel");
        if (!nivel) return;
        for (const boton of nivel.parentElement.querySelectorAll(".nivel")) {
            boton.setAttribute("aria-pressed", String(boton === nivel));
        }
        actualizarProgreso();
    }

    function alCambiarEstado(evento) {
        if (evento.target.type !== "radio") return;
        const observacion = evento.target.closest(".item").querySelector('[name="observacion"]');
        observacion.hidden = evento.target.value !== "mal";
        if (!observacion.hidden) observacion.focus();
        actualizarProgreso();
    }

    async function guardar() {
        if (!unidadActual) return;
        const { cuerpo, error } = armarControl(unidadActual, itemsActuales, leerRespuestas(itemsActuales), $("km-control").value);
        if (error) {
            mostrarAviso(error, "error");
            if (/kilometraje/i.test(error)) $("km-control").focus();
            return;
        }

        const boton = $("btn-guardar");
        boton.disabled = true;
        boton.textContent = "Guardando...";
        try {
            const respuesta = await api.guardarControl(cuerpo);
            if (!respuesta.ok) {
                mostrarAviso(mensajeDeError(respuesta, "No se pudo guardar el control."), "error");
                return;
            }
            const malos = respuesta.cuerpo.resultados.filter(r => r.estado === "mal").length;
            const pendientes = malos === 1 ? " Quedó 1 ítem pendiente de arreglo." : ` Quedaron ${malos} ítems pendientes de arreglo.`;
            mostrarAviso(`Control de ${nombreActual} guardado.${malos ? pendientes : ""}`, "ok");
            cerrarChecklist();
            window.scrollTo({ top: 0, behavior: "smooth" });
        } catch (err) {
            mostrarAviso(`${mensajeDeError(err, "No se pudo guardar el control.")} El control no se guardó.`, "error");
        } finally {
            if (unidadActual) actualizarProgreso();
        }
    }

    return {
        iniciar(deps) {
            api = deps.api;
            $("volver-control").addEventListener("click", () => {
                cerrarChecklist();
                deps.alVolver();
            });
            $("campos-control").addEventListener("click", alTocarNivel);
            $("campos-control").addEventListener("change", alCambiarEstado);
            $("campos-control").addEventListener("input", actualizarProgreso);
            $("btn-guardar").addEventListener("click", guardar);
            $("ir-faltante").addEventListener("click", irAlPrimeroQueFalta);
        },

        abrir(sector) {
            sectorActual = sector;
            generarGrilla(sector);
            cerrarChecklist();
            mostrarPantalla("pantalla-control");
        },

        reiniciar() {
            unidadesApi = null;
            cerrarChecklist();
        }
    };
})();
