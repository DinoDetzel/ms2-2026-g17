const express = require("express");
const { parsearId, validarControl, validarFiltrosFecha, TIPOS_CON_VALOR } = require("../validaciones");
const { responderError } = require("./respuestas");

// Texto recortado, o null si no hay nada escrito
const textoONull = texto => (typeof texto === "string" && texto.trim() ? texto.trim() : null);

// Lo que se guarda de cada resultado ya validado. Los items comunes llevan estado
// y los de combustible o escritura llevan valor; el otro campo queda en null.
function resultadoParaGuardar(resultado, item) {
    const conValor = TIPOS_CON_VALOR.includes(item?.tipo);
    return {
        item_id: resultado.item_id,
        estado: conValor ? null : resultado.estado,
        valor: conValor ? textoONull(resultado.valor) : null,
        observacion: textoONull(resultado.observacion)
    };
}

function rutasControles({ repo }) {
    const router = express.Router();

    // POST /api/controles  { unidad_id, km, combustible, resultados: [{ item_id, estado | valor, observacion }] }
    router.post("/", async (req, res) => {
        const cuerpo = req.body || {};
        if (!Number.isInteger(cuerpo.unidad_id) || cuerpo.unidad_id <= 0) {
            return responderError(res, 400, "Falta un unidad_id valido");
        }

        const unidad = await repo.buscarUnidad(cuerpo.unidad_id);
        if (!unidad) return responderError(res, 404, "La unidad no existe");

        const items = await repo.listarItems(unidad.id);
        const kmAnterior = await repo.ultimoKm(unidad.id);
        const error = validarControl(cuerpo, { unidad, items, kmAnterior });
        if (error) return responderError(res, 400, error);

        // El usuario sale del token (req.usuario), nunca de lo que manda la pantalla.
        // La fecha la pone el servidor: el bombero no puede cargar un control con otra fecha.
        const id = await repo.guardarControl({
            unidad_id: unidad.id,
            usuario_id: req.usuario.id,
            fecha: new Date().toISOString(),
            km: unidad.sector === "AUTO" ? cuerpo.km : null,
            combustible: unidad.sector === "AUTO" ? (cuerpo.combustible ?? null) : null,
            resultados: cuerpo.resultados.map(r => resultadoParaGuardar(r, items.find(i => i.id === r.item_id)))
        });

        res.status(201).json(await repo.buscarControl(id));
    });

    // GET /api/controles?unidad=3&desde=2026-12-01&hasta=2026-12-08 (todos opcionales)
    router.get("/", async (req, res) => {
        const { unidad, desde, hasta } = req.query;
        const filtros = { desde, hasta };

        if (unidad !== undefined) {
            filtros.unidad = parsearId(unidad);
            if (!filtros.unidad) return responderError(res, 400, "El filtro 'unidad' es invalido");
            if (!(await repo.buscarUnidad(filtros.unidad))) return responderError(res, 404, "La unidad no existe");
        }

        const error = validarFiltrosFecha(filtros);
        if (error) return responderError(res, 400, error);

        res.json(await repo.buscarControles(filtros));
    });

    // GET /api/controles/:id -> el control con todos sus resultados
    router.get("/:id", async (req, res) => {
        const id = parsearId(req.params.id);
        if (!id) return responderError(res, 400, "El id de control es invalido");

        const control = await repo.buscarControl(id);
        if (!control) return responderError(res, 404, "El control no existe");
        res.json(control);
    });

    return router;
}

module.exports = { rutasControles };
