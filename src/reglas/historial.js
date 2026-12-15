// Ayudas para leer el historial de controles usando solo la interfaz del repo
// (docs/api.md). Las reglas de src/reglas/ no agregan funciones nuevas al repo:
// trabajan con lo que la parte [1] ya tiene que implementar.

// Orden cronologico: por fecha (ISO, se compara como texto) y si empatan por id
function ordenarPorFecha(controles) {
    return [...controles].sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : a.id - b.id));
}

// Los ultimos `cantidad` controles de una unidad con sus resultados, del mas viejo al mas nuevo
async function ultimosControles(repo, unidadId, cantidad) {
    const todos = ordenarPorFecha(await repo.buscarControles({ unidad: unidadId }));
    const ultimos = todos.slice(-cantidad);
    return Promise.all(ultimos.map(c => repo.buscarControl(c.id)));
}

module.exports = { ordenarPorFecha, ultimosControles };
