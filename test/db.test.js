// Tests de lo que el contrato no cubre: la carga de unidades desde data.js,
// el admin inicial, detalles del auth real (tokens ajenos o vencidos) y un
// recorrido completo de la API con la base SQLite real.

const { test, describe, beforeEach, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const jwt = require("jsonwebtoken");
const Database = require("better-sqlite3");
const request = require("supertest");

const { CONTROLES } = require("../public/js/data");
const { crearRepo } = require("../src/db");
const { nombreDeUnidad, itemDeChecklist } = require("../src/db/semilla");
const { crearAdminInicial } = require("../src/db/crearAdmin");
const { crearAuth } = require("../src/auth");
const { crearApp } = require("../src/app");
const { rutaDb, leerSecreto, RUTA_DB_POR_DEFECTO } = require("../src/config");

const SECRETO = "secreto-de-prueba";
const repoNuevo = () => crearRepo(":memory:", { rondasHash: 4 });

describe("Carga de unidades desde public/js/data.js", () => {
    test("se cargan todas las unidades de CONTROLES, con todos sus items y en el mismo orden", () => {
        const repo = repoNuevo();
        for (const sector of Object.keys(CONTROLES)) {
            const unidades = repo.listarUnidades({ sector });
            assert.equal(unidades.length, Object.keys(CONTROLES[sector]).length);
            for (const [clave, lista] of Object.entries(CONTROLES[sector])) {
                const unidad = unidades.find(u => u.nombre === nombreDeUnidad(sector, clave));
                assert.ok(unidad, `Falta la unidad ${sector} ${clave}`);
                const items = repo.listarItems(unidad.id);
                assert.deepEqual(items.map(i => i.descripcion), lista.map(c => c.item.trim()));
            }
        }
    });

    test("nombres de unidad: iguales al texto del boton de la grilla", () => {
        assert.equal(nombreDeUnidad("AUTO", "1"), "U-1");
        assert.equal(nombreDeUnidad("MAT", "2"), "MAT U-2");
        assert.equal(nombreDeUnidad("MAT", "CENTRAL"), "CENTRAL");
    });

    test("item: categoria sin espacios de mas y tipo vacio -> null", () => {
        assert.deepEqual(itemDeChecklist({ cat: "SECTOR BOMBA ", item: "Bichero", cant: "1" }), {
            categoria: "SECTOR BOMBA", descripcion: "Bichero", tipo: null, cantidad: "1"
        });
        assert.equal(itemDeChecklist({ cat: "A", item: "B", tipo: "combustible", cant: "-" }).tipo, "combustible");
    });

    test("sin cargarDatos la base arranca sin unidades", () => {
        assert.deepEqual(crearRepo(":memory:", { cargarDatos: false }).listarUnidades({}), []);
    });

    describe("con un archivo de base", () => {
        const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), "bomberos-db-"));
        after(() => fs.rmSync(carpeta, { recursive: true, force: true }));

        test("al reabrir la base no se duplican unidades y lo guardado sigue ahi", () => {
            const ruta = path.join(carpeta, "sub", "bomberos.db");
            const primera = crearRepo(ruta, { rondasHash: 4 });
            const cantidad = primera.listarUnidades({}).length;
            primera.crearUsuario({ usuario: "ana", nombre: "Ana", apellido: "Paz", password: "clave-segura-1", rol: "bombero" });
            primera.cerrar();

            const segunda = crearRepo(ruta, { rondasHash: 4 });
            assert.equal(segunda.listarUnidades({}).length, cantidad);
            assert.ok(segunda.buscarUsuario("ana"));
            segunda.cerrar();
        });

        test("migracion: una base sin resultados.valor se actualiza sin perder lo guardado", () => {
            const ruta = path.join(carpeta, "vieja.db");
            const repo = crearRepo(ruta, { rondasHash: 4 });
            const usuario = repo.crearUsuario({ usuario: "ana", nombre: "Ana", apellido: "Paz", password: "clave-segura-1", rol: "bombero" });
            const [unidad] = repo.listarUnidades({ sector: "MAT" });
            const [item] = repo.listarItems(unidad.id);
            repo.cerrar();

            // Se deja la tabla como estaba antes: estado NOT NULL y sin columna valor
            const db = new Database(ruta);
            db.exec(`
                DROP TABLE resultados;
                CREATE TABLE resultados (
                    id INTEGER PRIMARY KEY,
                    control_id INTEGER NOT NULL REFERENCES controles (id),
                    item_id INTEGER NOT NULL REFERENCES items (id),
                    estado TEXT NOT NULL CHECK (estado IN ('bien', 'mal')),
                    observacion TEXT,
                    resuelto INTEGER NOT NULL DEFAULT 0,
                    resuelto_por INTEGER REFERENCES usuarios (id)
                );
            `);
            db.prepare("INSERT INTO controles (unidad_id, usuario_id, fecha) VALUES (?, ?, ?)")
                .run(unidad.id, usuario.id, "2026-12-01T12:00:00.000Z");
            db.prepare("INSERT INTO resultados (control_id, item_id, estado, observacion) VALUES (1, ?, 'mal', 'Roto')")
                .run(item.id);
            db.close();

            const migrado = crearRepo(ruta, { rondasHash: 4 });
            const [pendiente] = migrado.listarPendientes({});
            assert.equal(pendiente.observacion, "Roto");
            assert.equal(pendiente.valor, null);
            const id = migrado.guardarControl({
                unidad_id: unidad.id, usuario_id: usuario.id, fecha: "2026-12-02T12:00:00.000Z",
                resultados: [{ item_id: item.id, valor: "dato escrito" }]
            });
            assert.equal(migrado.buscarControl(id).resultados[0].valor, "dato escrito");
            migrado.cerrar();
        });
    });
});

