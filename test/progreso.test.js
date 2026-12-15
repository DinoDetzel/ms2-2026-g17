const { test, describe } = require("node:test");
const assert = require("node:assert/strict");

const { faltanItems, calcularProgreso, textoProgreso, armarControl } = require("../public/js/controles.js");

// Items con la forma de GET /api/unidades/:id/items
const ITEMS = [
    { id: 1, categoria: "DIARIO", descripcion: "Puesta en marcha", tipo: null },
    { id: 2, categoria: "DIARIO", descripcion: "Frenos", tipo: null },
    { id: 3, categoria: "MOTOR", descripcion: "Nivel de combustible", tipo: "combustible" },
    { id: 4, categoria: "MOTOR", descripcion: "Horas de uso", tipo: "escritura" }
];

// Todo cargado
function completas() {
    return {
        1: { estado: "bien" },
        2: { estado: "mal", observacion: "Freno de mano flojo" },
        3: { valor: "3/4" },
        4: { valor: "" }
    };
}

describe("faltanItems", () => {
    test("normal: devuelve los que faltan, en el orden del checklist y con el motivo", () => {
        const respuestas = { 1: { estado: "bien" } };

        assert.deepEqual(faltanItems(ITEMS, respuestas), [
            { id: 2, descripcion: "Frenos", categoria: "DIARIO", motivo: "Falta marcar Bien o Mal" },
            { id: 3, descripcion: "Nivel de combustible", categoria: "MOTOR", motivo: "Falta elegir el nivel" }
        ]);
    });

    test("normal: con todo cargado no falta nada", () => {
        assert.deepEqual(faltanItems(ITEMS, completas()), []);
    });

    test("limite: un item Mal sin detalle (o solo con espacios) todavia falta", () => {
        const respuestas = { ...completas(), 2: { estado: "mal", observacion: "   " } };

        assert.deepEqual(faltanItems(ITEMS, respuestas).map(f => [f.id, f.motivo]), [[2, "Falta detallar el problema"]]);
    });

    test("limite: los items de escritura son opcionales y nunca faltan", () => {
        const respuestas = completas();
        delete respuestas[4];

        assert.deepEqual(faltanItems(ITEMS, respuestas), []);
    });

    test("error: sin respuestas falta todo lo obligatorio y no se rompe", () => {
        assert.deepEqual(faltanItems(ITEMS, undefined).map(f => f.id), [1, 2, 3]);
        assert.deepEqual(faltanItems(undefined, undefined), []);
    });

    test("error: un estado que no es bien ni mal cuenta como sin marcar", () => {
        const respuestas = { ...completas(), 1: { estado: "regular" } };

        assert.deepEqual(faltanItems(ITEMS, respuestas).map(f => f.id), [1]);
    });
});

describe("calcularProgreso", () => {
    test("normal: cuenta solo los obligatorios", () => {
        const respuestas = { 1: { estado: "bien" }, 4: { valor: "1200" } };

        assert.deepEqual(calcularProgreso(ITEMS, respuestas), { revisados: 1, total: 3, porcentaje: 33, completo: false });
    });

    test("limite: con 0 revisados es 0% y no esta completo", () => {
        assert.deepEqual(calcularProgreso(ITEMS, {}), { revisados: 0, total: 3, porcentaje: 0, completo: false });
    });

    test("limite: con todos revisados es 100% y esta completo", () => {
        assert.deepEqual(calcularProgreso(ITEMS, completas()), { revisados: 3, total: 3, porcentaje: 100, completo: true });
    });

    test("limite: una unidad con solo items opcionales se puede enviar", () => {
        const soloEscritura = [ITEMS[3]];

        assert.deepEqual(calcularProgreso(soloEscritura, {}), { revisados: 0, total: 0, porcentaje: 100, completo: true });
    });

    test("error: un checklist vacio (o que no llego) no esta completo", () => {
        assert.deepEqual(calcularProgreso([], {}), { revisados: 0, total: 0, porcentaje: 0, completo: false });
        assert.deepEqual(calcularProgreso(undefined, undefined), { revisados: 0, total: 0, porcentaje: 0, completo: false });
    });

    test("el texto de la barra", () => {
        assert.equal(textoProgreso({ revisados: 32, total: 54 }), "32 de 54 revisados");
    });
});

describe("progreso y armarControl usan las mismas reglas", () => {
    const AUTO = { id: 5, sector: "AUTO" };

    test("completo -> armarControl arma el cuerpo sin error", () => {
        assert.equal(calcularProgreso(ITEMS, completas()).completo, true);
        assert.ok(armarControl(AUTO, ITEMS, completas(), "15230").cuerpo);
    });

    test("cada motivo de faltanItems tambien lo rechaza armarControl", () => {
        const casos = [
            { 1: undefined },
            { 2: { estado: "mal", observacion: "" } },
            { 3: { valor: "" } }
        ];
        for (const cambio of casos) {
            const respuestas = { ...completas(), ...cambio };
            assert.equal(faltanItems(ITEMS, respuestas).length, 1);
            assert.ok(armarControl(AUTO, ITEMS, respuestas, "15230").error, JSON.stringify(cambio));
        }
    });
});
