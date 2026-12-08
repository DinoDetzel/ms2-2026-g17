// Validaciones de la API: funciones puras (sin Express ni base de datos).
// Cada una devuelve un mensaje de error (string) o null si el dato es valido.
// Asi se pueden testear solas y las rutas solo traducen el error a un 400.

const ESTADOS = ["bien", "mal"];
const ROLES = ["bombero", "encargado", "admin"];
const COMBUSTIBLE = ["VACIO", "1/4", "1/2", "3/4", "LLENO"];
const LARGO_MINIMO_PASSWORD = 8;

function esEnteroPositivo(valor) {
    return Number.isInteger(valor) && valor > 0;
}

// Ids que llegan por URL o query (siempre texto): "3" -> 3, "abc" o "-1" -> null
function parsearId(texto) {
    if (typeof texto !== "string" || !/^\d+$/.test(texto)) return null;
    const id = Number(texto);
    return id > 0 ? id : null;
}

// Fecha en formato AAAA-MM-DD y que exista en el calendario (rechaza 2026-02-30)
function esFechaValida(texto) {
    if (typeof texto !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
    const fecha = new Date(`${texto}T00:00:00Z`);
    return !Number.isNaN(fecha.getTime()) && fecha.toISOString().slice(0, 10) === texto;
}

function validarFiltrosFecha({ desde, hasta }) {
    if (desde !== undefined && !esFechaValida(desde)) return "La fecha 'desde' es invalida (formato AAAA-MM-DD)";
    if (hasta !== undefined && !esFechaValida(hasta)) return "La fecha 'hasta' es invalida (formato AAAA-MM-DD)";
    // Comparar AAAA-MM-DD como texto equivale a comparar fechas
    if (desde !== undefined && hasta !== undefined && desde > hasta) {
        return "La fecha 'desde' no puede ser posterior a 'hasta'";
    }
    return null;
}

// El cuentakilometros no baja: igual al ultimo control se acepta, menor no.
function validarKm(km, kmAnterior) {
    if (typeof km !== "number" || !Number.isInteger(km) || km < 0) {
        return "El km tiene que ser un numero entero mayor o igual a 0";
    }
    if (kmAnterior !== null && kmAnterior !== undefined && km < kmAnterior) {
        return `El km no puede ser menor que el del ultimo control (${kmAnterior})`;
    }
    return null;
}

function validarResultado(resultado) {
    if (!resultado || typeof resultado !== "object") return "Cada resultado tiene que ser un objeto";
    if (!esEnteroPositivo(resultado.item_id)) return "Cada resultado necesita un item_id valido";
    if (!ESTADOS.includes(resultado.estado)) {
        return `El estado del item ${resultado.item_id} tiene que ser 'bien' o 'mal'`;
    }
    const obs = typeof resultado.observacion === "string" ? resultado.observacion.trim() : "";
    if (resultado.estado === "mal" && obs === "") {
        return `El item ${resultado.item_id} esta marcado mal y necesita una observacion`;
    }
    return null;
}

// Valida el cuerpo de POST /api/controles contra la unidad y sus items.
// No mira el usuario: ese sale del token, nunca del cuerpo.
function validarControl(cuerpo, { unidad, items, kmAnterior }) {
    if (!cuerpo || typeof cuerpo !== "object") return "Falta el cuerpo del control";

    if (unidad.sector === "AUTO") {
        const errorKm = validarKm(cuerpo.km, kmAnterior);
        if (errorKm) return errorKm;
        if (cuerpo.combustible !== undefined && !COMBUSTIBLE.includes(cuerpo.combustible)) {
            return `El combustible tiene que ser uno de: ${COMBUSTIBLE.join(", ")}`;
        }
    } else if (cuerpo.km !== undefined && cuerpo.km !== null) {
        return "Las unidades de materiales no llevan km";
    }

    if (!Array.isArray(cuerpo.resultados) || cuerpo.resultados.length === 0) {
        return "El control tiene que tener resultados";
    }

    const idsUnidad = new Set(items.map(i => i.id));
    const vistos = new Set();
    for (const resultado of cuerpo.resultados) {
        const error = validarResultado(resultado);
        if (error) return error;
        if (!idsUnidad.has(resultado.item_id)) {
            return `El item ${resultado.item_id} no pertenece a esta unidad`;
        }
        if (vistos.has(resultado.item_id)) return `El item ${resultado.item_id} esta repetido`;
        vistos.add(resultado.item_id);
    }

    // No se guarda un control a medias: tienen que estar todos los items de la unidad
    if (vistos.size !== idsUnidad.size) {
        return `Faltan items por revisar (${vistos.size} de ${idsUnidad.size})`;
    }
    return null;
}

function validarNuevoUsuario(cuerpo) {
    if (!cuerpo || typeof cuerpo !== "object") return "Falta el cuerpo del usuario";
    for (const campo of ["usuario", "nombre", "apellido"]) {
        if (typeof cuerpo[campo] !== "string" || cuerpo[campo].trim() === "") {
            return `El campo '${campo}' es obligatorio`;
        }
    }
    if (typeof cuerpo.password !== "string" || cuerpo.password.length < LARGO_MINIMO_PASSWORD) {
        return `La contrasena tiene que tener al menos ${LARGO_MINIMO_PASSWORD} caracteres`;
    }
    if (!ROLES.includes(cuerpo.rol)) return `El rol tiene que ser uno de: ${ROLES.join(", ")}`;
    return null;
}

// PATCH /api/usuarios/:id: se puede cambiar el rol y/o el estado activo
function validarCambioUsuario(cuerpo) {
    if (!cuerpo || typeof cuerpo !== "object") return "Falta el cuerpo del cambio";
    const { rol, activo } = cuerpo;
    if (rol === undefined && activo === undefined) return "Hay que mandar 'rol' o 'activo'";
    if (rol !== undefined && !ROLES.includes(rol)) return `El rol tiene que ser uno de: ${ROLES.join(", ")}`;
    if (activo !== undefined && typeof activo !== "boolean") return "'activo' tiene que ser true o false";
    return null;
}

module.exports = {
    ESTADOS,
    ROLES,
    COMBUSTIBLE,
    LARGO_MINIMO_PASSWORD,
    parsearId,
    esFechaValida,
    validarFiltrosFecha,
    validarKm,
    validarResultado,
    validarControl,
    validarNuevoUsuario,
    validarCambioUsuario
};
