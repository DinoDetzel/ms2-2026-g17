const { test, describe, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");

const { persona, armarTrazabilidad } = require("../src/reglas/trazabilidad");
const { crearApp } = require("../src/app");
const { crearRepoEnMemoria } = require("./dobles/repoEnMemoria");
const { crearAuthFalso } = require("./dobles/authFalso");

describe("persona", () => {
    test("solo devuelve id, nombre y apellido (nunca el hash)", () => {
        const u = { id: 1, usuario: "x", nombre: "Ana", apellido: "Paz", rol: "admin", password_hash: "h", activo: true };
        assert.deepEqual(persona(u), { id: 1, nombre: "Ana", apellido: "Paz" });
    });

    test("sin usuario -> null", () => {
        assert.equal(persona(null), null);
    });
});

describe("armarTrazabilidad", () => {
    const base = {
        control: { id: 7, unidad_id: 1, usuario_id: 1, fecha: "2026-12-05T10:00:00.000Z", km: 1200 },
        unidad: { id: 1, nombre: "U-1", sector: "AUTO" },
        item: { id: 11, categoria: "DIARIO", descripcion: "Frenos" },
        reporto: { id: 1, nombre: "Ana", apellido: "Paz", password_hash: "h" }
    };

    test("pendiente abierto: sin resuelto_por", () => {
        const t = armarTrazabilidad({
            ...base,
            resultado: { id: 3, item_id: 11, estado: "mal", observacion: "Flojo", resuelto: false, resuelto_por: null },
            resolvio: null
        });
        assert.equal(t.resuelto, false);
        assert.equal(t.resuelto_por, null);
        assert.deepEqual(t.reportado, {
            control_id: 7, fecha: "2026-12-05T10:00:00.000Z", km: 1200, por: { id: 1, nombre: "Ana", apellido: "Paz" }
        });
        assert.equal(t.item.descripcion, "Frenos");
    });

    test("pendiente resuelto: dice quien lo resolvio", () => {
        const t = armarTrazabilidad({
            ...base,
            resultado: { id: 3, item_id: 11, estado: "mal", observacion: "Flojo", resuelto: 1, resuelto_por: 2 },
            resolvio: { id: 2, nombre: "Luis", apellido: "Sosa" }
        });
        assert.equal(t.resuelto, true);
        assert.deepEqual(t.resuelto_por, { id: 2, nombre: "Luis", apellido: "Sosa" });
    });

    test("si el item ya no existe igual responde con su id", () => {
        const t = armarTrazabilidad({
            ...base,
            item: undefined,
            resultado: { id: 3, item_id: 99, estado: "mal", observacion: "x", resuelto: false, resuelto_por: null }
        });
        assert.deepEqual(t.item, { id: 99, categoria: null, descripcion: null });
    });
});

describe("GET /api/pendientes/:id", () => {
    let app;
    let repo;
    let tokens;

    beforeEach(() => {
        repo = crearRepoEnMemoria();
        app = crearApp({ repo, auth: crearAuthFalso(repo) });
        tokens = {};
        for (const [rol, nombre] of [["bombero", "Ana"], ["encargado", "Luis"]]) {
            const u = repo.crearUsuario({ usuario: rol, nombre, apellido: "Test", password: "secreta123", rol });
            tokens[rol] = `Bearer token-${u.id}`;
        }
    });

    async function crearPendiente() {
        await request(app).post("/api/controles").set("Authorization", tokens.bombero).send({
            unidad_id: 1,
            km: 1200,
            resultados: [{ item_id: 10, estado: "bien" }, { item_id: 11, estado: "mal", observacion: "Freno flojo" }]
        });
        const res = await request(app).get("/api/pendientes").set("Authorization", tokens.bombero);
        return res.body[0];
    }

    const detalle = (id, token = tokens.bombero) =>
        request(app).get(`/api/pendientes/${id}`).set("Authorization", token);

    test("muestra item, unidad y quien lo reporto", async () => {
        const pendiente = await crearPendiente();
        const res = await detalle(pendiente.id);
        assert.equal(res.status, 200);
        assert.equal(res.body.item.descripcion, "Frenos");
        assert.equal(res.body.unidad.nombre, "U-1");
        assert.equal(res.body.reportado.por.nombre, "Ana");
        assert.equal(res.body.reportado.km, 1200);
        assert.equal(res.body.resuelto_por, null);
        assert.equal(JSON.stringify(res.body).includes("password_hash"), false);
    });

    test("despues de resolverlo queda registrado quien lo cerro", async () => {
        const pendiente = await crearPendiente();
        await request(app).patch(`/api/pendientes/${pendiente.id}`).set("Authorization", tokens.encargado);

        const res = await detalle(pendiente.id);
        assert.equal(res.status, 200);
        assert.equal(res.body.resuelto, true);
        assert.equal(res.body.resuelto_por.nombre, "Luis");
    });

    test("un resultado 'bien' no es un pendiente -> 404", async () => {
        await crearPendiente();
        const bien = repo._datos.resultados.find(r => r.estado === "bien");
        const res = await detalle(bien.id);
        assert.equal(res.status, 404);
    });

    test("id inexistente -> 404 e id invalido -> 400", async () => {
        assert.equal((await detalle(999)).status, 404);
        assert.equal((await detalle("abc")).status, 400);
    });
});
