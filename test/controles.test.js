const { test, describe, beforeEach, afterEach, mock } = require("node:test");
const assert = require("node:assert/strict");

const {
    obtenerControles,
    esUnidadEspecial,
    etiquetaBoton,
    nombreUnidad,
    nombreParaMostrar,
    nombreEnBase,
    buscarUnidadEnApi,
    armarControl
} = require("../public/js/controles.js");
const { CONTROLES } = require("../public/js/data.js");

describe("obtenerControles", () => {
    // Se silencia el console.warn para que no ensucie la salida de los tests
    // y de paso se puede verificar si se llamo o no.
    beforeEach(() => mock.method(console, "warn", () => {}));
    afterEach(() => mock.restoreAll());

    test("normal: devuelve la lista de una unidad de automotores", () => {
        const lista = obtenerControles(CONTROLES, "AUTO", 1);

        assert.equal(lista, CONTROLES.AUTO[1]);
        assert.ok(lista.length > 0);
        assert.equal(console.warn.mock.callCount(), 0);
    });

    test("normal: devuelve la lista de una unidad de materiales", () => {
        const lista = obtenerControles(CONTROLES, "MAT", 2);

        assert.equal(lista, CONTROLES.MAT[2]);
    });

    test("limite: CENTRAL y DESTACAMENTO usan claves de texto", () => {
        assert.equal(obtenerControles(CONTROLES, "MAT", "CENTRAL"), CONTROLES.MAT.CENTRAL);
        assert.equal(obtenerControles(CONTROLES, "MAT", "DESTACAMENTO"), CONTROLES.MAT.DESTACAMENTO);
    });

    test("limite: el id como numero o como texto da la misma lista", () => {
        // generarGrilla manda el id como string porque sale de Object.keys
        assert.equal(obtenerControles(CONTROLES, "AUTO", "2"), obtenerControles(CONTROLES, "AUTO", 2));
    });

    test("limite: U-1 no devuelve los controles de U-10", () => {
        // Este era el falso positivo posible con includes('U-1') en el codigo original
        assert.notEqual(obtenerControles(CONTROLES, "AUTO", 1), CONTROLES.AUTO[10]);
    });

    test("error: una unidad que no existe devuelve [] y avisa por consola", () => {
        const lista = obtenerControles(CONTROLES, "AUTO", 99);

        assert.deepEqual(lista, []);
        assert.equal(console.warn.mock.callCount(), 1);
    });

    test("error: un sector que no existe devuelve []", () => {
        assert.deepEqual(obtenerControles(CONTROLES, "ELEC", 1), []);
    });

    test("error: unidad que existe en AUTO pero no en MAT devuelve []", () => {
        // La unidad 1 tiene controles de automotores pero no de materiales
        assert.ok(CONTROLES.AUTO[1]);
        assert.deepEqual(obtenerControles(CONTROLES, "MAT", 1), []);
    });

    test("error: sin catalogo no rompe y devuelve []", () => {
        assert.deepEqual(obtenerControles(undefined, "AUTO", 1), []);
        assert.deepEqual(obtenerControles({ AUTO: { 1: "no es una lista" } }, "AUTO", 1), []);
    });
});

describe("nombres de unidades", () => {
    test("esUnidadEspecial reconoce solo CENTRAL y DESTACAMENTO", () => {
        assert.equal(esUnidadEspecial("CENTRAL"), true);
        assert.equal(esUnidadEspecial("DESTACAMENTO"), true);
        assert.equal(esUnidadEspecial("2"), false);
        assert.equal(esUnidadEspecial("central"), false);
    });

    test("etiquetaBoton agrega el prefijo salvo en las unidades especiales", () => {
        assert.equal(etiquetaBoton("5", "U-"), "U-5");
        assert.equal(etiquetaBoton("5", "MAT U-"), "MAT U-5");
        assert.equal(etiquetaBoton("CENTRAL", "MAT U-"), "CENTRAL");
    });

    test("nombreUnidad arma el titulo segun el sector", () => {
        assert.equal(nombreUnidad("AUTO", "3"), "UNIDAD 3");
        assert.equal(nombreUnidad("MAT", "3"), "MAT U-3");
        assert.equal(nombreUnidad("MAT", "DESTACAMENTO"), "MAT DESTACAMENTO");
    });
});

describe("nombreParaMostrar (header)", () => {
    test("normal: nombre y apellido del usuario logueado", () => {
        assert.equal(nombreParaMostrar({ usuario: "lopez", nombre: "Juan", apellido: "Lopez" }), "Juan Lopez");
    });

    test("limite: sin espacios de mas y con un solo dato", () => {
        assert.equal(nombreParaMostrar({ usuario: "lopez", nombre: " Juan ", apellido: "" }), "Juan");
    });

    test("limite: sin nombre ni apellido muestra el nombre de usuario", () => {
        assert.equal(nombreParaMostrar({ usuario: "lopez" }), "lopez");
    });

    test("error: null o undefined no rompen", () => {
        assert.equal(nombreParaMostrar(null), "");
        assert.equal(nombreParaMostrar(undefined), "");
    });
});

