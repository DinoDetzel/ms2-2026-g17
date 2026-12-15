// Doble de prueba del repositorio (parte [1], src/db) con la misma interfaz
// que se acordo en docs/api.md. Guarda todo en arrays y arranca vacio en cada test.
// Cuando este el repo real con SQLite en memoria, los tests de rutas pueden usarlo
// cambiando solo la funcion que arma la app.

function crearRepoEnMemoria() {
    const unidades = [
        { id: 1, sector: "AUTO", nombre: "U-1" },
        { id: 2, sector: "MAT", nombre: "CENTRAL" }
    ];
    const items = [
        { id: 10, unidad_id: 1, categoria: "DIARIO", descripcion: "Puesta en marcha", tipo: null, cantidad: "-" },
        { id: 11, unidad_id: 1, categoria: "DIARIO", descripcion: "Frenos", tipo: null, cantidad: "-" },
        { id: 20, unidad_id: 2, categoria: "SECTOR BOMBA", descripcion: "Bichero", tipo: null, cantidad: "1" }
    ];
    const usuarios = [];
    const passwords = new Map(); // id de usuario -> contrasena, solo para el auth falso
    const controles = [];
    const resultados = [];

    const copia = obj => (obj ? { ...obj } : null);

    function controlCompleto(control) {
        if (!control) return null;
        return {
            ...control,
            resultados: resultados.filter(r => r.control_id === control.id).map(copia)
        };
    }

    return {
        listarUnidades({ sector } = {}) {
            return unidades.filter(u => !sector || u.sector === sector).map(copia);
        },
        buscarUnidad(id) {
            return copia(unidades.find(u => u.id === id));
        },
        listarItems(unidadId) {
            return items.filter(i => i.unidad_id === unidadId).map(copia);
        },
        ultimoKm(unidadId) {
            const conKm = controles.filter(c => c.unidad_id === unidadId && c.km !== null);
            return conKm.length ? conKm[conKm.length - 1].km : null;
        },
        guardarControl({ resultados: res, ...datos }) {
            const control = { id: controles.length + 1, ...datos };
            controles.push(control);
            for (const r of res) {
                resultados.push({
                    id: resultados.length + 1,
                    control_id: control.id,
                    // Misma forma que en la base: lo que no venga queda en null
                    estado: null,
                    valor: null,
                    observacion: null,
                    ...r,
                    resuelto: false,
                    resuelto_por: null
                });
            }
            return control.id;
        },
        buscarControles({ unidad, desde, hasta } = {}) {
            return controles
                .filter(c => !unidad || c.unidad_id === unidad)
                .filter(c => !desde || c.fecha.slice(0, 10) >= desde)
                .filter(c => !hasta || c.fecha.slice(0, 10) <= hasta)
                .map(copia);
        },
        buscarControl(id) {
            return controlCompleto(controles.find(c => c.id === id));
        },
        listarPendientes({ unidad } = {}) {
            return resultados
                .filter(r => r.estado === "mal" && !r.resuelto)
                .map(r => ({ ...r, unidad_id: controles.find(c => c.id === r.control_id).unidad_id }))
                .filter(r => !unidad || r.unidad_id === unidad);
        },
        buscarResultado(id) {
            return copia(resultados.find(r => r.id === id));
        },
        resolverPendiente(id, usuarioId) {
            const r = resultados.find(x => x.id === id);
            r.resuelto = true;
            r.resuelto_por = usuarioId;
        },
        listarUsuarios() {
            return usuarios.map(copia);
        },
        buscarUsuario(usuario) {
            return copia(usuarios.find(u => u.usuario === usuario));
        },
        buscarUsuarioPorId(id) {
            return copia(usuarios.find(u => u.id === id));
        },
        crearUsuario({ password, ...datos }) {
            // En el doble el "hash" es falso: lo importante es que no quede la contrasena tal cual
            const usuario = { id: usuarios.length + 1, ...datos, password_hash: `hash:${password.length}`, activo: true };
            // La contrasena queda aparte para que el auth falso pueda hacer login,
            // pero nunca sale en lo que devuelve el repo (igual que con el hash real)
            passwords.set(usuario.id, password);
            usuarios.push(usuario);
            return copia(usuario);
        },
        actualizarUsuario(id, cambios) {
            const usuario = usuarios.find(u => u.id === id);
            Object.assign(usuario, cambios);
            return copia(usuario);
        },

        // Solo para tests: ver lo guardado tal cual
        _datos: { unidades, items, usuarios, passwords, controles, resultados }
    };
}

module.exports = { crearRepoEnMemoria };
