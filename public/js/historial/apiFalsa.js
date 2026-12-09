// API de mentira para la Etapa 1: mismas funciones y misma forma de datos que
// crearClienteApi (docs/api.md), pero todo en memoria. Las unidades e items salen
// de data.js; los controles son de ejemplo y se arman relativos a "hoy" para que
// el inicio y los filtros rapidos siempre muestren algo.
// Tambien imita los errores de la API (400, 403, 404, 409) para probar la pantalla.

/* exported crearApiFalsa */

function crearApiFalsa({ catalogo, hoy = new Date(), rol = "bombero", demoraMs = 0 } = {}) {
    const usuarios = {
        bombero: { id: 2, usuario: "jperez", nombre: "Juan", apellido: "Perez", rol: "bombero" },
        encargado: { id: 3, usuario: "agomez", nombre: "Ana", apellido: "Gomez", rol: "encargado" },
        admin: { id: 1, usuario: "admin", nombre: "Admin", apellido: "Sistema", rol: "admin" }
    };
    let usuarioActual = usuarios[rol] || usuarios.bombero;

    // ---- Unidades e items desde data.js (misma forma que las tablas) ----
    const unidades = [];
    const items = [];
    for (const sector of ["AUTO", "MAT"]) {
        for (const [clave, lista] of Object.entries(catalogo?.[sector] || {})) {
            const especial = !/^\d+$/.test(clave);
            const nombre = especial ? `MAT ${clave}` : (sector === "AUTO" ? `UNIDAD ${clave}` : `MAT U-${clave}`);
            const unidad = { id: unidades.length + 1, sector, nombre };
            unidades.push(unidad);
            for (const fila of lista) {
                items.push({
                    id: items.length + 1,
                    unidad_id: unidad.id,
                    categoria: fila.cat,
                    descripcion: fila.item,
                    tipo: fila.tipo || "check",
                    cantidad: fila.cant
                });
            }
        }
    }
    const unidadPorNombre = (nombre) => unidades.find(u => u.nombre === nombre);

    // ---- Controles de ejemplo ----
    const controles = [];
    const resultados = [];
    const kmPorUnidad = new Map();

    // diasAtras: 0 = hoy. mal: posiciones de items (dentro de la unidad) marcados mal.
    function sembrar({ unidad: nombreUnidad, diasAtras, hora, usuario, mal = {}, resueltos = [] }) {
        const unidad = unidadPorNombre(nombreUnidad);
        if (!unidad) return;
        const fecha = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - diasAtras, hora, 15);
        let km = null;
        if (unidad.sector === "AUTO") {
            km = (kmPorUnidad.get(unidad.id) ?? 40000 + unidad.id * 1000) + 35;
            kmPorUnidad.set(unidad.id, km);
        }
        const control = {
            id: controles.length + 1,
            unidad_id: unidad.id,
            usuario_id: usuario.id,
            fecha: fecha.toISOString(),
            km,
            combustible: unidad.sector === "AUTO" ? "3/4" : null
        };
        controles.push(control);
        items.filter(i => i.unidad_id === unidad.id).forEach((item, posicion) => {
            const observacion = mal[posicion] ?? null;
            const resuelto = resueltos.includes(posicion);
            resultados.push({
                id: resultados.length + 1,
                control_id: control.id,
                item_id: item.id,
                estado: observacion ? "mal" : "bien",
                observacion,
                resuelto,
                resuelto_por: resuelto ? usuarios.encargado.id : null
            });
        });
    }

    // En orden cronologico para que el km nunca baje
    const { bombero, encargado } = usuarios;
    sembrar({ unidad: "MAT U-2", diasAtras: 20, hora: 10, usuario: bombero, mal: { 1: "Escalera con un peldano flojo" }, resueltos: [1] });
    sembrar({ unidad: "UNIDAD 2", diasAtras: 7, hora: 9, usuario: bombero });
    sembrar({ unidad: "UNIDAD 1", diasAtras: 6, hora: 17, usuario: encargado });
    sembrar({ unidad: "UNIDAD 3", diasAtras: 3, hora: 11, usuario: bombero, mal: { 4: "Cubierta trasera izquierda con poco aire" } });
    sembrar({
        unidad: "UNIDAD 2", diasAtras: 1, hora: 8, usuario: bombero,
        mal: { 10: "Luz de giro derecha quemada", 18: "Nivel de aceite por debajo del minimo" }, resueltos: [18]
    });
    sembrar({ unidad: "UNIDAD 1", diasAtras: 0, hora: 8, usuario: bombero });
    sembrar({ unidad: "MAT CENTRAL", diasAtras: 0, hora: 9, usuario: bombero, mal: { 1: "Falta aceite en el motor del compresor" } });

    // ---- Helpers que imitan la API ----
    const copia = (dato) => JSON.parse(JSON.stringify(dato));
    function responder(dato) {
        return new Promise(resolve => setTimeout(() => resolve(copia(dato)), demoraMs));
    }
    function fallar(status, message) {
        const error = new Error(message);
        error.status = status;
        return new Promise((resolve, reject) => setTimeout(() => reject(error), demoraMs));
    }
    function diaLocal(iso) {
        const f = new Date(iso);
        return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, "0")}-${String(f.getDate()).padStart(2, "0")}`;
    }
    const esFecha = (texto) => /^\d{4}-\d{2}-\d{2}$/.test(texto);
    const vacio = (valor) => valor === undefined || valor === null || valor === "";
    const existeUnidad = (id) => unidades.some(u => u.id === Number(id));

    return {
        // Solo existe en la version de mentira: cambiar de rol sin login
        cambiarRol(nuevoRol) {
            usuarioActual = usuarios[nuevoRol] || usuarioActual;
        },

        yo: () => responder(usuarioActual),

        listarUnidades: (sector) => responder(vacio(sector) ? unidades : unidades.filter(u => u.sector === sector)),

        listarItems(unidadId) {
            if (!existeUnidad(unidadId)) return fallar(404, "La unidad no existe");
            return responder(items.filter(i => i.unidad_id === Number(unidadId)));
        },

        buscarControles({ unidad, desde, hasta } = {}) {
            if (!vacio(unidad) && !existeUnidad(unidad)) return fallar(404, "La unidad no existe");
            if (!vacio(desde) && !esFecha(desde)) return fallar(400, "La fecha 'desde' es invalida (formato AAAA-MM-DD)");
            if (!vacio(hasta) && !esFecha(hasta)) return fallar(400, "La fecha 'hasta' es invalida (formato AAAA-MM-DD)");
            if (!vacio(desde) && !vacio(hasta) && desde > hasta) {
                return fallar(400, "La fecha 'desde' no puede ser posterior a 'hasta'");
            }
            const lista = controles.filter(c =>
                (vacio(unidad) || c.unidad_id === Number(unidad)) &&
                (vacio(desde) || diaLocal(c.fecha) >= desde) &&
                (vacio(hasta) || diaLocal(c.fecha) <= hasta)
            );
            return responder(lista);
        },

        buscarControl(id) {
            const control = controles.find(c => c.id === Number(id));
            if (!control) return fallar(404, "El control no existe");
            return responder({ ...control, resultados: resultados.filter(r => r.control_id === control.id) });
        },

        listarPendientes({ unidad } = {}) {
            if (!vacio(unidad) && !existeUnidad(unidad)) return fallar(404, "La unidad no existe");
            const lista = resultados
                .filter(r => r.estado === "mal" && !r.resuelto)
                .map(r => ({ ...r, unidad_id: controles.find(c => c.id === r.control_id).unidad_id }))
                .filter(r => vacio(unidad) || r.unidad_id === Number(unidad));
            return responder(lista);
        },

        resolverPendiente(id) {
            if (!["encargado", "admin"].includes(usuarioActual.rol)) {
                return fallar(403, "No tenes permiso para esta accion");
            }
            const resultado = resultados.find(r => r.id === Number(id));
            if (!resultado || resultado.estado !== "mal") return fallar(404, "El pendiente no existe");
            if (resultado.resuelto) return fallar(409, "El pendiente ya estaba resuelto");
            resultado.resuelto = true;
            resultado.resuelto_por = usuarioActual.id;
            return responder(resultado);
        }
    };
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = { crearApiFalsa };
}