describe("Base: restricciones", () => {
    test("no se puede crear dos usuarios con el mismo nombre de usuario", () => {
        const repo = repoNuevo();
        const datos = { usuario: "ana", nombre: "Ana", apellido: "Paz", password: "clave-segura-1", rol: "bombero" };
        repo.crearUsuario(datos);
        assert.throws(() => repo.crearUsuario(datos), /UNIQUE/);
    });

    test("un control con un item inexistente no se guarda (ni el control ni nada)", () => {
        const repo = repoNuevo();
        const usuario = repo.crearUsuario({ usuario: "ana", nombre: "Ana", apellido: "Paz", password: "clave-segura-1", rol: "bombero" });
        const [unidad] = repo.listarUnidades({ sector: "MAT" });
        assert.throws(() => repo.guardarControl({
            unidad_id: unidad.id, usuario_id: usuario.id, fecha: "2026-12-05T12:00:00.000Z",
            resultados: [{ item_id: 999999, estado: "bien" }]
        }), /FOREIGN KEY/);
        assert.deepEqual(repo.buscarControles({}), []);
    });
});

describe("Admin inicial", () => {
    let repo;
    beforeEach(() => { repo = repoNuevo(); });

    test("crea un admin activo y no devuelve el hash", () => {
        const { creado, usuario, error } = crearAdminInicial(repo, { password: "clave-del-admin" });
        assert.equal(error, undefined);
        assert.equal(creado, true);
        assert.equal(usuario.usuario, "admin");
        assert.equal(usuario.rol, "admin");
        assert.equal(usuario.activo, true);
        assert.equal(usuario.password_hash, undefined);
    });

    test("sin contrasena o con una corta no lo crea", () => {
        assert.match(crearAdminInicial(repo, {}).error, /contrasena/);
        assert.match(crearAdminInicial(repo, { password: "corta" }).error, /contrasena/);
        assert.equal(repo.buscarUsuario("admin"), null);
    });

    test("si ya existe no lo pisa", () => {
        crearAdminInicial(repo, { password: "clave-del-admin" });
        const otra = crearAdminInicial(repo, { password: "otra-clave-larga" });
        assert.match(otra.error, /Ya existe/);
        assert.equal(repo.listarUsuarios().length, 1);
    });
});

describe("Auth real: tokens", () => {
    let repo;
    let auth;
    let usuario;

    beforeEach(() => {
        repo = repoNuevo();
        auth = crearAuth(repo, { secreto: SECRETO });
        usuario = repo.crearUsuario({ usuario: "ana", nombre: "Ana", apellido: "Paz", password: "clave-segura-1", rol: "bombero" });
    });

    async function pasa(token) {
        const req = { headers: { authorization: `Bearer ${token}` } };
        let codigo = 200;
        let siguio = false;
        const res = { status(c) { codigo = c; return this; }, json() { return this; } };
        await auth.requiereLogin(req, res, () => { siguio = true; });
        return { siguio, codigo };
    }

    test("sin secreto no se puede crear el auth", () => {
        assert.throws(() => crearAuth(repo, {}), /secreto/);
    });

    test("un token firmado con otro secreto no sirve", async () => {
        const ajeno = jwt.sign({ sub: String(usuario.id) }, "otro-secreto");
        assert.deepEqual(await pasa(ajeno), { siguio: false, codigo: 401 });
    });

    test("un token vencido no sirve", async () => {
        const vencido = jwt.sign({ sub: String(usuario.id), exp: Math.floor(Date.now() / 1000) - 60 }, SECRETO);
        assert.deepEqual(await pasa(vencido), { siguio: false, codigo: 401 });
    });

    test("si dan de baja al usuario, su token deja de servir en el momento", async () => {
        const token = await auth.login("ana", "clave-segura-1");
        assert.equal((await pasa(token)).siguio, true);
        repo.actualizarUsuario(usuario.id, { activo: false });
        assert.deepEqual(await pasa(token), { siguio: false, codigo: 401 });
    });
});

