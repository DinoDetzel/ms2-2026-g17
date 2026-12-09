// Trazabilidad de un pendiente: que item fallo, en que unidad, quien lo reporto
// y cuando, y quien lo dio por resuelto. Sirve para saber a quien preguntarle por
// un problema y para que quede registro de quien firmo que se arreglo.

// Solo los datos de una persona que se pueden mostrar (nunca password_hash)
function persona(usuario) {
    if (!usuario) return null;
    const { id, nombre, apellido } = usuario;
    return { id, nombre, apellido };
}

// Arma la respuesta a partir de lo que devuelve el repo
function armarTrazabilidad({ resultado, control, unidad, item, reporto, resolvio }) {
    return {
        id: resultado.id,
        estado: resultado.estado,
        observacion: resultado.observacion,
        resuelto: Boolean(resultado.resuelto),
        unidad: { id: unidad.id, nombre: unidad.nombre, sector: unidad.sector },
        item: item
            ? { id: item.id, categoria: item.categoria, descripcion: item.descripcion }
            : { id: resultado.item_id, categoria: null, descripcion: null },
        reportado: {
            control_id: control.id,
            fecha: control.fecha,
            km: control.km,
            por: persona(reporto)
        },
        resuelto_por: resultado.resuelto ? persona(resolvio) : null
    };
}

module.exports = { persona, armarTrazabilidad };
