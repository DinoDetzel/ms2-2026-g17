const { test, describe, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");

const { calcularRachas, marcarPrioritarios, UMBRAL_PRIORITARIO } = require("../src/reglas/reincidentes");
const { ordenarPorFecha } = require("../src/reglas/historial");
const { crearApp } = require("../src/app");
const { crearRepoEnMemoria } = require("./dobles/repoEnMemoria");
const { crearAuthFalso } = require("./dobles/authFalso");

// Control de prueba: { 10: "mal", 11: "bien" } -> resultados
const control = estados => ({
    resultados: Object.entries(estados).map(([item, estado]) => ({ item_id: Number(item), estado }))
});

describe("calcularRachas", () => {
    test("sin controles no hay rachas", () => {
        assert.equal(calcularRachas([]).size, 0);
    });

    test("item mal en los 3 ultimos controles -> racha 3", () => {
        const rachas = calcularRachas([control({ 10: "mal" }), control({ 10: "mal" }), control({ 10: "mal" })]);
        assert.equal(rachas.get(10), 3);
    });

    test("un 'bien' en el medio corta la racha: solo cuentan los seguidos desde el ultimo", () => {
        const rachas = calcularRachas([
            control({ 10: "mal" }), control({ 10: "mal" }), control({ 10: "bien" }), control({ 10: "mal" })
        ]);
        assert.equal(rachas.get(10), 1);
    });

    test("si el ultimo control dio bien, el item no tiene racha", () => {
        const rachas = calcularRachas([control({ 10: "mal" }), control({ 10: "mal" }), control({ 10: "bien" })]);
        assert.equal(rachas.has(10), false);
    });

    test("cada item lleva su propia racha", () => {
        const rachas = calcularRachas([
            control({ 10: "mal", 11: "mal" }), control({ 10: "mal", 11: "bien" }), control({ 10: "mal", 11: "mal" })
        ]);
        assert.equal(rachas.get(10), 3);
        assert.equal(rachas.get(11), 1);
    });
});

describe("marcarPrioritarios", () => {
    const pendientes = [
        { id: 1, unidad_id: 1, item_id: 10 },
        { id: 2, unidad_id: 1, item_id: 11 },
        { id: 3, unidad_id: 2, item_id: 20 }
    ];

    test("limite: racha igual al umbral es prioritario, una menos no", () => {
        const rachas = new Map([[1, new Map([[10, UMBRAL_PRIORITARIO], [11, UMBRAL_PRIORITARIO - 1]])]]);
        const marcados = marcarPrioritarios(pendientes, rachas);
        assert.equal(marcados.find(p => p.item_id === 10).prioritario, true);
        assert.equal(marcados.find(p => p.item_id === 11).prioritario, false);
    });

    test("unidad sin rachas calculadas -> racha 0, no prioritario", () => {
        const marcados = marcarPrioritarios(pendientes, new Map());
        assert.ok(marcados.every(p => p.racha === 0 && p.prioritario === false));
    });

    test("los prioritarios van primero (racha mas larga arriba) y el resto queda en su orden", () => {
        const rachas = new Map([
            [1, new Map([[10, 1], [11, 4]])],
            [2, new Map([[20, 6]])]
        ]);
        const ids = marcarPrioritarios(pendientes, rachas).map(p => p.id);
        assert.deepEqual(ids, [3, 2, 1]);
    });

    test("no modifica los pendientes que recibe", () => {
        marcarPrioritarios(pendientes, new Map());
        assert.equal(pendientes[0].racha, undefined);
    });
});

describe("ordenarPorFecha", () => {
    test("ordena por fecha y si empatan por id, sin tocar el array original", () => {
        const controles = [
            { id: 3, fecha: "2026-12-02T10:00:00.000Z" },
            { id: 2, fecha: "2026-12-01T10:00:00.000Z" },
            { id: 1, fecha: "2026-12-02T10:00:00.000Z" }
        ];
        assert.deepEqual(ordenarPorFecha(controles).map(c => c.id), [2, 1, 3]);
        assert.equal(controles[0].id, 3);
    });
});

describe("GET /api/pendientes con items reincidentes", () => {
    let app;
    let token;

    beforeEach(() => {
        const repo = crearRepoEnMemoria();
        app = crearApp({ repo, auth: crearAuthFalso(repo) });
        const u = repo.crearUsuario({ usuario: "b", nombre: "N", apellido: "A", password: "secreta123", rol: "bombero" });
        token = `Bearer token-${u.id}`;
    });

    const controlar = cuerpo => request(app).post("/api/controles").set("Authorization", token).send(cuerpo);
    const materialMal = () => controlar({ unidad_id: 2, resultados: [{ item_id: 20, estado: "mal", observacion: "Falta" }] });
    const autoConFreno = (km, estado) => controlar({
        unidad_id: 1,
        km,
        resultados: [
            { item_id: 10, estado: "bien" },
            { item_id: 11, estado, observacion: estado === "mal" ? "Frena poco" : undefined }
        ]
    });

    test("item mal en 3 controles seguidos -> todos sus pendientes salen prioritarios y primero", async () => {
        await autoConFreno(100, "mal");
        for (let i = 0; i < 3; i++) await materialMal();

        const res = await request(app).get("/api/pendientes").set("Authorization", token);
        assert.equal(res.status, 200);
        assert.equal(res.body.length, 4);
        assert.deepEqual(res.body.map(p => p.prioritario), [true, true, true, false]);
        assert.equal(res.body[0].racha, 3);
        assert.equal(res.body[3].item_id, 11);
    });

    test("si en el medio dio bien, la racha se corta y no es prioritario", async () => {
        await autoConFreno(100, "mal");
        await autoConFreno(200, "mal");
        await autoConFreno(300, "bien");
        await autoConFreno(400, "mal");

        const res = await request(app).get("/api/pendientes?unidad=1").set("Authorization", token);
        assert.equal(res.body.length, 3);
        assert.ok(res.body.every(p => p.racha === 1 && p.prioritario === false));
    });
});
