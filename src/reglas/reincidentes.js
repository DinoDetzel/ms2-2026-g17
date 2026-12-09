// Items reincidentes: un item que da "mal" en varios controles SEGUIDOS de su
// unidad es un problema que se viene arrastrando, no una falla nueva.
// Esos pendientes se marcan como prioritarios y se muestran primero.
//
// Funciones puras: reciben datos y devuelven datos, sin Express ni base.

// Desde cuantos controles seguidos con el item mal se considera prioritario
const UMBRAL_PRIORITARIO = 3;

// Cuantos controles para atras se miran por unidad (alcanza con pasar el umbral)
const CONTROLES_A_MIRAR = 10;

// controles: de UNA unidad, con resultados, ordenados del mas viejo al mas nuevo.
// Devuelve Map item_id -> racha: cuantos de los ultimos controles seguidos
// (contando desde el mas nuevo para atras) tienen ese item en "mal".
function calcularRachas(controles) {
    const rachas = new Map();
    const cortados = new Set(); // items que ya tuvieron un "bien": la racha termino

    for (let i = controles.length - 1; i >= 0; i--) {
        for (const r of controles[i].resultados) {
            if (cortados.has(r.item_id)) continue;
            if (r.estado === "mal") {
                rachas.set(r.item_id, (rachas.get(r.item_id) || 0) + 1);
            } else {
                cortados.add(r.item_id);
            }
        }
    }
    return rachas;
}

// pendientes: los de repo.listarPendientes (con unidad_id e item_id).
// rachasPorUnidad: Map unidad_id -> (Map item_id -> racha).
// Agrega `racha` y `prioritario` a cada pendiente y pone primero los prioritarios
// (los de racha mas larga arriba). Entre iguales se respeta el orden original.
function marcarPrioritarios(pendientes, rachasPorUnidad, umbral = UMBRAL_PRIORITARIO) {
    return pendientes
        .map(p => {
            const racha = rachasPorUnidad.get(p.unidad_id)?.get(p.item_id) || 0;
            return { ...p, racha, prioritario: racha >= umbral };
        })
        .map((p, posicion) => ({ p, posicion }))
        .sort((a, b) => (Number(b.p.prioritario) - Number(a.p.prioritario))
            || (b.p.prioritario ? b.p.racha - a.p.racha : 0)
            || a.posicion - b.posicion)
        .map(x => x.p);
}

module.exports = { UMBRAL_PRIORITARIO, CONTROLES_A_MIRAR, calcularRachas, marcarPrioritarios };
