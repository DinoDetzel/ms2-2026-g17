// Funciones sin acceso al DOM. Se usan desde app.js en el navegador
// y desde los tests en Node, por eso reciben los datos por parametro.

const UNIDADES_ESPECIALES = ["CENTRAL", "DESTACAMENTO"];

function obtenerControles(catalogo, sector, id) {
    const lista = catalogo?.[sector]?.[id];
    if (!Array.isArray(lista)) {
        console.warn(`Sin controles definidos para ${sector} / ${id}`);
        return [];
    }
    return lista;
}

function esUnidadEspecial(id) {
    return UNIDADES_ESPECIALES.includes(String(id));
}

// Texto del boton de la grilla
function etiquetaBoton(id, prefijo) {
    return esUnidadEspecial(id) ? String(id) : prefijo + id;
}

// Titulo que se muestra arriba del checklist
function nombreUnidad(sector, id) {
    if (esUnidadEspecial(id)) return "MAT " + id;
    return sector === "AUTO" ? "UNIDAD " + id : "MAT U-" + id;
}

// Prefijo del boton de cada sector. El texto del boton es tambien el nombre con el
// que la unidad se guarda en la base (src/db/semilla.js usa esta misma funcion).
const PREFIJOS_SECTOR = { AUTO: "U-", MAT: "MAT U-" };

function nombreEnBase(sector, id) {
    return etiquetaBoton(id, PREFIJOS_SECTOR[sector] ?? "");
}

// Busca en la lista de GET /api/unidades la unidad de un boton de la grilla
// (sector + clave de data.js). Devuelve la unidad ({ id, sector, nombre }) o null.
function buscarUnidadEnApi(unidades, sector, id) {
    const nombre = nombreEnBase(sector, id);
    return (unidades || []).find(u => u.sector === sector && u.nombre === nombre) ?? null;
}

// Arma el cuerpo de POST /api/controles con lo que se cargo en pantalla.
//   unidad: { id, sector } de la API
//   items: los de GET /api/unidades/:id/items
//   respuestas: item_id -> { estado, observacion, valor } leidos del formulario
//   kmTexto: lo escrito en el campo de km (solo se usa en AUTO)
// Devuelve { cuerpo } o { error } con un mensaje para mostrar. Revisa lo mismo que
// la API para avisar antes de mandar, pero la que decide es la API.
function armarControl(unidad, items, respuestas, kmTexto) {
    const resultados = [];
    let nivelCombustible = null;

    for (const item of items) {
        const r = (respuestas && respuestas[item.id]) || {};
        const observacion = typeof r.observacion === "string" ? r.observacion.trim() : "";
        const valor = typeof r.valor === "string" ? r.valor.trim() : "";

        if (item.tipo === "combustible") {
            if (!valor) return { error: `Falta elegir el nivel de "${item.descripcion}".` };
            nivelCombustible = nivelCombustible ?? valor;
            resultados.push({ item_id: item.id, valor });
        } else if (item.tipo === "escritura") {
            resultados.push(valor ? { item_id: item.id, valor } : { item_id: item.id });
        } else if (r.estado === "bien") {
            resultados.push({ item_id: item.id, estado: "bien" });
        } else if (r.estado === "mal") {
            if (!observacion) return { error: `"${item.descripcion}" está marcado Mal: detallá el problema.` };
            resultados.push({ item_id: item.id, estado: "mal", observacion });
        } else {
            return { error: `Falta marcar "${item.descripcion}" (${item.categoria}).` };
        }
    }

    const cuerpo = { unidad_id: unidad.id, resultados };
    if (unidad.sector === "AUTO") {
        const km = String(kmTexto ?? "").trim();
        if (!/^\d+$/.test(km)) return { error: "Ingresá el kilometraje actual (solo números)." };
        cuerpo.km = Number(km);
        if (nivelCombustible) cuerpo.combustible = nivelCombustible;
    }
    return { cuerpo };
}

// Progreso del checklist. 

function esObligatorio(item) {
    return item.tipo !== "escritura";
}

// Por qué le falta algo a un item, o null si ya esta completo
function motivoFaltante(item, respuesta) {
    const r = respuesta || {};
    if (item.tipo === "escritura") return null;
    if (item.tipo === "combustible") {
        return typeof r.valor === "string" && r.valor.trim() ? null : "Falta elegir el nivel";
    }
    if (r.estado === "bien") return null;
    if (r.estado === "mal") {
        return typeof r.observacion === "string" && r.observacion.trim() ? null : "Falta detallar el problema";
    }
    return "Falta marcar Bien o Mal";
}

// Items que todavía no se pueden enviar
function faltanItems(items, respuestas) {
    return (items || [])
        .map(item => ({ item, motivo: motivoFaltante(item, respuestas && respuestas[item.id]) }))
        .filter(({ motivo }) => motivo !== null)
        .map(({ item, motivo }) => ({ id: item.id, descripcion: item.descripcion, categoria: item.categoria, motivo }));
}

// Solo cuentan los items obligatorios.
// completo: no falta nada y hay algo para enviar
function calcularProgreso(items, respuestas) {
    const lista = items || [];
    const total = lista.filter(esObligatorio).length;
    const faltan = faltanItems(lista, respuestas).length;
    const revisados = total - faltan;
    let porcentaje = 0;
    if (total > 0) porcentaje = Math.round((revisados / total) * 100);
    else if (lista.length > 0) porcentaje = 100; // solo items opcionales
    return { revisados, total, porcentaje, completo: lista.length > 0 && faltan === 0 };
}

function textoProgreso({ revisados, total }) {
    return `${revisados} de ${total} revisados`;
}

// Texto del header con el usuario logueado (lo que devuelve GET /api/auth/yo).
// Si faltan nombre y apellido se muestra el nombre de usuario.
function nombreParaMostrar(usuario) {
    if (!usuario) return "";
    const completo = [usuario.nombre, usuario.apellido]
        .map(parte => (typeof parte === "string" ? parte.trim() : ""))
        .filter(Boolean)
        .join(" ");
    return completo || usuario.usuario || "";
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = {
        obtenerControles,
        esUnidadEspecial,
        etiquetaBoton,
        nombreUnidad,
        nombreParaMostrar,
        nombreEnBase,
        buscarUnidadEnApi,
        armarControl,
        faltanItems,
        calcularProgreso,
        textoProgreso
    };
}
