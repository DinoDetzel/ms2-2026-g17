const { crearApp } = require("./app");
const { crearRepo } = require("./db");
const { crearAuth } = require("./auth");
const { cargarEnv, rutaDb: leerRutaDb, leerSecreto } = require("./config");

cargarEnv(); // .env de la raiz del proyecto, si existe

const PORT = process.env.PORT || 3000;
const rutaDb = leerRutaDb(process.env);

// Abre la base (la crea si no existe) y carga las unidades de public/js/data.js que falten
const repo = crearRepo(rutaDb);

const { secreto, generado } = leerSecreto(process.env);
if (generado) {
    console.warn("JWT_SECRETO no esta definido: se usa uno temporal y las sesiones se cierran al reiniciar.");
}
const auth = crearAuth(repo, { secreto });

const app = crearApp({ repo, auth });

app.listen(PORT, () => {
    console.log(`Servidor ejecutandose en http://localhost:${PORT}`);
    console.log(`Base de datos: ${rutaDb}`);
    if (!repo.listarUsuarios().some(u => u.rol === "admin" && u.activo)) {
        console.warn("No hay ningun admin activo. Crealo con: ADMIN_PASSWORD='una-clave-larga' npm run crear-admin");
    }
});
