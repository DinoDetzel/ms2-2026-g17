// Cliente de la API para las pantallas de index.html.

const CLAVE_TOKEN = "tokenBomberos";
const CLAVE_SESION_VIEJA = "sesionBomberos";
const RUTA_LOGIN = "/api/auth/login";

function leerToken(almacen = globalThis.localStorage) {
    return almacen ? almacen.getItem(CLAVE_TOKEN) : null;
}

function guardarToken(token, almacen = globalThis.localStorage) {
    almacen.setItem(CLAVE_TOKEN, token);
}

function borrarToken(almacen = globalThis.localStorage) {
    if (almacen) almacen.removeItem(CLAVE_TOKEN);
}

function borrarSesionVieja(almacen = globalThis.localStorage) {
    if (almacen) almacen.removeItem(CLAVE_SESION_VIEJA);
}

function crearApi({
    fetch: hacerFetch = (...args) => globalThis.fetch(...args),
    almacen = globalThis.localStorage,
    alVencerSesion = () => {}
} = {}) {
    async function pedir(ruta, { metodo = "GET", cuerpo } = {}) {
        const token = leerToken(almacen);
        const headers = {};
        if (cuerpo !== undefined) headers["Content-Type"] = "application/json";
        if (token) headers.Authorization = `Bearer ${token}`;

        const respuesta = await hacerFetch(ruta, {
            method: metodo,
            headers,
            body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo)
        });
        const datos = await respuesta.json().catch(() => null);

        if (respuesta.status === 401 && token && ruta !== RUTA_LOGIN) {
            borrarToken(almacen);
            alVencerSesion();
        }
        return { ok: respuesta.ok, status: respuesta.status, cuerpo: datos };
    }

    return {
        pedir,

        async login(usuario, password) {
            const respuesta = await pedir(RUTA_LOGIN, { metodo: "POST", cuerpo: { usuario, password } });
            if (respuesta.ok && respuesta.cuerpo && respuesta.cuerpo.token) {
                guardarToken(respuesta.cuerpo.token, almacen);
            }
            return respuesta;
        },
        cerrarSesion: () => borrarToken(almacen),
        haySesion: () => Boolean(leerToken(almacen)),

        yo: () => pedir("/api/auth/yo"),
        listarUnidades: () => pedir("/api/unidades"),
        listarItems: (unidadId) => pedir(`/api/unidades/${unidadId}/items`),
        guardarControl: (cuerpo) => pedir("/api/controles", { metodo: "POST", cuerpo }),
        listarUsuarios: () => pedir("/api/usuarios"),
        crearUsuario: (datos) => pedir("/api/usuarios", { metodo: "POST", cuerpo: datos }),
        actualizarUsuario: (id, cambios) => pedir(`/api/usuarios/${id}`, { metodo: "PATCH", cuerpo: cambios })
    };
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = { CLAVE_TOKEN, leerToken, guardarToken, borrarToken, borrarSesionVieja, crearApi };
}
