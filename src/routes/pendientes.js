const express = require("express");
const { parsearId } = require("../validaciones");
const { responderError } = require("./respuestas");
const { ultimosControles } = require("../reglas/historial");
const { calcularRachas, marcarPrioritarios, CONTROLES_A_MIRAR } = require("../reglas/reincidentes");
const { armarTrazabilidad } = require("../reglas/trazabilidad");

// Para cada unidad con pendientes calcula cuantos controles seguidos fallo cada item
async function rachasDeUnidades(repo, unidadIds) {
    const rachas = new Map();
    for (const unidadId of unidadIds) {
        rachas.set(unidadId, calcularRachas(await ultimosControles(repo, unidadId, CONTROLES_A_MIRAR)));
    }
    return rachas;
}

// Pendientes del repo con `racha` y `prioritario`, los prioritarios primero
async function listarPendientesConPrioridad(repo, filtros = {}) {
    const pendientes = await repo.listarPendientes(filtros);
    const rachas = await rachasDeUnidades(repo, new Set(pendientes.map(p => p.unidad_id)));
    return marcarPrioritarios(pendientes, rachas);
}

function rutasPendientes({ repo, auth }) {
    const router = express.Router();

    // GET /api/pendientes?unidad=3 -> items marcados mal sin resolver.
    // Cada uno trae `racha` (controles seguidos con ese item mal) y `prioritario`;
    // los prioritarios vienen primero.
    router.get("/", async (req, res) => {
        const filtros = {};
        if (req.query.unidad !== undefined) {
            filtros.unidad = parsearId(req.query.unidad);
            if (!filtros.unidad) return responderError(res, 400, "El filtro 'unidad' es invalido");
            if (!(await repo.buscarUnidad(filtros.unidad))) return responderError(res, 404, "La unidad no existe");
        }
        res.json(await listarPendientesConPrioridad(repo, filtros));
    });

    // GET /api/pendientes/:id -> trazabilidad: item, unidad, quien lo reporto y quien lo resolvio.
    // Funciona tambien con pendientes ya resueltos (es el registro de quien lo cerro).
    router.get("/:id", async (req, res) => {
        const id = parsearId(req.params.id);
        if (!id) return responderError(res, 400, "El id de pendiente es invalido");

        const resultado = await repo.buscarResultado(id);
        if (!resultado || resultado.estado !== "mal") return responderError(res, 404, "El pendiente no existe");

        const control = await repo.buscarControl(resultado.control_id);
        const unidad = await repo.buscarUnidad(control.unidad_id);
        const items = await repo.listarItems(unidad.id);
        res.json(armarTrazabilidad({
            resultado,
            control,
            unidad,
            item: items.find(i => i.id === resultado.item_id),
            reporto: await repo.buscarUsuarioPorId(control.usuario_id),
            resolvio: resultado.resuelto_por ? await repo.buscarUsuarioPorId(resultado.resuelto_por) : null
        }));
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

module.exports = { rutasPendientes, listarPendientesConPrioridad };
