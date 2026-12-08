const express = require("express");
const { parsearId } = require("../validaciones");
const { responderError } = require("./respuestas");

const SECTORES = ["AUTO", "MAT"];

function rutasUnidades({ repo }) {
    const router = express.Router();

    // GET /api/unidades?sector=AUTO
    router.get("/", async (req, res) => {
        const { sector } = req.query;
        if (sector !== undefined && !SECTORES.includes(sector)) {
            return responderError(res, 400, `El sector tiene que ser uno de: ${SECTORES.join(", ")}`);
        }
        res.json(await repo.listarUnidades({ sector }));
    });

    // GET /api/unidades/:id/items
    router.get("/:id/items", async (req, res) => {
        const id = parsearId(req.params.id);
        if (!id) return responderError(res, 400, "El id de unidad es invalido");

        const unidad = await repo.buscarUnidad(id);
        if (!unidad) return responderError(res, 404, "La unidad no existe");

        res.json(await repo.listarItems(id));
    });

    return router;
}

module.exports = { rutasUnidades, SECTORES };
