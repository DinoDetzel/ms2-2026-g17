const path = require("path");
const express = require("express");
const { crearApi } = require("./routes");

// Ruta absoluta: antes se usaba "public" relativo y fallaba si el servidor
// se iniciaba desde otra carpeta que no fuera la raiz del proyecto.
const carpetaPublica = path.join(__dirname, "..", "public");

// La app recibe el repositorio (acceso a la base de datos) y el auth (login y roles)
// por parametro. Asi en los tests se le pasan dobles de prueba y en el servidor
// los reales. Sin repo y auth solo funcionan /api/health y los archivos estaticos.
function crearApp({ repo, auth, config } = {}) {
    const app = express();

    app.use(express.json());
    app.use(express.static(carpetaPublica));

    app.get("/api/health", (req, res) => {
        res.json({
            status: "ok",
            message: "Sistema de Bomberos funcionando"
        });
    });

    if (repo && auth) {
        app.use("/api", crearApi({ repo, auth, config }));
    }

    // Cualquier ruta /api que no exista responde 404 en JSON en lugar del HTML por defecto
    app.use("/api", (req, res) => {
        res.status(404).json({
            status: "error",
            message: "Ruta no encontrada"
        });
    });

    // JSON mal formado en el body: Express tira un error que se responde como 400
    // eslint-disable-next-line no-unused-vars
    app.use((err, req, res, next) => {
        if (err.type === "entity.parse.failed") {
            return res.status(400).json({ status: "error", message: "El cuerpo no es un JSON valido" });
        }
        console.error(err);
        res.status(500).json({ status: "error", message: "Error interno del servidor" });
    });

    return app;
}

module.exports = { crearApp };
