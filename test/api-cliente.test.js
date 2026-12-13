const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const { CLAVE_TOKEN, leerToken, crearApi } = require("../public/js/api.js");

// localStorage falso: un Map con la misma interfaz
function crearAlmacen(inicial = {}) {
    const datos = new Map(Object.entries(inicial));
    return {
        getItem: (clave) => (datos.has(clave) ? datos.get(clave) : null),
        setItem: (clave, valor) => datos.set(clave, String(valor)),
        removeItem: (clave) => datos.delete(clave),
        claves: () => [...datos.keys()]
    };
}

// fetch falso: responde lo que se le indique y anota cada pedido
function crearFetch(responder) {
    const pedidos = [];
    async function fetchFalso(ruta, opciones) {
        pedidos.push({ ruta, ...opciones });
        const respuesta = responder(ruta, opciones) || {};
        const status = respuesta.status ?? 200;
        return {
            ok: status >= 200 && status < 300,
            status,
            json: async () => {
                if ("cuerpo" in respuesta && respuesta.cuerpo === undefined) throw new SyntaxError("sin JSON");
                return respuesta.cuerpo ?? {};
            }
        };
    }
    fetchFalso.pedidos = pedidos;
    return fetchFalso;
}

describe("cliente de la API (public/js/api.js)", () => {
    test("normal: el login guarda el token y los pedidos siguientes lo mandan", async () => {
        const almacen = crearAlmacen();
        const fetch = crearFetch((ruta) => (ruta === "/api/auth/login"
            ? { cuerpo: { token: "abc123" } }
            : { cuerpo: { id: 1, rol: "admin" } }));
        const api = crearApi({ fetch, almacen });

        const login = await api.login("admin", "clave-larga-1");
        assert.equal(login.ok, true);
        assert.equal(almacen.getItem(CLAVE_TOKEN), "abc123");

        await api.yo();
        assert.equal(fetch.pedidos[1].ruta, "/api/auth/yo");
        assert.equal(fetch.pedidos[1].headers.Authorization, "Bearer abc123");
    });

    test("normal: el token que guarda el login es el mismo que lee leerToken (lo usa historial.html)", async () => {
        const almacen = crearAlmacen();
        const api = crearApi({ fetch: crearFetch(() => ({ cuerpo: { token: "xyz" } })), almacen });

        await api.login("bombero", "clave-larga-1");

        assert.equal(leerToken(almacen), "xyz");
        assert.deepEqual(almacen.claves(), [CLAVE_TOKEN], "el token se guarda con una sola clave");
    });

    test("normal: los pedidos con cuerpo lo mandan como JSON", async () => {
        const fetch = crearFetch(() => ({ status: 201, cuerpo: { id: 7 } }));
        const api = crearApi({ fetch, almacen: crearAlmacen({ [CLAVE_TOKEN]: "t" }) });

        await api.crearUsuario({ usuario: "jperez", rol: "bombero" });

        const pedido = fetch.pedidos[0];
        assert.equal(pedido.method, "POST");
        assert.equal(pedido.headers["Content-Type"], "application/json");
        assert.deepEqual(JSON.parse(pedido.body), { usuario: "jperez", rol: "bombero" });
    });

    test("limite: un login incorrecto (401) no cuenta como sesion vencida", async () => {
        const almacen = crearAlmacen();
        let vencida = 0;
        const api = crearApi({
            fetch: crearFetch(() => ({ status: 401, cuerpo: { message: "Usuario o contrasena incorrectos" } })),
            almacen,
            alVencerSesion: () => vencida++
        });

        const respuesta = await api.login("admin", "mala");

        assert.equal(respuesta.status, 401);
        assert.equal(vencida, 0);
        assert.equal(leerToken(almacen), null);
    });

    test("error: un 401 con token guardado borra el token y avisa que la sesion vencio", async () => {
        const almacen = crearAlmacen({ [CLAVE_TOKEN]: "vencido" });
        let vencida = 0;
        const api = crearApi({
            fetch: crearFetch(() => ({ status: 401, cuerpo: { message: "Token vencido" } })),
            almacen,
            alVencerSesion: () => vencida++
        });

        const respuesta = await api.listarUnidades();

        assert.equal(respuesta.ok, false);
        assert.equal(vencida, 1);
        assert.equal(leerToken(almacen), null);
    });

    test("error: sin token no se manda el header Authorization", async () => {
        const fetch = crearFetch(() => ({ status: 401, cuerpo: {} }));
        const api = crearApi({ fetch, almacen: crearAlmacen() });

        await api.yo();

        assert.equal(fetch.pedidos[0].headers.Authorization, undefined);
    });

    test("error: si la respuesta no es JSON el cuerpo queda en null y no se rompe", async () => {
        const api = crearApi({ fetch: crearFetch(() => ({ status: 500, cuerpo: undefined })), almacen: crearAlmacen() });

        const respuesta = await api.listarUnidades();

        assert.deepEqual(respuesta, { ok: false, status: 500, cuerpo: null });
    });

    test("cerrarSesion borra el token", () => {
        const almacen = crearAlmacen({ [CLAVE_TOKEN]: "t" });
        const api = crearApi({ fetch: crearFetch(() => ({})), almacen });

        assert.equal(api.haySesion(), true);
        api.cerrarSesion();
        assert.equal(api.haySesion(), false);
    });
});

describe("historial.html usa el mismo token", () => {
    test("historial.html carga api.js antes que sus pantallas", () => {
        const html = fs.readFileSync(path.join(__dirname, "..", "public", "historial.html"), "utf8");
        const posApi = html.indexOf("js/api.js");
        const posPantallas = html.indexOf("js/historial/pantallas.js");

        assert.ok(posApi !== -1, "historial.html tiene que cargar js/api.js");
        assert.ok(posApi < posPantallas, "api.js tiene que cargarse antes que historial/pantallas.js");
    });
});
