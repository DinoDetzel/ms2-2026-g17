const { test, describe } = require("node:test");
const assert = require("node:assert/strict");

const v = require("../src/validaciones");

const UNIDAD_AUTO = { id: 1, sector: "AUTO", nombre: "U-1" };
const UNIDAD_MAT = { id: 2, sector: "MAT", nombre: "CENTRAL" };
const ITEMS = [{ id: 10 }, { id: 11 }];

function controlValido(extra = {}) {
    return {
        km: 1000,
        combustible: "1/2",
        resultados: [
            { item_id: 10, estado: "bien" },
            { item_id: 11, estado: "mal", observacion: "Pierde aceite" }
        ],
        ...extra
    };
}

describe("validarKm (el cuentakilometros no baja)", () => {
    test("normal: km mayor al anterior se acepta", () => {
        assert.equal(v.validarKm(1500, 1000), null);
    });

    test("limite: km igual al anterior se acepta", () => {
        assert.equal(v.validarKm(1000, 1000), null);
    });

    test("error: km menor al anterior se rechaza", () => {
        assert.match(v.validarKm(999, 1000), /menor/);
    });

    test("primer control de la unidad: no hay km anterior", () => {
        assert.equal(v.validarKm(0, null), null);
    });

    test("error: km negativo, texto o con decimales", () => {
        assert.ok(v.validarKm(-1, null));
        assert.ok(v.validarKm("1000", null));
        assert.ok(v.validarKm(10.5, null));
        assert.ok(v.validarKm(undefined, null));
    });
});

describe("validarResultado", () => {
    test("bien sin observacion se acepta", () => {
        assert.equal(v.validarResultado({ item_id: 1, estado: "bien" }), null);
    });

    test("mal con observacion se acepta", () => {
        assert.equal(v.validarResultado({ item_id: 1, estado: "mal", observacion: "Rota" }), null);
    });

    test("mal sin observacion, o con solo espacios, se rechaza", () => {
        assert.match(v.validarResultado({ item_id: 1, estado: "mal" }), /observacion/);
        assert.match(v.validarResultado({ item_id: 1, estado: "mal", observacion: "   " }), /observacion/);
    });

    test("estado distinto de bien o mal se rechaza", () => {
        assert.match(v.validarResultado({ item_id: 1, estado: "regular" }), /bien' o 'mal/);
        assert.match(v.validarResultado({ item_id: 1, estado: "BIEN" }), /bien' o 'mal/);
    });
});

describe("validarResultado: items de combustible y escritura", () => {
    const COMBUSTIBLE = { id: 1, tipo: "combustible" };
    const ESCRITURA = { id: 1, tipo: "escritura" };

    test("combustible: un nivel valido no tiene errores", () => {
        assert.equal(v.validarResultado({ item_id: 1, valor: "3/4" }, COMBUSTIBLE), null);
    });

    test("combustible: sin nivel o con uno inventado -> error", () => {
        assert.match(v.validarResultado({ item_id: 1 }, COMBUSTIBLE), /combustible/);
        assert.match(v.validarResultado({ item_id: 1, valor: "medio" }, COMBUSTIBLE), /combustible/);
    });

    test("escritura: con texto o vacio no tiene errores", () => {
        assert.equal(v.validarResultado({ item_id: 1, valor: "Cilindro 1234" }, ESCRITURA), null);
        assert.equal(v.validarResultado({ item_id: 1 }, ESCRITURA), null);
        assert.equal(v.validarResultado({ item_id: 1, valor: null }, ESCRITURA), null);
    });

    test("escritura: limite de largo", () => {
        const max = v.LARGO_MAXIMO_VALOR;
        assert.equal(v.validarResultado({ item_id: 1, valor: "x".repeat(max) }, ESCRITURA), null);
        assert.match(v.validarResultado({ item_id: 1, valor: "x".repeat(max + 1) }, ESCRITURA), /caracteres/);
        assert.match(v.validarResultado({ item_id: 1, valor: 1234 }, ESCRITURA), /texto/);
    });

    test("un item con valor no se marca bien o mal", () => {
        assert.match(v.validarResultado({ item_id: 1, estado: "bien", valor: "3/4" }, COMBUSTIBLE), /no se marca bien o mal/);
    });

    test("un item comun no lleva valor", () => {
        assert.match(v.validarResultado({ item_id: 1, estado: "bien", valor: "algo" }, { id: 1, tipo: null }), /no lleva valor/);
    });
});

