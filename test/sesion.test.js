const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

describe("sesion del navegador en un solo lugar", () => {
    function archivosJs(carpeta) {
        return fs.readdirSync(carpeta, { withFileTypes: true }).flatMap((entrada) => {
            const ruta = path.join(carpeta, entrada.name);
            if (entrada.isDirectory()) return archivosJs(ruta);
            return entrada.name.endsWith(".js") ? [ruta] : [];
        });
    }

    test("ningun archivo de public/js salvo api.js usa localStorage", () => {
        const carpeta = path.join(__dirname, "..", "public", "js");
        const usan = archivosJs(carpeta)
            .filter((archivo) => path.basename(archivo) !== "api.js")
            .filter((archivo) => fs.readFileSync(archivo, "utf8").includes("localStorage"))
            .map((archivo) => path.relative(carpeta, archivo));

        assert.deepEqual(usan, []);
    });
});