describe("API con la base real (de punta a punta)", () => {
    let app;
    let repo;

    beforeEach(() => {
        repo = repoNuevo();
        app = crearApp({ repo, auth: crearAuth(repo, { secreto: SECRETO }) });
        crearAdminInicial(repo, { password: "clave-del-admin" });
    });

    const login = async (usuario, password) =>
        `Bearer ${(await request(app).post("/api/auth/login").send({ usuario, password })).body.token}`;

    test("admin entra, crea un bombero; el bombero carga un control y el admin resuelve el pendiente", async () => {
        const admin = await login("admin", "clave-del-admin");
        const yo = await request(app).get("/api/auth/yo").set("Authorization", admin);
        assert.equal(yo.status, 200);
        assert.equal(yo.body.rol, "admin");

        const alta = await request(app).post("/api/usuarios").set("Authorization", admin).send({
            usuario: "lopez", nombre: "Juan", apellido: "Lopez", password: "clave-segura-1", rol: "bombero"
        });
        assert.equal(alta.status, 201);
        assert.equal(alta.body.password_hash, undefined);

        const bombero = await login("lopez", "clave-segura-1");
        const [unidad] = (await request(app).get("/api/unidades?sector=MAT").set("Authorization", bombero)).body;
        const items = (await request(app).get(`/api/unidades/${unidad.id}/items`).set("Authorization", bombero)).body;
        assert.ok(items.length > 0);

        const control = await request(app).post("/api/controles").set("Authorization", bombero).send({
            unidad_id: unidad.id,
            resultados: items.map((item, i) => {
                if (item.tipo === "combustible") return { item_id: item.id, valor: "1/2" };
                if (item.tipo === "escritura") return { item_id: item.id, valor: "dato" };
                return i === 0
                    ? { item_id: item.id, estado: "mal", observacion: "Falta" }
                    : { item_id: item.id, estado: "bien" };
            })
        });
        assert.equal(control.status, 201, control.body.message);
        const combustible = items.find(i => i.tipo === "combustible");
        assert.ok(combustible, "La unidad de prueba tiene que tener un item de combustible");
        assert.equal(control.body.resultados.find(r => r.item_id === combustible.id).valor, "1/2");
        assert.equal(control.body.usuario_id, alta.body.id);

        const pendientes = (await request(app).get("/api/pendientes").set("Authorization", bombero)).body;
        assert.equal(pendientes.length, 1);
        assert.equal(pendientes[0].resuelto, false);

        const noPuede = await request(app).patch(`/api/pendientes/${pendientes[0].id}`).set("Authorization", bombero);
        assert.equal(noPuede.status, 403);

        const resuelto = await request(app).patch(`/api/pendientes/${pendientes[0].id}`).set("Authorization", admin);
        assert.equal(resuelto.status, 200);
        assert.equal(resuelto.body.resuelto, true);

        const traza = await request(app).get(`/api/pendientes/${pendientes[0].id}`).set("Authorization", bombero);
        assert.equal(traza.body.reportado.por.apellido, "Lopez");
        assert.equal(traza.body.resuelto_por.nombre, "Administrador");
    });

    test("sin token o con login incorrecto no se entra", async () => {
        assert.equal((await request(app).get("/api/unidades")).status, 401);
        const mal = await request(app).post("/api/auth/login").send({ usuario: "admin", password: "otra-clave-1" });
        assert.equal(mal.status, 401);
    });
});

describe("Configuracion (src/config.js)", () => {
    test("rutaDb: por defecto datos/bomberos.db; una ruta relativa se toma desde la raiz del proyecto", () => {
        assert.equal(rutaDb({}), RUTA_DB_POR_DEFECTO);
        assert.equal(rutaDb({ DB_RUTA: "otra/base.db" }), path.join(__dirname, "..", "otra", "base.db"));
        assert.equal(rutaDb({ DB_RUTA: "/tmp/x.db" }), "/tmp/x.db");
    });

    test("leerSecreto: usa JWT_SECRETO; si falta o esta vacio genera uno distinto cada vez", () => {
        assert.deepEqual(leerSecreto({ JWT_SECRETO: "abc" }), { secreto: "abc", generado: false });
        const a = leerSecreto({ JWT_SECRETO: "" });
        const b = leerSecreto({});
        assert.equal(a.generado, true);
        assert.ok(a.secreto.length >= 32);
        assert.notEqual(a.secreto, b.secreto);
    });
});
