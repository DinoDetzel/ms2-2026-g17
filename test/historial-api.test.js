const { test, describe } = require("node:test");
const assert = require("node:assert/strict");

const { crearClienteApi, armarQuery } = require("../public/js/historial/clienteApi.js");
const { crearApiFalsa } = require("../public/js/historial/apiFalsa.js");
const { CONTROLES } = require("../public/js/data.js");
const { rangoRapido } = require("../public/js/historial/filtros.js");

// fetch falso: guarda lo que se pidio y responde lo que se le indique
function crearFetchFalso(status = 200, cuerpo = []) {
    const pedidos = [];
    const fetch = async (url, opciones) => {
        pedidos.push({ url, ...opciones });
        return { status, ok: status >= 200 && status < 300, json: async () => cuerpo };
    };
    return { fetch, pedidos };
}

describe("armarQuery", () => {
    test("normal: arma la query con los filtros", () => {
        assert.equal(armarQuery({ unidad: 3, desde: "2026-12-01", hasta: "2026-12-08" }),
            "?unidad=3&desde=2026-12-01&hasta=2026-12-08");
    });

    test("limite: los filtros vacios no se mandan; sin filtros no hay query", () => {
        assert.equal(armarQuery({ unidad: "", desde: "2026-12-01", hasta: undefined }), "?desde=2026-12-01");
        assert.equal(armarQuery({}), "");
    });
});

describe("crearClienteApi", () => {
    test("normal: manda el token en el header Authorization", async () => {
        const { fetch, pedidos } = crearFetchFalso();
        const api = crearClienteApi({ fetch, obtenerToken: () => "abc123" });

        await api.buscarControles({ unidad: 3, desde: "2026-12-01", hasta: "" });

        assert.equal(pedidos[0].url, "/api/controles?unidad=3&desde=2026-12-01");
        assert.equal(pedidos[0].method, "GET");
        assert.equal(pedidos[0].headers.Authorization, "Bearer abc123");
    });

    test("normal: resolver un pendiente es un PATCH a /api/pendientes/:id", async () => {
        const { fetch, pedidos } = crearFetchFalso(200, { id: 7, resuelto: true });
        const api = crearClienteApi({ fetch, obtenerToken: () => "abc123" });

        const respuesta = await api.resolverPendiente(7);

        assert.equal(pedidos[0].url, "/api/pendientes/7");
        assert.equal(pedidos[0].method, "PATCH");
        assert.equal(respuesta.resuelto, true);
    });

    test("normal: resumen y trazabilidad usan las rutas del contrato", async () => {
        const { fetch, pedidos } = crearFetchFalso(200, {});
        const api = crearClienteApi({ fetch });

        await api.resumen("2026-12-08");
        await api.resumen();
        await api.buscarPendiente(11);

        assert.deepEqual(pedidos.map(p => p.url), ["/api/resumen?fecha=2026-12-08", "/api/resumen", "/api/pendientes/11"]);
    });

    test("error: un 401 avisa para volver al login y tira el error", async () => {
        const { fetch } = crearFetchFalso(401, { status: "error", message: "Token invalido" });
        let avisado = false;
        const api = crearClienteApi({ fetch, alNoAutorizado: () => { avisado = true; } });

        await assert.rejects(api.listarPendientes(), { status: 401, message: "Token invalido" });
        assert.equal(avisado, true);
    });

    test("error: un 403 tira el mensaje de la API pero no vuelve al login", async () => {
        const { fetch } = crearFetchFalso(403, { status: "error", message: "No tenes permiso" });
        let avisado = false;
        const api = crearClienteApi({ fetch, alNoAutorizado: () => { avisado = true; } });

        await assert.rejects(api.resolverPendiente(1), { status: 403, message: "No tenes permiso" });
        assert.equal(avisado, false);
    });
});

