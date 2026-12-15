// Mantenimiento por km: las unidades AUTO van al service cada cierta cantidad de
// km (por defecto 10.000). Con el km del ultimo control se calcula cuanto falta
// para el proximo service y se avisa cuando esta cerca.
//
// El sistema no registra los services hechos: el proximo service es el siguiente
// multiplo del intervalo (con 10.000: a los 10.000, 20.000, 30.000 km...).

const SERVICE_CADA_KM = 10000;
const AVISO_ANTES_KM = 1000;

const ESTADOS_SERVICE = ["ok", "proximo", "sin_datos"];

// Lee la configuracion del .env (SERVICE_CADA_KM, SERVICE_AVISO_KM).
// Si falta o no es un entero positivo se usa el valor por defecto.
function leerConfigService(env = {}) {
    const entero = (texto, porDefecto) => (/^\d+$/.test(texto ?? "") && Number(texto) > 0 ? Number(texto) : porDefecto);
    const cada = entero(env.SERVICE_CADA_KM, SERVICE_CADA_KM);
    // El aviso no puede ser mayor que el intervalo: siempre estaria en "proximo"
    const avisoAntes = Math.min(entero(env.SERVICE_AVISO_KM, AVISO_ANTES_KM), cada);
    return { cada, avisoAntes };
}

// km: el del ultimo control (o null si la unidad nunca se controlo)
function estadoService(km, { cada = SERVICE_CADA_KM, avisoAntes = AVISO_ANTES_KM } = {}) {
    if (km === null || km === undefined) {
        return { km: null, proximo_service: null, faltan_km: null, estado: "sin_datos" };
    }
    // Si justo esta en un multiplo (el service de hoy), el proximo es el siguiente
    const proximo = (Math.floor(km / cada) + 1) * cada;
    const faltan = proximo - km;
    return {
        km,
        proximo_service: proximo,
        faltan_km: faltan,
        estado: faltan <= avisoAntes ? "proximo" : "ok"
    };
}

// Lista de unidades con su estado: primero las que menos les falta, las sin datos al final
function ordenarPorUrgencia(lista) {
    return [...lista].sort((a, b) => {
        if (a.faltan_km === null) return b.faltan_km === null ? 0 : 1;
        if (b.faltan_km === null) return -1;
        return a.faltan_km - b.faltan_km;
    });
}

module.exports = {
    SERVICE_CADA_KM,
    AVISO_ANTES_KM,
    ESTADOS_SERVICE,
    leerConfigService,
    estadoService,
    ordenarPorUrgencia
};
