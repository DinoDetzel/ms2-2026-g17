const express = require("express");
const { parsearId } = require("../validaciones");
const { responderError } = require("./respuestas");

function rutasPendientes({ repo, auth }) {
    const router = express.Router();

    // GET /api/pendientes?unidad=3 -> items marcados mal sin resolver
    router.get("/", async (req, res) => {
        const filtros = {};
        if (req.query.unidad !== undefined) {
            filtros.unidad = parsearId(req.query.unidad);
            if (!filtros.unidad) return responderError(res, 400, "El filtro 'unidad' es invalido");
            if (!(await repo.buscarUnidad(filtros.unidad))) return responderError(res, 404, "La unidad no existe");
        }
        res.json(await repo.listarPendientes(filtros));
    });

    // PATCH /api/pendientes/:id -> marcar como resuelto (solo encargado y admin)
    router.patch("/:id", auth.requiereRol("encargado", "admin"), async (req, res) => {
        const id = parsearId(req.params.id);
        if (!id) return responderError(res, 400, "El id de pendiente es invalido");

        const resultado = await repo.buscarResultado(id);
        if (!resultado || resultado.estado !== "mal") return responderError(res, 404, "El pendiente no existe");
        if (resultado.resuelto) return responderError(res, 409, "El pendiente ya estaba resuelto");

        // Quien lo resolvio sale del token
        await repo.resolverPendiente(id, req.usuario.id);
        res.json(await repo.buscarResultado(id));
    });

    return router;
}

module.exports = { rutasPendientes };