// La API de mentira tiene que comportarse como la real (docs/api.md),
// si no las pantallas funcionan con datos falsos y fallan al conectarlas.
describe("crearApiFalsa respeta el contrato", () => {
    const hoy = new Date(2026, 11, 8, 12, 0);

    test("carga las 27 unidades de data.js con sus items", async () => {
        const api = crearApiFalsa({ catalogo: CONTROLES, hoy });
        const unidades = await api.listarUnidades();

        assert.equal(unidades.length, 27);
        assert.equal((await api.listarUnidades("AUTO")).length, 14);
        const items = await api.listarItems(unidades[0].id);
        assert.deepEqual(Object.keys(items[0]).sort(), ["cantidad", "categoria", "descripcion", "id", "tipo", "unidad_id"]);
    });

    test("limite: el filtro de fechas incluye los dias limite", async () => {
        const api = crearApiFalsa({ catalogo: CONTROLES, hoy });
        const todos = await api.buscarControles();
        const ultimos7 = await api.buscarControles(rangoRapido("7dias", hoy));

        // Los datos de ejemplo tienen un control justo hace 6 dias (entra) y otro hace 7 (no entra)
        assert.equal(todos.length, 9);
        assert.equal(ultimos7.length, 7);
    });

    test("error: desde posterior a hasta -> 400; unidad inexistente -> 404", async () => {
        const api = crearApiFalsa({ catalogo: CONTROLES, hoy });

        await assert.rejects(api.buscarControles({ desde: "2026-12-09", hasta: "2026-12-01" }), { status: 400 });
        await assert.rejects(api.buscarControles({ unidad: 999 }), { status: 404 });
    });

    test("bombero no puede resolver (403); encargado si, y desaparece de pendientes", async () => {
        const api = crearApiFalsa({ catalogo: CONTROLES, hoy, rol: "bombero" });
        const [pendiente] = await api.listarPendientes();
        const cantidad = (await api.listarPendientes()).length;

        await assert.rejects(api.resolverPendiente(pendiente.id), { status: 403 });

        api.cambiarRol("encargado");
        const resuelto = await api.resolverPendiente(pendiente.id);
        assert.equal(resuelto.resuelto, true);
        assert.equal(resuelto.resuelto_por, 3);
        assert.equal((await api.listarPendientes()).length, cantidad - 1);
        await assert.rejects(api.resolverPendiente(pendiente.id), { status: 409 });
    });

    test("reincidentes: un item mal en 3 controles seguidos es prioritario y viene primero", async () => {
        const api = crearApiFalsa({ catalogo: CONTROLES, hoy });
        const pendientes = await api.listarPendientes();
        const prioritarios = pendientes.filter(p => p.prioritario);

        // La luz de giro de la UNIDAD 2 fallo en sus ultimos 3 controles: 3 pendientes con racha 3
        assert.equal(prioritarios.length, 3);
        assert.ok(prioritarios.every(p => p.racha === 3));
        assert.deepEqual(pendientes.slice(0, 3), prioritarios);
        // limite: una falla nueva tiene racha 1 y no es prioritaria
        assert.ok(pendientes.some(p => p.racha === 1 && !p.prioritario));
    });

    test("trazabilidad: quien lo reporto, cuando y quien lo resolvio", async () => {
        const api = crearApiFalsa({ catalogo: CONTROLES, hoy, rol: "encargado" });
        const [pendiente] = await api.listarPendientes();

        const abierto = await api.buscarPendiente(pendiente.id);
        assert.equal(abierto.resuelto_por, null);
        assert.deepEqual(Object.keys(abierto.reportado.por).sort(), ["apellido", "id", "nombre"]);
        assert.equal(abierto.item.descripcion.includes("Luces"), true);

        await api.resolverPendiente(pendiente.id);
        const cerrado = await api.buscarPendiente(pendiente.id);
        assert.deepEqual(cerrado.resuelto_por, { id: 3, nombre: "Ana", apellido: "Gomez" });
    });

    test("error: trazabilidad de un id que no existe -> 404", async () => {
        const api = crearApiFalsa({ catalogo: CONTROLES, hoy });
        await assert.rejects(api.buscarPendiente(99999), { status: 404 });
    });

    test("resumen del dia: sin controlar, pendientes, prioritarios y service", async () => {
        const api = crearApiFalsa({ catalogo: CONTROLES, hoy });
        const resumen = await api.resumen("2026-12-08");

        assert.equal(resumen.unidades, 27);
        // Hoy se controlaron UNIDAD 1 y MAT CENTRAL
        assert.equal(resumen.sin_controlar.length, 25);
        assert.equal(resumen.pendientes, (await api.listarPendientes()).length);
        assert.equal(resumen.pendientes_prioritarios, 3);
        assert.equal(resumen.service_proximo, 1);
        const unidad2 = resumen.sin_controlar.find(u => u.nombre === "UNIDAD 2");
        assert.ok(unidad2.ultimo_control);
        // limite: una unidad que nunca se controlo trae null
        assert.equal(resumen.sin_controlar.find(u => u.nombre === "UNIDAD 16").ultimo_control, null);
    });

    test("error: resumen con fecha invalida -> 400", async () => {
        const api = crearApiFalsa({ catalogo: CONTROLES, hoy });
        await assert.rejects(api.resumen("08/12/2026"), { status: 400 });
    });

    test("los pendientes traen unidad_id y son solo items mal sin resolver", async () => {
        const api = crearApiFalsa({ catalogo: CONTROLES, hoy });
        const pendientes = await api.listarPendientes();

        assert.ok(pendientes.length > 0);
        for (const p of pendientes) {
            assert.equal(p.estado, "mal");
            assert.equal(p.resuelto, false);
            assert.ok(Number.isInteger(p.unidad_id));
        }
    });
});
