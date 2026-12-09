const express = require("express");
const { esFechaValida } = require("../validaciones");
const { fechaLocal, unidadesSinControlar } = require("../reglas/resumen");
const { listarPendientesConPrioridad } = require("./pendientes");
const { estadoDeUnidades } = require("./mantenimiento");
const { responderError } = require("./respuestas");

function rutasResumen({ repo, config }) {
    const router = express.Router();

    // GET /api/resumen?fecha=2026-12-08 (sin fecha: hoy, en hora argentina)
    router.get("/", async (req, res) => {
        const { fecha } = req.query;
        if (fecha !== undefined && !esFechaValida(fecha)) {
            return responderError(res, 400, "La fecha es invalida (formato AAAA-MM-DD)");
        }
        const dia = fecha ?? fechaLocal(new Date());

        const unidades = await repo.listarUnidades({});
        const controles = await repo.buscarControles({});
        const pendientes = await listarPendientesConPrioridad(repo);
        const service = await estadoDeUnidades(repo, config);

        res.json({
            fecha: dia,
            unidades: unidades.length,
            sin_controlar: unidadesSinControlar(unidades, controles, dia),
            pendientes: pendientes.length,
            pendientes_prioritarios: pendientes.filter(p => p.prioritario).length,
            service_proximo: service.filter(u => u.estado === "proximo").length
        });
    });

    return router;
}

module.exports = { rutasResumen };
