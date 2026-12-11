// Logica de historial, filtros, pendientes y resumen. Sin DOM ni fetch:
// se usa desde pantallas.js en el navegador y desde los tests en Node.
// Las funciones que dependen del dia reciben "hoy" por parametro para poder testearlas.

/* exported aTextoFecha, sumarDias, rangoRapido, validarRango, fechaLocal, formatearFecha,
   puedeResolver, agruparPendientes, haceCuanto, textoRacha, nombrePersona, unirConItems, agruparPorCategoria */

const ROLES_QUE_RESUELVEN = ["encargado", "admin"];

// Date -> "AAAA-MM-DD" en hora local (la del cuartel, no UTC)
function aTextoFecha(fecha) {
    const anio = fecha.getFullYear();
    const mes = String(fecha.getMonth() + 1).padStart(2, "0");
    const dia = String(fecha.getDate()).padStart(2, "0");
    return `${anio}-${mes}-${dia}`;
}

// "AAAA-MM-DD" valido y que exista en el calendario (rechaza 2026-02-30)
function esTextoFecha(texto) {
    if (typeof texto !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
    const [a, m, d] = texto.split("-").map(Number);
    const fecha = new Date(a, m - 1, d);
    return fecha.getFullYear() === a && fecha.getMonth() === m - 1 && fecha.getDate() === d;
}

// "2026-12-01" + 7 -> "2026-12-08". Cruza meses y anios.
function sumarDias(texto, dias) {
    const [a, m, d] = texto.split("-").map(Number);
    return aTextoFecha(new Date(a, m - 1, d + dias));
}

// Botones de rango rapido. Los dias limite se incluyen, asi que
// "ultimos 7 dias" es hoy y los 6 anteriores (7 dias en total).
function rangoRapido(opcion, hoy = new Date()) {
    const hasta = aTextoFecha(hoy);
    switch (opcion) {
        case "hoy": return { desde: hasta, hasta };
        case "7dias": return { desde: sumarDias(hasta, -6), hasta };
        case "30dias": return { desde: sumarDias(hasta, -29), hasta };
        case "todo": return { desde: "", hasta: "" };
        default: return null;
    }
}

// Misma regla que la API: se valida antes de pedir para no recibir un 400.
// Vacio significa "sin limite".
function validarRango({ desde, hasta }) {
    if (desde && !esTextoFecha(desde)) return "La fecha 'desde' no es valida";
    if (hasta && !esTextoFecha(hasta)) return "La fecha 'hasta' no es valida";
    if (desde && hasta && desde > hasta) return "La fecha 'desde' no puede ser posterior a 'hasta'";
    return null;
}

// Fecha ISO que devuelve la API (UTC) -> "AAAA-MM-DD" del dia local
function fechaLocal(iso) {
    const fecha = new Date(iso);
    return Number.isNaN(fecha.getTime()) ? null : aTextoFecha(fecha);
}

// Fecha ISO -> "08/12/2026 14:05" en hora local
function formatearFecha(iso) {
    const fecha = new Date(iso);
    if (typeof iso !== "string" || Number.isNaN(fecha.getTime())) return "-";
    const [a, m, d] = aTextoFecha(fecha).split("-");
    const hh = String(fecha.getHours()).padStart(2, "0");
    const mm = String(fecha.getMinutes()).padStart(2, "0");
    return `${d}/${m}/${a} ${hh}:${mm}`;
}

// El boton "resolver" solo se muestra a estos roles (la API igual lo bloquea con 403)
function puedeResolver(rol) {
    return ROLES_QUE_RESUELVEN.includes(rol);
}

// Pendientes -> [{ unidad, pendientes }]. Se respeta el orden en que vienen de la API,
// que pone primero los prioritarios: la unidad con el problema mas grave queda arriba.
function agruparPendientes(pendientes, unidades) {
    const grupos = [];
    const porUnidad = new Map();
    for (const p of pendientes) {
        if (!porUnidad.has(p.unidad_id)) {
            // Si la unidad no vino en la lista, el pendiente no se pierde
            const unidad = unidades.find(u => u.id === p.unidad_id) || { id: p.unidad_id, sector: "", nombre: `Unidad ${p.unidad_id}` };
            const grupo = { unidad, pendientes: [] };
            porUnidad.set(p.unidad_id, grupo);
            grupos.push(grupo);
        }
        porUnidad.get(p.unidad_id).pendientes.push(p);
    }
    return grupos;
}

// Cuanto paso desde una fecha ISO, en dias de calendario locales: "hoy", "ayer", "hace 3 dias".
// null (nunca se controlo) -> "nunca".
function haceCuanto(iso, hoy = new Date()) {
    if (iso === null || iso === undefined) return "nunca";
    const dia = fechaLocal(iso);
    if (!dia) return "-";
    const [a, m, d] = dia.split("-").map(Number);
    const inicioHoy = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
    const dias = Math.round((inicioHoy - new Date(a, m - 1, d)) / 86400000);
    if (dias <= 0) return "hoy";
    if (dias === 1) return "ayer";
    return `hace ${dias} dias`;
}

// Texto para un pendiente reincidente. Con racha 1 es una falla nueva: no se muestra nada.
function textoRacha(racha) {
    return Number.isInteger(racha) && racha >= 2 ? `Mal en ${racha} controles seguidos` : null;
}

// { nombre, apellido } -> "Ana Paz". Sin dato -> "-"
function nombrePersona(persona) {
    if (!persona) return "-";
    return `${persona.nombre ?? ""} ${persona.apellido ?? ""}`.trim() || "-";
}

// Resultados de un control + items de la unidad -> filas con la descripcion del item
function unirConItems(resultados, items) {
    const porId = new Map(items.map(i => [i.id, i]));
    return resultados.map(r => {
        const item = porId.get(r.item_id);
        return {
            ...r,
            categoria: item ? item.categoria : "SIN CATEGORIA",
            descripcion: item ? item.descripcion : `Item ${r.item_id}`
        };
    });
}

// Filas -> [{ categoria, filas }] respetando el orden en que aparecen
function agruparPorCategoria(filas) {
    const grupos = [];
    for (const fila of filas) {
        let grupo = grupos.find(g => g.categoria === fila.categoria);
        if (!grupo) {
            grupo = { categoria: fila.categoria, filas: [] };
            grupos.push(grupo);
        }
        grupo.filas.push(fila);
    }
    return grupos;
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = {
        aTextoFecha,
        esTextoFecha,
        sumarDias,
        rangoRapido,
        validarRango,
        fechaLocal,
        formatearFecha,
        puedeResolver,
        agruparPendientes,
        haceCuanto,
        textoRacha,
        nombrePersona,
        unirConItems,
        agruparPorCategoria
    };
}
