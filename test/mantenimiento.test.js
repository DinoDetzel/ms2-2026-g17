const { test, describe, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");

const m = require("../src/reglas/mantenimiento");
const { crearApp } = require("../src/app");
const { crearRepoEnMemoria } = require("./dobles/repoEnMemoria");
const { crearAuthFalso } = require("./dobles/authFalso");

const CONFIG = { cada: 10000, avisoAntes: 1000 };

describe("estadoService", () => {
    test("normal: lejos del service -> ok y cuanto falta", () => {
        assert.deepEqual(m.estadoService(4200, CONFIG), {
            km: 4200, proximo_service: 10000, faltan_km: 5800, estado: "ok"
        });
    });

    test("limite: faltan justo los km de aviso -> proximo", () => {
        assert.equal(m.estadoService(9000, CONFIG).estado, "proximo");
    });

    test("limite: falta uno mas que el aviso -> ok", () => {
        assert.equal(m.estadoService(8999, CONFIG).estado, "ok");
    });

    test("justo en un multiplo: el proximo service es el siguiente", () => {
        const estado = m.estadoService(20000, CONFIG);
        assert.equal(estado.proximo_service, 30000);
        assert.equal(estado.faltan_km, 10000);
    });

    test("km 0 (unidad nueva): el primer service es a los 10.000", () => {
        assert.equal(m.estadoService(0, CONFIG).proximo_service, 10000);
    });

    test("unidad sin controles -> sin_datos", () => {
        assert.deepEqual(m.estadoService(null, CONFIG), {
            km: null, proximo_service: null, faltan_km: null, estado: "sin_datos"
        });
    });

    test("respeta otro intervalo configurado", () => {
        const estado = m.estadoService(14800, { cada: 5000, avisoAntes: 300 });
        assert.equal(estado.proximo_service, 15000);
        assert.equal(estado.estado, "proximo");
    });
});

describe("leerConfigService", () => {
    test("sin variables -> valores por defecto", () => {
        assert.deepEqual(m.leerConfigService({}), { cada: m.SERVICE_CADA_KM, avisoAntes: m.AVISO_ANTES_KM });
    });

    test("lee los valores del .env", () => {
        assert.deepEqual(m.leerConfigService({ SERVICE_CADA_KM: "15000", SERVICE_AVISO_KM: "500" }), {
            cada: 15000, avisoAntes: 500
        });
    });

    test("valores invalidos (texto, negativo, cero) -> por defecto", () => {
        for (const malo of ["abc", "-5", "0", "1.5", ""]) {
            assert.equal(m.leerConfigService({ SERVICE_CADA_KM: malo }).cada, m.SERVICE_CADA_KM, malo);
        }
    });

    test("el aviso nunca supera el intervalo", () => {
        assert.equal(m.leerConfigService({ SERVICE_CADA_KM: "2000", SERVICE_AVISO_KM: "5000" }).avisoAntes, 2000);
    });
});

describe("ordenarPorUrgencia", () => {
    test("la que menos le falta primero y las sin datos al final", () => {
        const lista = [
            { unidad_id: 1, faltan_km: null },
            { unidad_id: 2, faltan_km: 800 },
            { unidad_id: 3, faltan_km: 5000 },
            { unidad_id: 4, faltan_km: 20 }
        ];
        assert.deepEqual(m.ordenarPorUrgencia(lista).map(u => u.unidad_id), [4, 2, 3, 1]);
    });
});

describe("GET /api/mantenimiento", () => {
    let app;
    let repo;
    let token;

    beforeEach(() => {
        repo = crearRepoEnMemoria();
        repo._datos.unidades.push({ id: 3, sector: "AUTO", nombre: "U-3" });
        repo._datos.items.push({ id: 30, unidad_id: 3, categoria: "DIARIO", descripcion: "Luces", tipo: null, cantidad: "-" });
        app = crearApp({ repo, auth: crearAuthFalso(repo), config: CONFIG });
        const u = repo.crearUsuario({ usuario: "b", nombre: "N", apellido: "A", password: "secreta123", rol: "bombero" });
        token = `Bearer token-${u.id}`;
    });

    const pedir = (query = "") => request(app).get(`/api/mantenimiento${query}`).set("Authorization", token);

    test("sin token -> 401", async () => {
        const res = await request(app).get("/api/mantenimiento");
        assert.equal(res.status, 401);
    });

    test("solo unidades AUTO, con el km del ultimo control y la mas urgente primero", async () => {
        await request(app).post("/api/controles").set("Authorization", token).send({
            unidad_id: 1, km: 9500, resultados: [{ item_id: 10, estado: "bien" }, { item_id: 11, estado: "bien" }]
        });

        const res = await pedir();
        assert.equal(res.status, 200);
        assert.deepEqual(res.body, [
            { unidad_id: 1, nombre: "U-1", km: 9500, proximo_service: 10000, faltan_km: 500, estado: "proximo" },
            { unidad_id: 3, nombre: "U-3", km: null, proximo_service: null, faltan_km: null, estado: "sin_datos" }
        ]);
    });

    test("filtro ?estado=proximo trae solo esas", async () => {
        await request(app).post("/api/controles").set("Authorization", token).send({
            unidad_id: 1, km: 9500, resultados: [{ item_id: 10, estado: "bien" }, { item_id: 11, estado: "bien" }]
        });
        const res = await pedir("?estado=proximo");
        assert.deepEqual(res.body.map(u => u.unidad_id), [1]);
    });

    test("filtro de estado invalido -> 400", async () => {
        const res = await pedir("?estado=roto");
        assert.equal(res.status, 400);
        assert.equal(res.body.status, "error");
    });
});
