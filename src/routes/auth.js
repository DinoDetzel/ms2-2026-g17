const express = require("express");
const { responderError } = require("./respuestas");

function rutasAuth({ auth }) {
    const router = express.Router();

    // POST /api/auth/login  { usuario, password } -> { token }
    router.post("/login", async (req, res) => {
        const { usuario, password } = req.body || {};
        if (typeof usuario !== "string" || typeof password !== "string" || !usuario || !password) {
            return responderError(res, 400, "Faltan usuario y contrasena");
        }

        const token = await auth.login(usuario, password);
        if (!token) {
            // Mismo mensaje si el usuario no existe o si la contrasena esta mal:
            // no se le avisa a nadie que usuarios existen.
            return responderError(res, 401, "Usuario o contrasena incorrectos");
        }
        res.json({ token });
    });

    // GET /api/auth/yo -> datos del usuario logueado (salen del token)
    router.get("/yo", auth.requiereLogin, (req, res) => {
        const { id, usuario, nombre, apellido, rol } = req.usuario;
        res.json({ id, usuario, nombre, apellido, rol });
    });

    return router;
}

module.exports = { rutasAuth };
