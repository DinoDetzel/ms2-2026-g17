// Repositorio sobre SQLite (better-sqlite3). Implementa la interfaz de docs/api.md
// ("Interfaz interna") y pasa los mismos tests de contrato que el doble en memoria
// (test/contrato/repo.js).
//
// better-sqlite3 es sincronico: las funciones devuelven el valor directamente.
// Las rutas usan await igual, asi que no cambia nada para ellas.

const fs = require("fs");
const path = require("path");
const Database = require("better-sqlite3");
const bcrypt = require("bcryptjs");
const { ESQUEMA, migrar } = require("./esquema");
const { cargarUnidades } = require("./semilla");

const RONDAS_HASH = 10;

// SQLite guarda los booleanos como 0/1: la API los devuelve como true/false
function conBooleanos(fila, campos) {
    if (!fila) return null;
    const copia = { ...fila };
    for (const campo of campos) copia[campo] = Boolean(copia[campo]);
    return copia;
}

const usuarioDeFila = fila => conBooleanos(fila, ["activo"]);
const resultadoDeFila = fila => conBooleanos(fila, ["resuelto"]);

// Abre (o crea) la base y devuelve el repo.
//   ruta: archivo de la base, o ":memory:" para una base que vive solo en memoria (tests)
//   opciones.cargarDatos: cargar unidades e items de data.js (por defecto si)
//   opciones.rondasHash: costo de bcrypt (en los tests se baja para que corran rapido)
function crearRepo(ruta = ":memory:", { cargarDatos = true, rondasHash = RONDAS_HASH } = {}) {
    if (ruta !== ":memory:") fs.mkdirSync(path.dirname(ruta), { recursive: true });

    const db = new Database(ruta);
    db.pragma("foreign_keys = ON");
    if (ruta !== ":memory:") db.pragma("journal_mode = WAL");
    db.exec(ESQUEMA);
    migrar(db);
    if (cargarDatos) cargarUnidades(db);

    const sql = {
        unidades: db.prepare("SELECT id, sector, nombre FROM unidades ORDER BY id"),
        unidadesDeSector: db.prepare("SELECT id, sector, nombre FROM unidades WHERE sector = ? ORDER BY id"),
        unidad: db.prepare("SELECT id, sector, nombre FROM unidades WHERE id = ?"),
        items: db.prepare(`
            SELECT id, unidad_id, categoria, descripcion, tipo, cantidad
            FROM items WHERE unidad_id = ? ORDER BY id
        `),
        ultimoKm: db.prepare(`
            SELECT km FROM controles
            WHERE unidad_id = ? AND km IS NOT NULL
            ORDER BY fecha DESC, id DESC LIMIT 1
        `),
        insertarControl: db.prepare(`
            INSERT INTO controles (unidad_id, usuario_id, fecha, km, combustible)
            VALUES (@unidad_id, @usuario_id, @fecha, @km, @combustible)
        `),
        insertarResultado: db.prepare(`
            INSERT INTO resultados (control_id, item_id, estado, valor, observacion)
            VALUES (@control_id, @item_id, @estado, @valor, @observacion)
        `),
        // Los filtros opcionales van como NULL: "? IS NULL OR ..." los ignora.
        // substr(fecha, 1, 10) es el dia (AAAA-MM-DD), asi los dias limite se incluyen.
        controles: db.prepare(`
            SELECT id, unidad_id, usuario_id, fecha, km, combustible FROM controles
            WHERE (@unidad IS NULL OR unidad_id = @unidad)
              AND (@desde IS NULL OR substr(fecha, 1, 10) >= @desde)
              AND (@hasta IS NULL OR substr(fecha, 1, 10) <= @hasta)
            ORDER BY fecha, id
        `),
        control: db.prepare("SELECT id, unidad_id, usuario_id, fecha, km, combustible FROM controles WHERE id = ?"),
        resultadosDeControl: db.prepare(`
            SELECT id, control_id, item_id, estado, valor, observacion, resuelto, resuelto_por
            FROM resultados WHERE control_id = ? ORDER BY id
        `),
        pendientes: db.prepare(`
            SELECT r.id, r.control_id, r.item_id, r.estado, r.valor, r.observacion, r.resuelto, r.resuelto_por, c.unidad_id
            FROM resultados r JOIN controles c ON c.id = r.control_id
            WHERE r.estado = 'mal' AND r.resuelto = 0
              AND (@unidad IS NULL OR c.unidad_id = @unidad)
            ORDER BY r.id
        `),
        resultado: db.prepare(`
            SELECT id, control_id, item_id, estado, valor, observacion, resuelto, resuelto_por
            FROM resultados WHERE id = ?
        `),
        resolver: db.prepare("UPDATE resultados SET resuelto = 1, resuelto_por = ? WHERE id = ?"),
        usuarios: db.prepare("SELECT * FROM usuarios ORDER BY id"),
        usuario: db.prepare("SELECT * FROM usuarios WHERE usuario = ?"),
        usuarioPorId: db.prepare("SELECT * FROM usuarios WHERE id = ?"),
        insertarUsuario: db.prepare(`
            INSERT INTO usuarios (usuario, nombre, apellido, password_hash, rol)
            VALUES (@usuario, @nombre, @apellido, @password_hash, @rol)
        `),
        cambiarRol: db.prepare("UPDATE usuarios SET rol = ? WHERE id = ?"),
        cambiarActivo: db.prepare("UPDATE usuarios SET activo = ? WHERE id = ?")
    };

    // El control y todos sus resultados se guardan juntos: si algo falla no queda nada a medias
    const guardarControlEnTransaccion = db.transaction(({ resultados, ...control }) => {
        const controlId = Number(sql.insertarControl.run(control).lastInsertRowid);
        for (const r of resultados) {
            sql.insertarResultado.run({ control_id: controlId, estado: null, valor: null, observacion: null, ...r });
        }
        return controlId;
    });

    const actualizarUsuarioEnTransaccion = db.transaction((id, { rol, activo }) => {
        if (rol !== undefined) sql.cambiarRol.run(rol, id);
        if (activo !== undefined) sql.cambiarActivo.run(activo ? 1 : 0, id);
    });

    return {
        listarUnidades({ sector } = {}) {
            return sector ? sql.unidadesDeSector.all(sector) : sql.unidades.all();
        },
        buscarUnidad(id) {
            return sql.unidad.get(id) ?? null;
        },
        listarItems(unidadId) {
            return sql.items.all(unidadId);
        },
        ultimoKm(unidadId) {
            return sql.ultimoKm.get(unidadId)?.km ?? null;
        },
        guardarControl({ unidad_id, usuario_id, fecha, km = null, combustible = null, resultados }) {
            return guardarControlEnTransaccion({ unidad_id, usuario_id, fecha, km, combustible, resultados });
        },
        buscarControles({ unidad, desde, hasta } = {}) {
            return sql.controles.all({ unidad: unidad ?? null, desde: desde ?? null, hasta: hasta ?? null });
        },
        buscarControl(id) {
            const control = sql.control.get(id);
            if (!control) return null;
            return { ...control, resultados: sql.resultadosDeControl.all(id).map(resultadoDeFila) };
        },
        listarPendientes({ unidad } = {}) {
            return sql.pendientes.all({ unidad: unidad ?? null }).map(resultadoDeFila);
        },
        buscarResultado(id) {
            return resultadoDeFila(sql.resultado.get(id));
        },
        resolverPendiente(id, usuarioId) {
            sql.resolver.run(usuarioId, id);
        },
        listarUsuarios() {
            return sql.usuarios.all().map(usuarioDeFila);
        },
        buscarUsuario(usuario) {
            return usuarioDeFila(sql.usuario.get(usuario));
        },
        buscarUsuarioPorId(id) {
            return usuarioDeFila(sql.usuarioPorId.get(id));
        },
        // La contrasena nunca se guarda: solo su hash con bcrypt
        crearUsuario({ usuario, nombre, apellido, password, rol }) {
            const password_hash = bcrypt.hashSync(password, rondasHash);
            const { lastInsertRowid } = sql.insertarUsuario.run({ usuario, nombre, apellido, password_hash, rol });
            return usuarioDeFila(sql.usuarioPorId.get(Number(lastInsertRowid)));
        },
        actualizarUsuario(id, cambios) {
            actualizarUsuarioEnTransaccion(id, cambios);
            return usuarioDeFila(sql.usuarioPorId.get(id));
        },

        cerrar() {
            db.close();
        }
    };
}

module.exports = { crearRepo };
