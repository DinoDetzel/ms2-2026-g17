const express = require("express");
const { rutasAuth } = require("./auth");
const { rutasUnidades } = require("./unidades");
const { rutasControles } = require("./controles");
const { rutasPendientes } = require("./pendientes");
const { rutasUsuarios } = require("./usuarios");

// Arma todas las rutas /api a partir de dos dependencias (contrato en docs/api.md):
//   repo: acceso a la base de datos (src/db, parte [1])
//   auth: login, requiereLogin y requiereRol (src/auth, parte [1])
// Se inyectan por parametro para poder testear la API con dobles en memoria.
function crearApi({ repo, auth }) {
    const router = express.Router();

    // Login: es la unica ruta que no pide token
    router.use("/auth", rutasAuth({ auth }));

    // Todo lo que sigue pide token valido (401 si falta o esta vencido)
    router.use(auth.requiereLogin);

    router.use("/unidades", rutasUnidades({ repo }));
    router.use("/controles", rutasControles({ repo }));
    router.use("/pendientes", rutasPendientes({ repo, auth }));
    router.use("/usuarios", auth.requiereRol("admin"), rutasUsuarios({ repo }));

    return router;
}

module.exports = { crearApi };
