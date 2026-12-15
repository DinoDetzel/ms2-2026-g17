const { test, describe } = require("node:test");
const assert = require("node:assert/strict");

const {
    aTextoFecha,
    esTextoFecha,
    sumarDias,
    rangoRapido,
    validarRango,
    fechaLocal,
    formatearFecha,
    puedeResolver,
    agruparPendientes,
    haceCuanto,
    textoRacha,
    nombrePersona,
    unirConItems,
    agruparPorCategoria
} = require("../public/js/historial/filtros.js");

// Las fechas se arman con new Date(anio, mes, dia, ...) en hora local,
// asi los tests dan lo mismo en cualquier zona horaria (la PC de cada uno o el CI).
const hoy = new Date(2026, 11, 8, 10, 0); // 08/12/2026 10:00

describe("aTextoFecha y sumarDias", () => {
    test("normal: formatea con ceros a la izquierda", () => {
        assert.equal(aTextoFecha(new Date(2026, 0, 5)), "2026-01-05");
    });

    test("limite: sumar dias cruza el fin de mes y de anio", () => {
        assert.equal(sumarDias("2026-12-31", 1), "2027-01-01");
        assert.equal(sumarDias("2026-03-01", -1), "2026-02-28");
    });
});

describe("esTextoFecha", () => {
    test("normal: acepta AAAA-MM-DD", () => {
        assert.equal(esTextoFecha("2026-12-08"), true);
    });

    test("limite: 29 de febrero solo en anio bisiesto", () => {
        assert.equal(esTextoFecha("2028-02-29"), true);
        assert.equal(esTextoFecha("2026-02-29"), false);
    });

    test("error: rechaza otros formatos y dias que no existen", () => {
        for (const texto of ["08/12/2026", "2026-12-8", "2026-13-01", "2026-02-30", "", null]) {
            assert.equal(esTextoFecha(texto), false, `deberia rechazar ${texto}`);
        }
    });
});

describe("rangoRapido", () => {
    test("normal: ultimos 7 dias incluye hoy y los 6 anteriores", () => {
        assert.deepEqual(rangoRapido("7dias", hoy), { desde: "2026-12-02", hasta: "2026-12-08" });
    });

    test("normal: ultimos 30 dias cruza el mes", () => {
        assert.deepEqual(rangoRapido("30dias", hoy), { desde: "2026-11-09", hasta: "2026-12-08" });
    });

    test("limite: hoy es un rango de un solo dia", () => {
        assert.deepEqual(rangoRapido("hoy", hoy), { desde: "2026-12-08", hasta: "2026-12-08" });
    });

    test("limite: ultimos 7 dias a principio de anio cruza al anio anterior", () => {
        assert.deepEqual(rangoRapido("7dias", new Date(2027, 0, 3)), { desde: "2026-12-28", hasta: "2027-01-03" });
    });

    test("normal: todo deja las fechas vacias (sin filtro)", () => {
        assert.deepEqual(rangoRapido("todo", hoy), { desde: "", hasta: "" });
    });

    test("error: opcion desconocida devuelve null", () => {
        assert.equal(rangoRapido("ayer", hoy), null);
    });
});

describe("validarRango", () => {
    test("normal: rango correcto o sin fechas no da error", () => {
        assert.equal(validarRango({ desde: "2026-12-01", hasta: "2026-12-08" }), null);
        assert.equal(validarRango({ desde: "", hasta: "" }), null);
        assert.equal(validarRango({ desde: "2026-12-01", hasta: "" }), null);
    });

    test("limite: desde igual a hasta es valido", () => {
        assert.equal(validarRango({ desde: "2026-12-08", hasta: "2026-12-08" }), null);
    });

    test("error: desde posterior a hasta", () => {
        assert.match(validarRango({ desde: "2026-12-09", hasta: "2026-12-08" }), /posterior/);
    });

    test("error: fecha invalida", () => {
        assert.match(validarRango({ desde: "2026-02-30", hasta: "" }), /desde/);
        assert.match(validarRango({ desde: "", hasta: "mañana" }), /hasta/);
    });
});

describe("fechaLocal y formatearFecha", () => {
    const iso = new Date(2026, 11, 8, 14, 5).toISOString();

    test("normal: muestra dia/mes/anio hora:minutos en hora local", () => {
        assert.equal(formatearFecha(iso), "08/12/2026 14:05");
        assert.equal(fechaLocal(iso), "2026-12-08");
    });

    test("limite: un control a las 23:59 local sigue siendo de ese dia", () => {
        // En UTC ya es el dia siguiente: el filtro de "hoy" tiene que usar la fecha local
        const tarde = new Date(2026, 11, 8, 23, 59).toISOString();
        assert.equal(fechaLocal(tarde), "2026-12-08");
    });

    test("error: fecha invalida", () => {
        assert.equal(formatearFecha("no es fecha"), "-");
        assert.equal(formatearFecha(undefined), "-");
        assert.equal(fechaLocal("no es fecha"), null);
    });
});

