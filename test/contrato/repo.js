// Tests de contrato del repo (parte [1], src/db).
//
// No prueban una implementacion en particular: prueban la interfaz acordada en
// docs/api.md ("Interfaz interna"). Cualquier repo (el doble en memoria de hoy o
// el de SQLite cuando este) tiene que pasar exactamente estos mismos tests.
//
// Uso:
//   probarContratoRepo("repo en memoria", () => crearRepoEnMemoria());
//
// crearRepo() tiene que devolver un repo NUEVO en cada llamada (puede ser una
// promesa), con al menos una unidad AUTO y una MAT, cada una con items cargados.

const { test, describe, beforeEach } = require("node:test");
const assert = require("node:assert/strict");

const ID_INEXISTENTE = 999999;

function probarContratoRepo(nombre, crearRepo) {
    describe(`Contrato del repo: ${nombre}`, () => {
        let repo;
        let auto; // una unidad AUTO con sus items
        let mat;  // una unidad MAT con sus items
        let usuario;

        beforeEach(async () => {
            repo = await crearRepo();
            const unidades = await repo.listarUnidades({});
            const unidadAuto = unidades.find(u => u.sector === "AUTO");
            const unidadMat = unidades.find(u => u.sector === "MAT");
            assert.ok(unidadAuto && unidadMat, "El repo de prueba necesita una unidad AUTO y una MAT");
            auto = { ...unidadAuto, items: await repo.listarItems(unidadAuto.id) };
            mat = { ...unidadMat, items: await repo.listarItems(unidadMat.id) };
            assert.ok(auto.items.length > 0 && mat.items.length > 0, "Las unidades de prueba necesitan items");
            usuario = await repo.crearUsuario({
                usuario: "contrato", nombre: "Ana", apellido: "Gomez", password: "clave-segura-1", rol: "bombero"
            });
        });

        // Arma un control valido de la unidad: todos los items "bien" salvo los indicados
        function control(unidad, { fecha = "2026-12-05T12:00:00.000Z", km = null, malos = [] } = {}) {
            return {
                unidad_id: unidad.id,
                usuario_id: usuario.id,
                fecha,
                km,
                combustible: km === null ? null : "LLENO",
                resultados: unidad.items.map(i => (malos.includes(i.id)
                    ? { item_id: i.id, estado: "mal", observacion: "Roto" }
                    : { item_id: i.id, estado: "bien", observacion: null }))
            };
        }

        describe("unidades e items", () => {
            test("listarUnidades filtra por sector y sin filtro devuelve todas", async () => {
                const todas = await repo.listarUnidades({});
                const autos = await repo.listarUnidades({ sector: "AUTO" });
                const mats = await repo.listarUnidades({ sector: "MAT" });
                assert.ok(autos.every(u => u.sector === "AUTO"));
                assert.ok(mats.every(u => u.sector === "MAT"));
                assert.equal(autos.length + mats.length, todas.length);
            });

            test("buscarUnidad encuentra por id y devuelve null si no existe", async () => {
                const encontrada = await repo.buscarUnidad(auto.id);
                assert.equal(encontrada.id, auto.id);
                assert.equal(encontrada.sector, "AUTO");
                assert.equal(await repo.buscarUnidad(ID_INEXISTENTE), null);
            });

            test("listarItems solo trae items de esa unidad", async () => {
                assert.ok(auto.items.every(i => i.unidad_id === auto.id));
                assert.ok(mat.items.every(i => i.unidad_id === mat.id));
                const idsAuto = new Set(auto.items.map(i => i.id));
                assert.ok(mat.items.every(i => !idsAuto.has(i.id)));
            });
        });

        describe("controles", () => {
            test("guardar un control y encontrarlo por unidad", async () => {
                const id = await repo.guardarControl(control(auto, { km: 1500 }));
                const deLaUnidad = await repo.buscarControles({ unidad: auto.id });
                assert.deepEqual(deLaUnidad.map(c => c.id), [id]);
                assert.equal(deLaUnidad[0].km, 1500);
                assert.equal(deLaUnidad[0].usuario_id, usuario.id);
                assert.deepEqual(await repo.buscarControles({ unidad: mat.id }), []);
            });

            test("buscarControl trae todos los resultados, sin resolver", async () => {
                const id = await repo.guardarControl(control(auto, { km: 10 }));
                const guardado = await repo.buscarControl(id);
                assert.equal(guardado.id, id);
                assert.equal(guardado.unidad_id, auto.id);
                assert.equal(guardado.resultados.length, auto.items.length);
                for (const r of guardado.resultados) {
                    assert.equal(r.control_id, id);
                    assert.equal(r.resuelto, false);
                    assert.equal(r.resuelto_por, null);
                }
                assert.equal(await repo.buscarControl(ID_INEXISTENTE), null);
            });

            test("un resultado con valor (combustible o escritura) se guarda con estado null", async () => {
                const [conValor, ...resto] = auto.items;
                const id = await repo.guardarControl({
                    ...control(auto, { km: 10 }),
                    resultados: [
                        { item_id: conValor.id, valor: "3/4" },
                        ...resto.map(i => ({ item_id: i.id, estado: "bien", observacion: null }))
                    ]
                });
                const { resultados } = await repo.buscarControl(id);
                const guardado = resultados.find(r => r.item_id === conValor.id);
                assert.equal(guardado.valor, "3/4");
                assert.equal(guardado.estado, null);
                assert.equal(guardado.observacion, null);
                const comun = resultados.find(r => r.item_id !== conValor.id);
                assert.equal(comun.estado, "bien");
                assert.equal(comun.valor, null);
                assert.deepEqual(await repo.listarPendientes({}), []);
            });

            test("filtro de fechas: los dias limite se incluyen", async () => {
                await repo.guardarControl(control(mat, { fecha: "2026-12-01T12:00:00.000Z" }));
                await repo.guardarControl(control(mat, { fecha: "2026-12-05T12:00:00.000Z" }));
                await repo.guardarControl(control(mat, { fecha: "2026-12-08T12:00:00.000Z" }));
                const cuantos = async filtros => (await repo.buscarControles({ unidad: mat.id, ...filtros })).length;

                assert.equal(await cuantos({ desde: "2026-12-01", hasta: "2026-12-08" }), 3);
                assert.equal(await cuantos({ desde: "2026-12-05", hasta: "2026-12-05" }), 1);
                assert.equal(await cuantos({ desde: "2026-12-02" }), 2);
                assert.equal(await cuantos({ hasta: "2026-12-05" }), 2);
                assert.equal(await cuantos({ desde: "2026-12-09" }), 0);
            });

            test("ultimoKm: null sin controles y despues el del ultimo control", async () => {
                assert.equal(await repo.ultimoKm(auto.id), null);
                await repo.guardarControl(control(auto, { km: 100, fecha: "2026-12-01T12:00:00.000Z" }));
                await repo.guardarControl(control(auto, { km: 250, fecha: "2026-12-02T12:00:00.000Z" }));
                assert.equal(await repo.ultimoKm(auto.id), 250);
                assert.equal(await repo.ultimoKm(mat.id), null);
            });
        });

        describe("pendientes", () => {
            test("un item mal aparece en pendientes con su unidad_id; los bien no", async () => {
                const malo = auto.items[0].id;
                await repo.guardarControl(control(auto, { km: 10, malos: [malo] }));
                const pendientes = await repo.listarPendientes({});
                assert.equal(pendientes.length, 1);
                assert.equal(pendientes[0].item_id, malo);
                assert.equal(pendientes[0].estado, "mal");
                assert.equal(pendientes[0].unidad_id, auto.id);
            });

            test("listarPendientes filtra por unidad", async () => {
                await repo.guardarControl(control(auto, { km: 10, malos: [auto.items[0].id] }));
                await repo.guardarControl(control(mat, { malos: [mat.items[0].id] }));
                const deMat = await repo.listarPendientes({ unidad: mat.id });
                assert.equal(deMat.length, 1);
                assert.equal(deMat[0].unidad_id, mat.id);
            });

            test("resuelto desaparece de pendientes y guarda quien lo resolvio", async () => {
                await repo.guardarControl(control(mat, { malos: [mat.items[0].id] }));
                const [pendiente] = await repo.listarPendientes({});
                await repo.resolverPendiente(pendiente.id, usuario.id);

                assert.deepEqual(await repo.listarPendientes({}), []);
                const resultado = await repo.buscarResultado(pendiente.id);
                assert.equal(resultado.resuelto, true);
                assert.equal(resultado.resuelto_por, usuario.id);
                assert.equal(await repo.buscarResultado(ID_INEXISTENTE), null);
            });
        });

        describe("usuarios", () => {
            test("crearUsuario devuelve el usuario activo y la contrasena NO aparece en ningun campo", async () => {
                assert.ok(Number.isInteger(usuario.id));
                assert.equal(usuario.usuario, "contrato");
                assert.equal(usuario.rol, "bombero");
                assert.equal(Boolean(usuario.activo), true);
                assert.ok(!Object.values(usuario).includes("clave-segura-1"), "La contrasena quedo en texto plano");
            });

            test("la contrasena se guarda como hash, distinto de la contrasena", async () => {
                const guardado = await repo.buscarUsuario("contrato");
                assert.equal(typeof guardado.password_hash, "string");
                assert.notEqual(guardado.password_hash, "clave-segura-1");
                assert.ok(!Object.values(guardado).includes("clave-segura-1"));
            });

            test("buscar por nombre de usuario y por id; null si no existe", async () => {
                assert.equal((await repo.buscarUsuario("contrato")).id, usuario.id);
                assert.equal((await repo.buscarUsuarioPorId(usuario.id)).usuario, "contrato");
                assert.equal(await repo.buscarUsuario("nadie"), null);
                assert.equal(await repo.buscarUsuarioPorId(ID_INEXISTENTE), null);
            });

            test("listarUsuarios incluye a los creados", async () => {
                const lista = await repo.listarUsuarios();
                assert.ok(lista.some(u => u.id === usuario.id));
            });

            test("actualizarUsuario cambia rol y estado activo", async () => {
                const cambiado = await repo.actualizarUsuario(usuario.id, { rol: "encargado", activo: false });
                assert.equal(cambiado.rol, "encargado");
                assert.equal(Boolean(cambiado.activo), false);
                const releido = await repo.buscarUsuarioPorId(usuario.id);
                assert.equal(releido.rol, "encargado");
                assert.equal(Boolean(releido.activo), false);
            });
        });
    });
}

module.exports = { probarContratoRepo };
