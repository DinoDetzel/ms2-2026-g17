// Resumen del dia para la pantalla de inicio: que unidades nadie controlo hoy.
// Una unidad sin controlar puede salir a una emergencia con algo roto sin que
// nadie lo sepa, por eso es lo primero que tiene que ver el encargado.

// El cuartel trabaja en hora argentina. Las fechas de los controles se guardan en
// UTC (ISO), asi que un control a las 22:00 de aca ya es "manana" en UTC: para
// saber de que dia es hay que pasarlo a la hora local.
const ZONA_HORARIA = "America/Argentina/Buenos_Aires";

// Fecha local AAAA-MM-DD de un instante (Date o texto ISO)
function fechaLocal(instante, zona = ZONA_HORARIA) {
    // en-CA formatea como AAAA-MM-DD
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: zona, year: "numeric", month: "2-digit", day: "2-digit"
    }).format(new Date(instante));
}

// unidades: todas. controles: todos (sin resultados alcanza), en cualquier orden.
// dia: AAAA-MM-DD local. Devuelve las unidades sin ningun control ese dia, con la
// fecha de su ultimo control hasta ese dia (o null si nunca se controlo).
function unidadesSinControlar(unidades, controles, dia, zona = ZONA_HORARIA) {
    const controladas = new Set();
    const ultimo = new Map(); // unidad_id -> fecha ISO del ultimo control hasta `dia`

    for (const c of controles) {
        const diaControl = fechaLocal(c.fecha, zona);
        if (diaControl > dia) continue; // controles posteriores al dia consultado no cuentan
        if (diaControl === dia) controladas.add(c.unidad_id);
        if (!ultimo.has(c.unidad_id) || c.fecha > ultimo.get(c.unidad_id)) ultimo.set(c.unidad_id, c.fecha);
    }

    return unidades
        .filter(u => !controladas.has(u.id))
        .map(u => ({ id: u.id, nombre: u.nombre, sector: u.sector, ultimo_control: ultimo.get(u.id) ?? null }));
}

module.exports = { ZONA_HORARIA, fechaLocal, unidadesSinControlar };