describe("puedeResolver", () => {
    test("encargado y admin pueden resolver, bombero no", () => {
        assert.equal(puedeResolver("encargado"), true);
        assert.equal(puedeResolver("admin"), true);
        assert.equal(puedeResolver("bombero"), false);
    });

    test("error: sin rol o rol desconocido no puede", () => {
        assert.equal(puedeResolver(undefined), false);
        assert.equal(puedeResolver("ADMIN"), false);
    });
});

describe("agruparPendientes", () => {
    const unidades = [
        { id: 1, sector: "AUTO", nombre: "UNIDAD 1" },
        { id: 2, sector: "AUTO", nombre: "UNIDAD 2" },
        { id: 3, sector: "MAT", nombre: "MAT U-2" }
    ];

    test("normal: agrupa por unidad respetando el orden de la API (prioritarios primero)", () => {
        // La API ya ordena: el prioritario de la unidad 3 viene primero
        const pendientes = [
            { id: 10, unidad_id: 3, prioritario: true },
            { id: 11, unidad_id: 1, prioritario: false },
            { id: 12, unidad_id: 3, prioritario: false }
        ];
        const grupos = agruparPendientes(pendientes, unidades);

        assert.deepEqual(grupos.map(g => g.unidad.id), [3, 1]);
        assert.equal(grupos[0].unidad.nombre, "MAT U-2");
        assert.deepEqual(grupos[0].pendientes.map(p => p.id), [10, 12]);
    });

    test("limite: sin pendientes no hay grupos", () => {
        assert.deepEqual(agruparPendientes([], unidades), []);
    });

    test("error: un pendiente de una unidad que no esta en la lista no se pierde", () => {
        const grupos = agruparPendientes([{ id: 20, unidad_id: 99 }], unidades);

        assert.equal(grupos.length, 1);
        assert.equal(grupos[0].unidad.nombre, "Unidad 99");
    });
});

describe("haceCuanto", () => {
    const aIso = (mes, dia, hora) => new Date(2026, mes, dia, hora, 0).toISOString();

    test("normal: cuenta dias de calendario", () => {
        assert.equal(haceCuanto(aIso(11, 5, 10), hoy), "hace 3 dias");
    });

    test("limite: hoy, ayer y cruce de mes", () => {
        assert.equal(haceCuanto(aIso(11, 8, 7), hoy), "hoy");
        // Ayer a las 23:59 es "ayer" aunque haya pasado menos de un dia completo
        assert.equal(haceCuanto(new Date(2026, 11, 7, 23, 59).toISOString(), hoy), "ayer");
        assert.equal(haceCuanto(aIso(10, 28, 12), hoy), "hace 10 dias");
    });

    test("error: sin fecha es nunca; fecha invalida no rompe", () => {
        assert.equal(haceCuanto(null, hoy), "nunca");
        assert.equal(haceCuanto("no es fecha", hoy), "-");
    });
});

describe("textoRacha", () => {
    test("normal: explica cuantos controles seguidos fallo", () => {
        assert.equal(textoRacha(3), "Mal en 3 controles seguidos");
    });

    test("limite: con racha 2 ya se avisa; con 1 es una falla nueva", () => {
        assert.equal(textoRacha(2), "Mal en 2 controles seguidos");
        assert.equal(textoRacha(1), null);
    });

    test("error: sin racha no muestra nada", () => {
        assert.equal(textoRacha(undefined), null);
        assert.equal(textoRacha("3"), null);
    });
});

describe("nombrePersona", () => {
    test("normal: nombre y apellido", () => {
        assert.equal(nombrePersona({ id: 2, nombre: "Ana", apellido: "Paz" }), "Ana Paz");
    });

    test("error: sin persona (pendiente sin resolver) muestra un guion", () => {
        assert.equal(nombrePersona(null), "-");
        assert.equal(nombrePersona({}), "-");
    });
});

describe("unirConItems y agruparPorCategoria", () => {
    const items = [
        { id: 1, categoria: "DIARIO", descripcion: "Puesta en marcha" },
        { id: 2, categoria: "DIARIO", descripcion: "Cubiertas" },
        { id: 3, categoria: "MOTOR", descripcion: "Nivel de aceite" }
    ];
    const resultados = [
        { id: 100, item_id: 1, estado: "bien" },
        { id: 101, item_id: 3, estado: "mal", observacion: "Bajo" },
        { id: 102, item_id: 2, estado: "bien" }
    ];

    test("normal: agrega la descripcion y la categoria de cada item", () => {
        const filas = unirConItems(resultados, items);

        assert.equal(filas[1].descripcion, "Nivel de aceite");
        assert.equal(filas[1].observacion, "Bajo");
        assert.equal(filas[1].categoria, "MOTOR");
    });

    test("normal: agrupa por categoria respetando el orden de aparicion", () => {
        const grupos = agruparPorCategoria(unirConItems(resultados, items));

        assert.deepEqual(grupos.map(g => g.categoria), ["DIARIO", "MOTOR"]);
        assert.deepEqual(grupos[0].filas.map(f => f.item_id), [1, 2]);
    });

    test("error: un item que no existe se muestra igual con un texto generico", () => {
        const [fila] = unirConItems([{ id: 1, item_id: 999, estado: "bien" }], items);
        assert.equal(fila.descripcion, "Item 999");
    });
});