describe("buscarUnidadEnApi (boton de la grilla -> unidad de la base)", () => {
    const UNIDADES = [
        { id: 1, sector: "AUTO", nombre: "U-1" },
        { id: 7, sector: "AUTO", nombre: "U-10" },
        { id: 20, sector: "MAT", nombre: "MAT U-2" },
        { id: 30, sector: "MAT", nombre: "CENTRAL" }
    ];

    test("normal: encuentra la unidad por sector y clave", () => {
        assert.equal(buscarUnidadEnApi(UNIDADES, "AUTO", "1").id, 1);
        assert.equal(buscarUnidadEnApi(UNIDADES, "MAT", 2).id, 20);
        assert.equal(buscarUnidadEnApi(UNIDADES, "MAT", "CENTRAL").id, 30);
    });

    test("limite: U-1 no confunde con U-10, ni AUTO 2 con MAT U-2", () => {
        assert.equal(buscarUnidadEnApi(UNIDADES, "AUTO", "10").id, 7);
        assert.equal(buscarUnidadEnApi(UNIDADES, "AUTO", "2"), null);
    });

    test("error: unidad inexistente o lista vacia -> null", () => {
        assert.equal(buscarUnidadEnApi(UNIDADES, "MAT", "99"), null);
        assert.equal(buscarUnidadEnApi(null, "AUTO", "1"), null);
    });

    test("nombreEnBase es el texto del boton de la grilla", () => {
        assert.equal(nombreEnBase("AUTO", 3), etiquetaBoton(3, "U-"));
        assert.equal(nombreEnBase("MAT", 3), etiquetaBoton(3, "MAT U-"));
        assert.equal(nombreEnBase("MAT", "DESTACAMENTO"), "DESTACAMENTO");
    });
});

describe("armarControl (lo cargado en pantalla -> POST /api/controles)", () => {
    const AUTO = { id: 1, sector: "AUTO" };
    const MAT = { id: 2, sector: "MAT" };
    const ITEMS = [
        { id: 10, categoria: "DIARIO", descripcion: "Frenos", tipo: null },
        { id: 11, categoria: "MOTOR", descripcion: "Nivel de combustible", tipo: "combustible" },
        { id: 12, categoria: "EXTINTOR", descripcion: "Numero de cilindro", tipo: "escritura" }
    ];
    const completas = (extra = {}) => ({
        10: { estado: "bien", observacion: "" },
        11: { valor: "3/4" },
        12: { valor: " CIL-1 " },
        ...extra
    });

    test("normal: AUTO con todo cargado arma el cuerpo con km y combustible", () => {
        assert.deepEqual(armarControl(AUTO, ITEMS, completas(), "15230"), {
            cuerpo: {
                unidad_id: 1,
                km: 15230,
                combustible: "3/4",
                resultados: [
                    { item_id: 10, estado: "bien" },
                    { item_id: 11, valor: "3/4" },
                    { item_id: 12, valor: "CIL-1" }
                ]
            }
        });
    });

    test("normal: MAT no lleva km aunque el campo tenga algo", () => {
        const { cuerpo } = armarControl(MAT, ITEMS, completas(), "123");
        assert.equal(cuerpo.km, undefined);
        assert.equal(cuerpo.combustible, undefined);
    });

    test("normal: mal con observacion se manda recortada", () => {
        const { cuerpo } = armarControl(MAT, ITEMS, completas({ 10: { estado: "mal", observacion: "  Flojo " } }));
        assert.deepEqual(cuerpo.resultados[0], { item_id: 10, estado: "mal", observacion: "Flojo" });
    });

    test("limite: escritura vacia se manda sin valor; km 0 es valido", () => {
        const { cuerpo } = armarControl(AUTO, ITEMS, completas({ 12: { valor: "   " } }), "0");
        assert.deepEqual(cuerpo.resultados[2], { item_id: 12 });
        assert.equal(cuerpo.km, 0);
    });

    test("error: item sin marcar, mal sin detalle o combustible sin nivel", () => {
        assert.match(armarControl(MAT, ITEMS, completas({ 10: {} })).error, /Falta marcar "Frenos"/);
        assert.match(armarControl(MAT, ITEMS, completas({ 10: { estado: "mal", observacion: " " } })).error, /detallá/);
        assert.match(armarControl(MAT, ITEMS, completas({ 11: { valor: "" } })).error, /nivel/);
    });

    test("error: AUTO sin km o con km que no es un numero entero", () => {
        for (const km of ["", "  ", "12.5", "-3", "abc", undefined]) {
            assert.match(armarControl(AUTO, ITEMS, completas(), km).error, /kilometraje/, `km ${km}`);
        }
    });

    test("error: sin respuestas no rompe y avisa el primer item", () => {
        assert.match(armarControl(MAT, ITEMS, undefined).error, /Frenos/);
    });
});
