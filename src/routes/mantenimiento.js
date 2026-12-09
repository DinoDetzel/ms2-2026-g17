const express = require("express");
const { estadoService, ordenarPorUrgencia, ESTADOS_SERVICE } = require("../reglas/mantenimiento");
const { responderError } = require("./respuestas");

// Estado de service de todas las unidades AUTO (las MAT no tienen km)
async function estadoDeUnidades(repo, config) {
    const unidades = await repo.listarUnidades({ sector: "AUTO" });
    const lista = [];
    for (const unidad of unidades) {
        const km = await repo.ultimoKm(unidad.id);
        lista.push({ unidad_id: unidad.id, nombre: unidad.nombre, ...estadoService(km, config) });
    }
    return ordenarPorUrgencia(lista);
}

function rutasMantenimiento({ repo, config }) {
    const router = express.Router();

    // GET /api/mantenimiento?estado=proximo -> service de cada unidad AUTO, la mas urgente primero
    router.get("/", async (req, res) => {
        const { estado } = req.query;
        if (estado !== undefined && !ESTADOS_SERVICE.includes(estado)) {
            return responderError(res, 400, `El filtro 'estado' tiene que ser uno de: ${ESTADOS_SERVICE.join(", ")}`);
        }
        const lista = await estadoDeUnidades(repo, config);
        res.json(estado ? lista.filter(u => u.estado === estado) : lista);
    });

    return router;
}

module.exports = { rutasMantenimiento, estadoDeUnidades };
