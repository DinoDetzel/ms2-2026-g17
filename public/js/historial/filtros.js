// Logica de historial, filtros, pendientes y resumen. Sin DOM ni fetch:
// se usa desde pantallas.js en el navegador y desde los tests en Node.
// Las funciones que dependen del dia reciben "hoy" por parametro para poder testearlas.

/* exported aTextoFecha, sumarDias, rangoRapido, validarRango, fechaLocal, formatearFecha,
   puedeResolver, agruparPendientes, unidadesSinControlHoy, unirConItems, agruparPorCategoria */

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

// Pendientes -> [{ unidad, pendientes }] en el orden de la lista de unidades.
// Las unidades sin pendientes no aparecen.
function agruparPendientes(pendientes, unidades) {
    const porUnidad = new Map();
    for (const p of pendientes) {
        if (!porUnidad.has(p.unidad_id)) porUnidad.set(p.unidad_id, []);
        porUnidad.get(p.unidad_id).push(p);
    }
    const grupos = [];
    for (const unidad of unidades) {
        if (porUnidad.has(unidad.id)) {
            grupos.push({ unidad, pendientes: porUnidad.get(unidad.id) });
            porUnidad.delete(unidad.id);
        }
    }
    // Pendientes de una unidad que no vino en la lista: no se pierden
    for (const [id, lista] of porUnidad) {
        grupos.push({ unidad: { id, sector: "", nombre: `Unidad ${id}` }, pendientes: lista });
    }
    return grupos;
}

// Unidades que no tienen ningun control con fecha local igual a "hoy" (AAAA-MM-DD)
function unidadesSinControlHoy(unidades, controles, hoy) {
    const controladas = new Set(
        controles.filter(c => fechaLocal(c.fecha) === hoy).map(c => c.unidad_id)
    );
    return unidades.filter(u => !controladas.has(u.id));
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
        unidadesSinControlHoy,
        unirConItems,
        agruparPorCategoria
    };
}
