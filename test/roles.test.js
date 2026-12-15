const { test, describe } = require("node:test");
const assert = require("node:assert/strict");

const { ROLES, PERMISOS, puedeVer, puedeCambiarUsuario, armarNuevoUsuario } = require("../public/js/roles.js");

describe("puedeVer(rol, opcion)", () => {
    test("normal: lo que ve cada rol", () => {
        const esperado = {
            control: [true, true, true],
            historial: [true, true, true],
            pendientes: [true, true, true],
            resolver: [false, true, true],
            usuarios: [false, false, true]
        };
        for (const [opcion, valores] of Object.entries(esperado)) {
            assert.deepEqual(ROLES.map(rol => puedeVer(rol, opcion)), valores, opcion);
        }
    });

    test("limite: todas las opciones de PERMISOS estan cubiertas por el test anterior", () => {
        assert.deepEqual(Object.keys(PERMISOS).sort(), ["control", "historial", "pendientes", "resolver", "usuarios"]);
    });

    test("limite: el rol tiene que coincidir exacto (no se normalizan mayusculas)", () => {
        assert.equal(puedeVer("ADMIN", "usuarios"), false);
        assert.equal(puedeVer(" admin", "usuarios"), false);
    });

    test("error: sin rol o con un rol desconocido no se ve nada", () => {
        for (const rol of [undefined, null, "", "jefe"]) {
            assert.equal(puedeVer(rol, "control"), false, String(rol));
        }
    });

    test("error: una opcion desconocida no la ve nadie", () => {
        for (const opcion of ["borrarTodo", undefined, "toString", "constructor"]) {
            assert.equal(puedeVer("admin", opcion), false, String(opcion));
        }
    });
});

describe("puedeCambiarUsuario(usuario, yo)", () => {
    test("normal: un admin puede cambiar a otro usuario", () => {
        assert.equal(puedeCambiarUsuario({ id: 2 }, { id: 1 }), true);
    });

    test("limite: sobre si mismo no (la API tampoco lo deja)", () => {
        assert.equal(puedeCambiarUsuario({ id: 1 }, { id: 1 }), false);
    });

    test("error: sin datos no se puede", () => {
        assert.equal(puedeCambiarUsuario(null, { id: 1 }), false);
        assert.equal(puedeCambiarUsuario({ id: 2 }, null), false);
    });
});

describe("armarNuevoUsuario (formulario -> POST /api/usuarios)", () => {
    const VALIDO = { usuario: "jperez", nombre: "Juan", apellido: "Perez", password: "clave-larga", rol: "bombero" };

    test("normal: arma el cuerpo con los textos recortados", () => {
        const { cuerpo, error } = armarNuevoUsuario({ ...VALIDO, usuario: "  jperez ", nombre: " Juan " });

        assert.equal(error, undefined);
        assert.deepEqual(cuerpo, VALIDO);
    });

    test("limite: la contrasena de exactamente 8 caracteres se acepta y la de 7 no", () => {
        assert.ok(armarNuevoUsuario({ ...VALIDO, password: "12345678" }).cuerpo);
        assert.match(armarNuevoUsuario({ ...VALIDO, password: "1234567" }).error, /al menos 8/);
    });

    test("limite: la contrasena no se recorta (los espacios cuentan)", () => {
        const { cuerpo } = armarNuevoUsuario({ ...VALIDO, password: " clave larga " });

        assert.equal(cuerpo.password, " clave larga ");
    });

    test("error: campos obligatorios vacios o con solo espacios", () => {
        for (const campo of ["usuario", "nombre", "apellido"]) {
            assert.ok(armarNuevoUsuario({ ...VALIDO, [campo]: "   " }).error, campo);
            assert.ok(armarNuevoUsuario({ ...VALIDO, [campo]: undefined }).error, campo);
        }
    });

    test("error: un rol que no existe", () => {
        assert.match(armarNuevoUsuario({ ...VALIDO, rol: "jefe" }).error, /rol/);
        assert.match(armarNuevoUsuario({ ...VALIDO, rol: "" }).error, /rol/);
    });

    test("error: sin datos no se rompe", () => {
        assert.ok(armarNuevoUsuario(undefined).error);
    });
});
