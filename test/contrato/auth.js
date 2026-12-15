// Tests de contrato del auth (parte [1], src/auth).
//
// Igual que test/contrato/repo.js: prueban la interfaz de docs/api.md, no una
// implementacion. El auth falso de hoy y el real (bcryptjs + jsonwebtoken) tienen
// que pasar los mismos tests.
//
// Uso:
//   probarContratoAuth("auth falso", () => { const repo = ...; return { repo, auth: ... }; });
//
// crear() devuelve { repo, auth } nuevos; el auth tiene que usar ESE repo.

const { test, describe, beforeEach } = require("node:test");
const assert = require("node:assert/strict");

// Respuesta minima tipo Express para llamar a los middlewares sin levantar un servidor
function respuestaFalsa() {
    return {
        statusCode: 200,
        body: undefined,
        status(codigo) { this.statusCode = codigo; return this; },
        json(cuerpo) { this.body = cuerpo; return this; }
    };
}

// Corre un middleware y cuenta si llamo a next()
async function correr(middleware, req) {
    const res = respuestaFalsa();
    let siguio = false;
    await middleware(req, res, () => { siguio = true; });
    return { res, siguio };
}

const conToken = token => ({ headers: { authorization: `Bearer ${token}` } });

function probarContratoAuth(nombre, crear) {
    describe(`Contrato del auth: ${nombre}`, () => {
        let repo;
        let auth;
        let bombero;

        beforeEach(async () => {
            ({ repo, auth } = await crear());
            bombero = await repo.crearUsuario({
                usuario: "lopez", nombre: "Juan", apellido: "Lopez", password: "clave-segura-1", rol: "bombero"
            });
        });

        describe("login", () => {
            test("usuario y contrasena correctos -> token (texto no vacio)", async () => {
                const token = await auth.login("lopez", "clave-segura-1");
                assert.equal(typeof token, "string");
                assert.ok(token.length > 0);
            });

            test("contrasena mal o usuario inexistente -> null", async () => {
                assert.equal(await auth.login("lopez", "otra-clave-1"), null);
                assert.equal(await auth.login("nadie", "clave-segura-1"), null);
            });

            test("usuario dado de baja no entra aunque la contrasena este bien", async () => {
                await repo.actualizarUsuario(bombero.id, { activo: false });
                assert.equal(await auth.login("lopez", "clave-segura-1"), null);
            });
        });

        describe("requiereLogin", () => {
            test("token valido -> sigue y deja req.usuario con los datos del token", async () => {
                const req = conToken(await auth.login("lopez", "clave-segura-1"));
                const { siguio } = await correr(auth.requiereLogin, req);
                assert.equal(siguio, true);
                assert.deepEqual(req.usuario, {
                    id: bombero.id, usuario: "lopez", nombre: "Juan", apellido: "Lopez", rol: "bombero"
                });
            });

            test("sin header Authorization -> 401 y no sigue", async () => {
                const { res, siguio } = await correr(auth.requiereLogin, { headers: {} });
                assert.equal(siguio, false);
                assert.equal(res.statusCode, 401);
                assert.equal(res.body.status, "error");
            });

            test("token inventado -> 401", async () => {
                const { res, siguio } = await correr(auth.requiereLogin, conToken("esto-no-es-un-token"));
                assert.equal(siguio, false);
                assert.equal(res.statusCode, 401);
            });

            test("token valido pero sin la palabra Bearer -> 401", async () => {
                const token = await auth.login("lopez", "clave-segura-1");
                const { res, siguio } = await correr(auth.requiereLogin, { headers: { authorization: token } });
                assert.equal(siguio, false);
                assert.equal(res.statusCode, 401);
            });
        });

        describe("requiereRol", () => {
            test("rol permitido -> sigue", async () => {
                const req = { usuario: { id: 1, rol: "encargado" } };
                const { siguio } = await correr(auth.requiereRol("encargado", "admin"), req);
                assert.equal(siguio, true);
            });

            test("rol no permitido -> 403 y no sigue", async () => {
                const req = { usuario: { id: 1, rol: "bombero" } };
                const { res, siguio } = await correr(auth.requiereRol("encargado", "admin"), req);
                assert.equal(siguio, false);
                assert.equal(res.statusCode, 403);
                assert.equal(res.body.status, "error");
            });
        });
    });
}

module.exports = { probarContratoAuth };
