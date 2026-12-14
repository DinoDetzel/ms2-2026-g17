const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const { ROLES, puedeVer } = require("../public/js/roles.js");

const html = fs.readFileSync(path.join(__dirname, "..", "public", "index.html"), "utf8");

function bloqueConPermiso(permiso) {
    const inicio = html.indexOf(`data-permiso="${permiso}"`);
    if (inicio === -1) return null;
    return html.slice(inicio, html.indexOf("</div>", inicio));
}

describe("menu: acceso a Control operativo (historial y pendientes)", () => {
    test("normal: el menu tiene el boton que lleva al historial con la API real", () => {
        const bloque = bloqueConPermiso("historial");

        assert.ok(bloque, 'index.html tiene que tener un bloque con data-permiso="historial"');
        assert.match(bloque, /href="historial\.html\?api=real"/);
        assert.match(bloque, /Control operativo/);
        assert.match(bloque, /Historial · Pendientes/);
    });

    test("normal: lo ven todos los roles", () => {
        assert.deepEqual(ROLES.map(rol => puedeVer(rol, "historial")), [true, true, true]);
    });

    test("limite: arranca oculto hasta saber el rol (igual que Administracion)", () => {
        const etiqueta = html.slice(html.lastIndexOf("<", html.indexOf('data-permiso="historial"')), html.indexOf(">", html.indexOf('data-permiso="historial"')) + 1);

        assert.match(etiqueta, /\bhidden\b/);
    });
});
