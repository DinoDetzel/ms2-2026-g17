const express = require("express");
const { parsearId, validarNuevoUsuario, validarCambioUsuario } = require("../validaciones");
const { responderError } = require("./respuestas");

// Nunca se devuelve el hash de la contrasena, aunque el repo lo traiga
function sinPassword(usuario) {
    // eslint-disable-next-line no-unused-vars
    const { password_hash, ...resto } = usuario;
    return resto;
}

// Todas estas rutas ya vienen protegidas con requiereRol("admin") desde routes/index.js
function rutasUsuarios({ repo }) {
    const router = express.Router();

    // GET /api/usuarios
    router.get("/", async (req, res) => {
        const usuarios = await repo.listarUsuarios();
        res.json(usuarios.map(sinPassword));
    });

    // POST /api/usuarios  { usuario, nombre, apellido, password, rol }
    router.post("/", async (req, res) => {
        const error = validarNuevoUsuario(req.body);
        if (error) return responderError(res, 400, error);

        const usuario = req.body.usuario.trim();
        if (await repo.buscarUsuario(usuario)) {
            return responderError(res, 400, "Ya existe un usuario con ese nombre de usuario");
        }

        // El hash de la contrasena lo hace el repo (parte [1]), aca no se guarda nada en texto plano
        const creado = await repo.crearUsuario({
            usuario,
            nombre: req.body.nombre.trim(),
            apellido: req.body.apellido.trim(),
            password: req.body.password,
            rol: req.body.rol
        });
        res.status(201).json(sinPassword(creado));
    });

    // PATCH /api/usuarios/:id  { rol?, activo? }
    router.patch("/:id", async (req, res) => {
        const id = parsearId(req.params.id);
        if (!id) return responderError(res, 400, "El id de usuario es invalido");

        const error = validarCambioUsuario(req.body);
        if (error) return responderError(res, 400, error);

        const usuario = await repo.buscarUsuarioPorId(id);
        if (!usuario) return responderError(res, 404, "El usuario no existe");

        // El admin no se puede dar de baja ni sacarse el rol a si mismo:
        // si fuera el unico admin, el sistema quedaria sin nadie que cree usuarios.
        const { rol, activo } = req.body;
        if (id === req.usuario.id && (activo === false || (rol !== undefined && rol !== "admin"))) {
            return responderError(res, 400, "Un admin no se puede dar de baja ni quitar el rol a si mismo");
        }

        const cambios = {};
        if (rol !== undefined) cambios.rol = rol;
        if (activo !== undefined) cambios.activo = activo;
        const actualizado = await repo.actualizarUsuario(id, cambios);
        res.json(sinPassword(actualizado));
    });

    return router;
}

module.exports = { rutasUsuarios };