describe("validarControl", () => {
    const contexto = { unidad: UNIDAD_AUTO, items: ITEMS, kmAnterior: 900 };

    test("un control completo y correcto no tiene errores", () => {
        assert.equal(v.validarControl(controlValido(), contexto), null);
    });

    test("falta un item de la unidad -> error", () => {
        const control = controlValido({ resultados: [{ item_id: 10, estado: "bien" }] });
        assert.match(v.validarControl(control, contexto), /Faltan items/);
    });

    test("item que no es de la unidad -> error", () => {
        const control = controlValido({
            resultados: [{ item_id: 10, estado: "bien" }, { item_id: 99, estado: "bien" }]
        });
        assert.match(v.validarControl(control, contexto), /no pertenece/);
    });

    test("item repetido -> error", () => {
        const control = controlValido({
            resultados: [{ item_id: 10, estado: "bien" }, { item_id: 10, estado: "bien" }]
        });
        assert.match(v.validarControl(control, contexto), /repetido/);
    });

    test("sin resultados -> error", () => {
        assert.ok(v.validarControl(controlValido({ resultados: [] }), contexto));
    });

    test("combustible fuera de las opciones -> error", () => {
        assert.match(v.validarControl(controlValido({ combustible: "medio" }), contexto), /combustible/);
    });

    test("unidad de materiales: no pide km", () => {
        const control = controlValido({ km: undefined, combustible: undefined });
        assert.equal(v.validarControl(control, { unidad: UNIDAD_MAT, items: ITEMS, kmAnterior: null }), null);
    });

    test("usa el tipo de cada item de la unidad: combustible con valor y comunes con estado", () => {
        const items = [{ id: 10 }, { id: 11, tipo: "combustible" }];
        const ok = controlValido({ resultados: [{ item_id: 10, estado: "bien" }, { item_id: 11, valor: "LLENO" }] });
        assert.equal(v.validarControl(ok, { ...contexto, items }), null);
        const mal = controlValido({ resultados: [{ item_id: 10, estado: "bien" }, { item_id: 11, estado: "bien" }] });
        assert.match(v.validarControl(mal, { ...contexto, items }), /no se marca bien o mal/);
    });

    test("unidad de materiales con km -> error", () => {
        const control = controlValido({ combustible: undefined });
        assert.match(v.validarControl(control, { unidad: UNIDAD_MAT, items: ITEMS, kmAnterior: null }), /no llevan km/);
    });
});

describe("fechas", () => {
    test("esFechaValida acepta AAAA-MM-DD reales", () => {
        assert.equal(v.esFechaValida("2026-12-08"), true);
        assert.equal(v.esFechaValida("2024-02-29"), true);
    });

    test("esFechaValida rechaza dias que no existen y otros formatos", () => {
        assert.equal(v.esFechaValida("2026-02-30"), false);
        assert.equal(v.esFechaValida("2025-02-29"), false);
        assert.equal(v.esFechaValida("08/12/2026"), false);
        assert.equal(v.esFechaValida("ayer"), false);
    });

    test("desde posterior a hasta -> error", () => {
        assert.match(v.validarFiltrosFecha({ desde: "2026-12-09", hasta: "2026-12-08" }), /posterior/);
    });

    test("limite: desde igual a hasta se acepta (un solo dia)", () => {
        assert.equal(v.validarFiltrosFecha({ desde: "2026-12-08", hasta: "2026-12-08" }), null);
    });

    test("filtros opcionales: sin fechas no hay error", () => {
        assert.equal(v.validarFiltrosFecha({}), null);
    });
});

describe("parsearId", () => {
    test("convierte texto numerico a numero", () => {
        assert.equal(v.parsearId("3"), 3);
    });

    test("rechaza texto, negativos, cero y decimales", () => {
        assert.equal(v.parsearId("abc"), null);
        assert.equal(v.parsearId("-1"), null);
        assert.equal(v.parsearId("0"), null);
        assert.equal(v.parsearId("1.5"), null);
    });
});

describe("usuarios", () => {
    const nuevo = { usuario: "jperez", nombre: "Juan", apellido: "Perez", password: "12345678", rol: "bombero" };

    test("usuario nuevo valido", () => {
        assert.equal(v.validarNuevoUsuario(nuevo), null);
    });

    test("limite: contrasena de 8 caracteres se acepta, de 7 no", () => {
        assert.equal(v.validarNuevoUsuario({ ...nuevo, password: "abcdefgh" }), null);
        assert.match(v.validarNuevoUsuario({ ...nuevo, password: "abcdefg" }), /8 caracteres/);
    });

    test("rol invalido -> error", () => {
        assert.match(v.validarNuevoUsuario({ ...nuevo, rol: "jefe" }), /rol/);
    });

    test("falta el nombre -> error", () => {
        assert.match(v.validarNuevoUsuario({ ...nuevo, nombre: " " }), /nombre/);
    });

    test("cambio de usuario: tiene que mandar rol o activo validos", () => {
        assert.equal(v.validarCambioUsuario({ rol: "encargado" }), null);
        assert.equal(v.validarCambioUsuario({ activo: false }), null);
        assert.ok(v.validarCambioUsuario({}));
        assert.ok(v.validarCambioUsuario({ rol: "jefe" }));
        assert.ok(v.validarCambioUsuario({ activo: "no" }));
    });
});
