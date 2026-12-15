// Cliente de la API para historial, pendientes e inicio (contrato en docs/api.md).
// fetch y el token se reciben por parametro: en los tests se pasa un fetch falso.
// Cuando este el api.js de la parte [3] se puede reemplazar por ese.

/* exported crearClienteApi, armarQuery */

// { unidad: 3, desde: "2026-12-01", hasta: "" } -> "?unidad=3&desde=2026-12-01"
// Los filtros vacios no se mandan (la API los toma como "sin filtro").
function armarQuery(filtros = {}) {
    const params = new URLSearchParams();
    for (const [clave, valor] of Object.entries(filtros)) {
        if (valor !== undefined && valor !== null && valor !== "") params.append(clave, String(valor));
    }
    const texto = params.toString();
    return texto ? `?${texto}` : "";
}

function crearClienteApi({
    base = "/api",
    fetch: hacerFetch = (...args) => globalThis.fetch(...args),
    obtenerToken = () => null,
    alNoAutorizado = () => {}
} = {}) {
    async function pedir(metodo, ruta, cuerpo) {
        const headers = {};
        const token = obtenerToken();
        if (token) headers.Authorization = `Bearer ${token}`;
        if (cuerpo !== undefined) headers["Content-Type"] = "application/json";

        const respuesta = await hacerFetch(base + ruta, {
            method: metodo,
            headers,
            body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo)
        });
        const datos = await respuesta.json().catch(() => null);

        // Token vencido o inexistente: la pantalla vuelve al login
        if (respuesta.status === 401) alNoAutorizado();
        if (!respuesta.ok) {
            const error = new Error(datos?.message || `Error ${respuesta.status}`);
            error.status = respuesta.status;
            throw error;
        }
        return datos;
    }

    return {
        yo: () => pedir("GET", "/auth/yo"),
        listarUnidades: (sector) => pedir("GET", "/unidades" + armarQuery({ sector })),
        listarItems: (unidadId) => pedir("GET", `/unidades/${unidadId}/items`),
        buscarControles: ({ unidad, desde, hasta } = {}) => pedir("GET", "/controles" + armarQuery({ unidad, desde, hasta })),
        buscarControl: (id) => pedir("GET", `/controles/${id}`),
        listarPendientes: ({ unidad } = {}) => pedir("GET", "/pendientes" + armarQuery({ unidad })),
        buscarPendiente: (id) => pedir("GET", `/pendientes/${id}`),
        resumen: (fecha) => pedir("GET", "/resumen" + armarQuery({ fecha })),
        resolverPendiente: (id) => pedir("PATCH", `/pendientes/${id}`, {})
    };
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = { crearClienteApi, armarQuery };
}
