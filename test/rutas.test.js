const { test, describe, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");

const { crearApp } = require("../src/app");
const { crearRepoEnMemoria } = require("./dobles/repoEnMemoria");
const { crearAuthFalso } = require("./dobles/authFalso");

// Cada test arranca con una app y una "base" nuevas: no dependen entre si.
let app;
let repo;
let tokens;

beforeEach(() => {
    repo = crearRepoEnMemoria();
    app = crearApp({ repo, auth: crearAuthFalso(repo) });
    tokens = {};
    for (const rol of ["bombero", "encargado", "admin"]) {
        const u = repo.crearUsuario({ usuario: rol, nombre: "N", apellido: "A", password: "secreta123", rol });
        tokens[rol] = `Bearer token-${u.id}`;
    }
});

function controlAuto(extra = {}) {
    return {
        unidad_id: 1,
        km: 1000,
        combustible: "3/4",
        resultados: [
            { item_id: 10, estado: "bien" },
            { item_id: 11, estado: "mal", observacion: "Freno de mano flojo" }
        ],
        ...extra
    };
}

const enviarControl = (cuerpo, token = tokens.bombero) =>
    request(app).post("/api/controles").set("Authorization", token).send(cuerpo);

describe("Login", () => {
    test("usuario y contrasena correctos -> 200 con token", async () => {
        const res = await request(app).post("/api/auth/login").send({ usuario: "bombero", password: "secreta123" });
        assert.equal(res.status, 200);
        assert.ok(res.body.token);
    });

    test("contrasena incorrecta y usuario inexistente -> 401 con el MISMO mensaje", async () => {
        const mal = await request(app).post("/api/auth/login").send({ usuario: "bombero", password: "otra-clave" });
        const noExiste = await request(app).post("/api/auth/login").send({ usuario: "nadie", password: "secreta123" });
        assert.equal(mal.status, 401);
        assert.equal(noExiste.status, 401);
        assert.equal(mal.body.message, noExiste.body.message);
    });

    test("sin usuario o contrasena -> 400", async () => {
        const res = await request(app).post("/api/auth/login").send({ usuario: "bombero" });
        assert.equal(res.status, 400);
    });

    test("GET /api/auth/yo devuelve el usuario y rol del token, sin la contrasena", async () => {
        const res = await request(app).get("/api/auth/yo").set("Authorization", tokens.encargado);
        assert.equal(res.status, 200);
        assert.equal(res.body.rol, "encargado");
        assert.equal(res.body.password_hash, undefined);
    });
});

describe("Rutas protegidas", () => {
    test("sin token -> 401", async () => {
        const res = await request(app).get("/api/unidades");
        assert.equal(res.status, 401);
    });

    test("token inventado -> 401", async () => {
        const res = await request(app).get("/api/unidades").set("Authorization", "Bearer cualquier-cosa");
        assert.equal(res.status, 401);
    });

    test("/api/health sigue sin pedir token", async () => {
        const res = await request(app).get("/api/health");
        assert.equal(res.status, 200);
    });
});

describe("Unidades", () => {
    test("lista todas y filtra por sector", async () => {
        const todas = await request(app).get("/api/unidades").set("Authorization", tokens.bombero);
        const auto = await request(app).get("/api/unidades?sector=AUTO").set("Authorization", tokens.bombero);
        assert.equal(todas.body.length, 2);
        assert.deepEqual(auto.body.map(u => u.nombre), ["U-1"]);
    });

    test("sector invalido -> 400", async () => {
        const res = await request(app).get("/api/unidades?sector=OTRO").set("Authorization", tokens.bombero);
        assert.equal(res.status, 400);
    });

    test("items de una unidad", async () => {
        const res = await request(app).get("/api/unidades/1/items").set("Authorization", tokens.bombero);
        assert.equal(res.status, 200);
        assert.equal(res.body.length, 2);
    });

    test("items de una unidad que no existe -> 404; id con texto -> 400", async () => {
        const noExiste = await request(app).get("/api/unidades/999/items").set("Authorization", tokens.bombero);
        const texto = await request(app).get("/api/unidades/abc/items").set("Authorization", tokens.bombero);
        assert.equal(noExiste.status, 404);
        assert.equal(texto.status, 400);
    });
});

describe("Guardar control", () => {
    test("normal: control valido -> 201 y queda guardado", async () => {
        const res = await enviarControl(controlAuto());
        assert.equal(res.status, 201);
        assert.equal(res.body.km, 1000);
        assert.equal(res.body.resultados.length, 2);
    });

    test("se guarda con el usuario del token, no con el que manda la pantalla", async () => {
        const res = await enviarControl(controlAuto({ usuario_id: 999, usuario: "otro" }));
        assert.equal(res.status, 201);
        const bombero = repo.buscarUsuario("bombero");
        assert.equal(res.body.usuario_id, bombero.id);
    });

    test("la fecha la pone el servidor aunque la pantalla mande otra", async () => {
        const res = await enviarControl(controlAuto({ fecha: "2020-01-01" }));
        assert.equal(res.body.fecha.slice(0, 10), new Date().toISOString().slice(0, 10));
    });

    test("limite: km igual al del ultimo control se acepta", async () => {
        await enviarControl(controlAuto({ km: 1000 }));
        const res = await enviarControl(controlAuto({ km: 1000 }));
        assert.equal(res.status, 201);
    });

    test("error: km menor al del ultimo control -> 400 y no se guarda", async () => {
        await enviarControl(controlAuto({ km: 1000 }));
        const res = await enviarControl(controlAuto({ km: 999 }));
        assert.equal(res.status, 400);
        assert.match(res.body.message, /menor/);
        assert.equal(repo._datos.controles.length, 1);
    });

    test("el km de otra unidad no cuenta", async () => {
        repo._datos.unidades.push({ id: 3, sector: "AUTO", nombre: "U-2" });
        repo._datos.items.push({ id: 30, unidad_id: 3, categoria: "DIARIO", descripcion: "X", tipo: null, cantidad: "-" });
        await enviarControl(controlAuto({ km: 50000 }));
        const res = await enviarControl({ unidad_id: 3, km: 100, resultados: [{ item_id: 30, estado: "bien" }] });
        assert.equal(res.status, 201);
    });

    test("km negativo o en texto -> 400", async () => {
        assert.equal((await enviarControl(controlAuto({ km: -5 }))).status, 400);
        assert.equal((await enviarControl(controlAuto({ km: "mil" }))).status, 400);
    });

    test("estado distinto de bien o mal -> 400", async () => {
        const res = await enviarControl(controlAuto({
            resultados: [{ item_id: 10, estado: "regular" }, { item_id: 11, estado: "bien" }]
        }));
        assert.equal(res.status, 400);
    });

    test("item marcado mal sin observacion -> 400", async () => {
        const res = await enviarControl(controlAuto({
            resultados: [{ item_id: 10, estado: "bien" }, { item_id: 11, estado: "mal" }]
        }));
        assert.equal(res.status, 400);
        assert.match(res.body.message, /observacion/);
    });

    test("unidad que no existe -> 404", async () => {
        const res = await enviarControl(controlAuto({ unidad_id: 999 }));
        assert.equal(res.status, 404);
    });

    test("sin unidad_id -> 400", async () => {
        const res = await enviarControl(controlAuto({ unidad_id: undefined }));
        assert.equal(res.status, 400);
    });

    test("JSON mal formado -> 400", async () => {
        const res = await request(app).post("/api/controles")
            .set("Authorization", tokens.bombero)
            .set("Content-Type", "application/json")
            .send("{ esto no es json");
        assert.equal(res.status, 400);
    });

    test("unidad de materiales: se guarda sin km", async () => {
        const res = await enviarControl({ unidad_id: 2, resultados: [{ item_id: 20, estado: "bien" }] });
        assert.equal(res.status, 201);
        assert.equal(res.body.km, null);
    });

    describe("items de combustible y escritura", () => {
        beforeEach(() => {
            repo._datos.items.push(
                { id: 21, unidad_id: 2, categoria: "GENERADOR", descripcion: "Nivel de combustible", tipo: "combustible", cantidad: "-" },
                { id: 22, unidad_id: 2, categoria: "EXTINTOR", descripcion: "Numero de cilindro", tipo: "escritura", cantidad: "-" }
            );
        });

        test("normal: se guardan con valor y estado null, y no generan pendientes", async () => {
            const res = await enviarControl({
                unidad_id: 2,
                resultados: [
                    { item_id: 20, estado: "bien" },
                    { item_id: 21, valor: "1/4" },
                    { item_id: 22, valor: "  CIL-4455  " }
                ]
            });
            assert.equal(res.status, 201);
            const porItem = id => res.body.resultados.find(r => r.item_id === id);
            assert.deepEqual([porItem(21).estado, porItem(21).valor], [null, "1/4"]);
            assert.equal(porItem(22).valor, "CIL-4455");
            assert.equal(porItem(20).valor, null);
            const pendientes = await request(app).get("/api/pendientes").set("Authorization", tokens.bombero);
            assert.deepEqual(pendientes.body, []);
        });

        test("limite: escritura vacia se guarda como null", async () => {
            const res = await enviarControl({
                unidad_id: 2,
                resultados: [{ item_id: 20, estado: "bien" }, { item_id: 21, valor: "LLENO" }, { item_id: 22, valor: "   " }]
            });
            assert.equal(res.status, 201);
            assert.equal(res.body.resultados.find(r => r.item_id === 22).valor, null);
        });

        test("error: combustible sin nivel -> 400 y no se guarda", async () => {
            const res = await enviarControl({
                unidad_id: 2,
                resultados: [{ item_id: 20, estado: "bien" }, { item_id: 21, estado: "bien" }, { item_id: 22 }]
            });
            assert.equal(res.status, 400);
            assert.match(res.body.message, /no se marca bien o mal/);
            assert.equal(repo._datos.controles.length, 0);
        });
    });
});

describe("Historial de controles", () => {
    test("lo que guardo lo encuentro filtrando por unidad", async () => {
        await enviarControl(controlAuto());
        await enviarControl({ unidad_id: 2, resultados: [{ item_id: 20, estado: "bien" }] });

        const res = await request(app).get("/api/controles?unidad=1").set("Authorization", tokens.bombero);
        assert.equal(res.status, 200);
        assert.equal(res.body.length, 1);
        assert.equal(res.body[0].unidad_id, 1);
    });

    test("filtro con desde y hasta iguales a hoy incluye el control de hoy (limite)", async () => {
        await enviarControl(controlAuto());
        const hoy = new Date().toISOString().slice(0, 10);
        const res = await request(app).get(`/api/controles?desde=${hoy}&hasta=${hoy}`).set("Authorization", tokens.bombero);
        assert.equal(res.body.length, 1);
    });

    test("desde posterior a hasta -> 400", async () => {
        const res = await request(app).get("/api/controles?desde=2026-12-10&hasta=2026-12-01").set("Authorization", tokens.bombero);
        assert.equal(res.status, 400);
    });

    test("fecha invalida -> 400", async () => {
        const res = await request(app).get("/api/controles?desde=2026-13-45").set("Authorization", tokens.bombero);
        assert.equal(res.status, 400);
    });

    test("filtro por unidad que no existe -> 404", async () => {
        const res = await request(app).get("/api/controles?unidad=999").set("Authorization", tokens.bombero);
        assert.equal(res.status, 404);
    });

    test("detalle de un control con sus resultados; inexistente -> 404", async () => {
        const creado = await enviarControl(controlAuto());
        const res = await request(app).get(`/api/controles/${creado.body.id}`).set("Authorization", tokens.bombero);
        const noExiste = await request(app).get("/api/controles/999").set("Authorization", tokens.bombero);
        assert.equal(res.status, 200);
        assert.equal(res.body.resultados.length, 2);
        assert.equal(noExiste.status, 404);
    });
});

describe("Pendientes", () => {
    async function crearPendiente() {
        await enviarControl(controlAuto());
        const res = await request(app).get("/api/pendientes").set("Authorization", tokens.bombero);
        return res.body[0];
    }

    test("un item marcado mal aparece en pendientes (solo ese)", async () => {
        const pendiente = await crearPendiente();
        assert.equal(pendiente.item_id, 11);
        assert.equal(pendiente.observacion, "Freno de mano flojo");
    });

    test("un bombero NO puede resolver un pendiente -> 403", async () => {
        const pendiente = await crearPendiente();
        const res = await request(app).patch(`/api/pendientes/${pendiente.id}`).set("Authorization", tokens.bombero);
        assert.equal(res.status, 403);
    });

    test("un encargado lo resuelve -> 200 y desaparece de pendientes", async () => {
        const pendiente = await crearPendiente();
        const res = await request(app).patch(`/api/pendientes/${pendiente.id}`).set("Authorization", tokens.encargado);
        assert.equal(res.status, 200);
        assert.equal(res.body.resuelto, true);
        assert.equal(res.body.resuelto_por, repo.buscarUsuario("encargado").id);

        const despues = await request(app).get("/api/pendientes").set("Authorization", tokens.bombero);
        assert.equal(despues.body.length, 0);
    });

    test("resolver dos veces el mismo -> 409", async () => {
        const pendiente = await crearPendiente();
        await request(app).patch(`/api/pendientes/${pendiente.id}`).set("Authorization", tokens.admin);
        const res = await request(app).patch(`/api/pendientes/${pendiente.id}`).set("Authorization", tokens.admin);
        assert.equal(res.status, 409);
    });

    test("un item marcado bien no es un pendiente -> 404", async () => {
        await enviarControl(controlAuto());
        const bien = repo._datos.resultados.find(r => r.estado === "bien");
        const res = await request(app).patch(`/api/pendientes/${bien.id}`).set("Authorization", tokens.encargado);
        assert.equal(res.status, 404);
    });

    test("filtrar pendientes por unidad", async () => {
        await crearPendiente();
        const otra = await request(app).get("/api/pendientes?unidad=2").set("Authorization", tokens.bombero);
        assert.equal(otra.body.length, 0);
    });
});

describe("Usuarios (solo admin)", () => {
    const nuevo = { usuario: "jperez", nombre: "Juan", apellido: "Perez", password: "12345678", rol: "bombero" };

    test("bombero y encargado no pueden ver usuarios -> 403", async () => {
        for (const rol of ["bombero", "encargado"]) {
            const res = await request(app).get("/api/usuarios").set("Authorization", tokens[rol]);
            assert.equal(res.status, 403);
        }
    });

    test("admin lista usuarios sin el hash de la contrasena", async () => {
        const res = await request(app).get("/api/usuarios").set("Authorization", tokens.admin);
        assert.equal(res.status, 200);
        assert.equal(res.body.length, 3);
        assert.ok(res.body.every(u => u.password_hash === undefined));
    });

    test("admin crea un usuario -> 201 y puede hacer login", async () => {
        const res = await request(app).post("/api/usuarios").set("Authorization", tokens.admin).send(nuevo);
        assert.equal(res.status, 201);
        assert.equal(res.body.password_hash, undefined);

        const login = await request(app).post("/api/auth/login").send({ usuario: "jperez", password: "12345678" });
        assert.equal(login.status, 200);
    });

    test("usuario repetido -> 400", async () => {
        await request(app).post("/api/usuarios").set("Authorization", tokens.admin).send(nuevo);
        const res = await request(app).post("/api/usuarios").set("Authorization", tokens.admin).send(nuevo);
        assert.equal(res.status, 400);
    });

    test("rol invalido -> 400; contrasena de 7 caracteres -> 400", async () => {
        const rol = await request(app).post("/api/usuarios").set("Authorization", tokens.admin).send({ ...nuevo, rol: "jefe" });
        const corta = await request(app).post("/api/usuarios").set("Authorization", tokens.admin).send({ ...nuevo, password: "1234567" });
        assert.equal(rol.status, 400);
        assert.equal(corta.status, 400);
    });

    test("un bombero no puede crear usuarios -> 403", async () => {
        const res = await request(app).post("/api/usuarios").set("Authorization", tokens.bombero).send(nuevo);
        assert.equal(res.status, 403);
    });

    test("admin cambia el rol de otro usuario", async () => {
        const bombero = repo.buscarUsuario("bombero");
        const res = await request(app).patch(`/api/usuarios/${bombero.id}`).set("Authorization", tokens.admin).send({ rol: "encargado" });
        assert.equal(res.status, 200);
        assert.equal(res.body.rol, "encargado");
    });

    test("usuario dado de baja ya no puede entrar ni usar su token", async () => {
        const bombero = repo.buscarUsuario("bombero");
        await request(app).patch(`/api/usuarios/${bombero.id}`).set("Authorization", tokens.admin).send({ activo: false });

        const login = await request(app).post("/api/auth/login").send({ usuario: "bombero", password: "secreta123" });
        const conToken = await request(app).get("/api/unidades").set("Authorization", tokens.bombero);
        assert.equal(login.status, 401);
        assert.equal(conToken.status, 401);
    });

    test("el admin no se puede dar de baja a si mismo -> 400", async () => {
        const admin = repo.buscarUsuario("admin");
        const res = await request(app).patch(`/api/usuarios/${admin.id}`).set("Authorization", tokens.admin).send({ activo: false });
        assert.equal(res.status, 400);
        assert.equal(repo.buscarUsuario("admin").activo, true);
    });

    test("el admin no se puede sacar el rol a si mismo -> 400", async () => {
        const admin = repo.buscarUsuario("admin");
        const res = await request(app).patch(`/api/usuarios/${admin.id}`).set("Authorization", tokens.admin).send({ rol: "bombero" });
        assert.equal(res.status, 400);
    });

    test("cambiar un usuario que no existe -> 404", async () => {
        const res = await request(app).patch("/api/usuarios/999").set("Authorization", tokens.admin).send({ rol: "bombero" });
        assert.equal(res.status, 404);
    });
});
