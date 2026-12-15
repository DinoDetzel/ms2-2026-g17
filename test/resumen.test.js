const { test, describe, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");

const { fechaLocal, unidadesSinControlar } = require("../src/reglas/resumen");
const { crearApp } = require("../src/app");
const { crearRepoEnMemoria } = require("./dobles/repoEnMemoria");
const { crearAuthFalso } = require("./dobles/authFalso");

describe("fechaLocal (hora argentina, UTC-3)", () => {
    test("de dia coincide con la fecha UTC", () => {
        assert.equal(fechaLocal("2026-12-08T15:00:00.000Z"), "2026-12-08");
    });

    test("limite: 23:59 de aca ya es el dia siguiente en UTC, pero cuenta para hoy", () => {
        // 23:59 del 8 en Argentina = 02:59 del 9 en UTC
        assert.equal(fechaLocal("2026-12-09T02:59:00.000Z"), "2026-12-08");
    });

    test("limite: 00:00 de aca ya es el dia nuevo", () => {
        assert.equal(fechaLocal("2026-12-09T03:00:00.000Z"), "2026-12-09");
    });
});

describe("unidadesSinControlar", () => {
    const unidades = [
        { id: 1, nombre: "U-1", sector: "AUTO" },
        { id: 2, nombre: "CENTRAL", sector: "MAT" },
        { id: 3, nombre: "U-3", sector: "AUTO" }
    ];

    test("sin controles: todas sin controlar y sin ultimo control", () => {
        const lista = unidadesSinControlar(unidades, [], "2026-12-08");
        assert.deepEqual(lista.map(u => u.id), [1, 2, 3]);
        assert.ok(lista.every(u => u.ultimo_control === null));
    });

    test("la controlada hoy no aparece; las otras dicen cuando fue su ultimo control", () => {
        const controles = [
            { id: 1, unidad_id: 1, fecha: "2026-12-08T12:00:00.000Z" },
            { id: 2, unidad_id: 2, fecha: "2026-12-05T12:00:00.000Z" },
            { id: 3, unidad_id: 2, fecha: "2026-12-06T12:00:00.000Z" }
        ];
        const lista = unidadesSinControlar(unidades, controles, "2026-12-08");
        assert.deepEqual(lista, [
            { id: 2, nombre: "CENTRAL", sector: "MAT", ultimo_control: "2026-12-06T12:00:00.000Z" },
            { id: 3, nombre: "U-3", sector: "AUTO", ultimo_control: null }
        ]);
    });

    test("un control a las 23:30 de aca cuenta para ese dia aunque en UTC sea el siguiente", () => {
        const controles = [{ id: 1, unidad_id: 1, fecha: "2026-12-09T02:30:00.000Z" }];
        const ids = unidadesSinControlar(unidades, controles, "2026-12-08").map(u => u.id);
        assert.deepEqual(ids, [2, 3]);
    });

    test("consultando un dia pasado, los controles posteriores no cuentan", () => {
        const controles = [{ id: 1, unidad_id: 1, fecha: "2026-12-08T12:00:00.000Z" }];
        const lista = unidadesSinControlar(unidades, controles, "2026-12-07");
        const u1 = lista.find(u => u.id === 1);
        assert.ok(u1, "la U-1 no estaba controlada el 7");
        assert.equal(u1.ultimo_control, null);
    });
});

describe("GET /api/resumen", () => {
    let app;
    let repo;
    let token;
    let usuarioId;

    beforeEach(() => {
        repo = crearRepoEnMemoria();
        app = crearApp({ repo, auth: crearAuthFalso(repo), config: { cada: 10000, avisoAntes: 1000 } });
        const u = repo.crearUsuario({ usuario: "b", nombre: "N", apellido: "A", password: "secreta123", rol: "bombero" });
        usuarioId = u.id;
        token = `Bearer token-${u.id}`;
    });

    const pedir = (query = "") => request(app).get(`/api/resumen${query}`).set("Authorization", token);

    test("sin token -> 401", async () => {
        assert.equal((await request(app).get("/api/resumen")).status, 401);
    });

    test("resume el dia: sin controlar, pendientes, prioritarios y service proximo", async () => {
        // U-1 (AUTO) controlada el 8 a 9.500 km con un item mal
        repo.guardarControl({
            unidad_id: 1, usuario_id: usuarioId, fecha: "2026-12-08T12:00:00.000Z", km: 9500, combustible: null,
            resultados: [
                { item_id: 10, estado: "bien", observacion: null },
                { item_id: 11, estado: "mal", observacion: "Freno" }
            ]
        });
        // CENTRAL (MAT): el mismo item mal 3 dias seguidos, la ultima vez el 7
        for (const dia of ["05", "06", "07"]) {
            repo.guardarControl({
                unidad_id: 2, usuario_id: usuarioId, fecha: `2026-12-${dia}T12:00:00.000Z`, km: null, combustible: null,
                resultados: [{ item_id: 20, estado: "mal", observacion: "Falta" }]
            });
        }

        const res = await pedir("?fecha=2026-12-08");
        assert.equal(res.status, 200);
        assert.deepEqual(res.body, {
            fecha: "2026-12-08",
            unidades: 2,
            sin_controlar: [{ id: 2, nombre: "CENTRAL", sector: "MAT", ultimo_control: "2026-12-07T12:00:00.000Z" }],
            pendientes: 4,
            pendientes_prioritarios: 3,
            service_proximo: 1
        });
    });

    test("sin fecha usa el dia de hoy en hora argentina", async () => {
        const res = await pedir();
        assert.equal(res.status, 200);
        assert.equal(res.body.fecha, fechaLocal(new Date()));
        assert.equal(res.body.sin_controlar.length, 2);
    });

    test("fecha invalida -> 400", async () => {
        for (const mala of ["2026-02-30", "08/12/2026", "hoy"]) {
            const res = await pedir(`?fecha=${mala}`);
            assert.equal(res.status, 400, mala);
        }
    });
});
