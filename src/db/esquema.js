// Esquema de la base SQLite. Se ejecuta cada vez que se abre la base:
// "IF NOT EXISTS" hace que no pase nada si las tablas ya estan creadas.
//
// Las fechas se guardan como texto ISO (2026-12-08T13:20:00.000Z): comparar
// ese texto equivale a comparar fechas, y el filtro por dia usa los 10 primeros caracteres.
// Los booleanos (activo, resuelto) son 0/1 en SQLite; el repo los devuelve como true/false.
//
// resultados: los items comunes llevan estado (bien/mal) y valor NULL; los de tipo
// "combustible" (nivel) y "escritura" (un dato escrito) llevan valor y estado NULL.

const ESQUEMA = `
CREATE TABLE IF NOT EXISTS unidades (
    id      INTEGER PRIMARY KEY,
    sector  TEXT    NOT NULL CHECK (sector IN ('AUTO', 'MAT')),
    -- clave con la que la unidad aparece en public/js/data.js ("1", "CENTRAL"...)
    clave   TEXT    NOT NULL,
    nombre  TEXT    NOT NULL,
    UNIQUE (sector, clave)
);

CREATE TABLE IF NOT EXISTS items (
    id          INTEGER PRIMARY KEY,
    unidad_id   INTEGER NOT NULL REFERENCES unidades (id),
    categoria   TEXT    NOT NULL,
    descripcion TEXT    NOT NULL,
    tipo        TEXT    CHECK (tipo IN ('combustible', 'escritura')),
    cantidad    TEXT
);

CREATE TABLE IF NOT EXISTS usuarios (
    id            INTEGER PRIMARY KEY,
    usuario       TEXT    NOT NULL UNIQUE,
    nombre        TEXT    NOT NULL,
    apellido      TEXT    NOT NULL,
    password_hash TEXT    NOT NULL,
    rol           TEXT    NOT NULL CHECK (rol IN ('bombero', 'encargado', 'admin')),
    activo        INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS controles (
    id          INTEGER PRIMARY KEY,
    unidad_id   INTEGER NOT NULL REFERENCES unidades (id),
    usuario_id  INTEGER NOT NULL REFERENCES usuarios (id),
    fecha       TEXT    NOT NULL,
    km          INTEGER,
    combustible TEXT
);

CREATE TABLE IF NOT EXISTS resultados (
    id           INTEGER PRIMARY KEY,
    control_id   INTEGER NOT NULL REFERENCES controles (id),
    item_id      INTEGER NOT NULL REFERENCES items (id),
    estado       TEXT    CHECK (estado IN ('bien', 'mal')),
    valor        TEXT,
    observacion  TEXT,
    resuelto     INTEGER NOT NULL DEFAULT 0,
    resuelto_por INTEGER REFERENCES usuarios (id)
);

CREATE INDEX IF NOT EXISTS idx_items_unidad ON items (unidad_id);
CREATE INDEX IF NOT EXISTS idx_controles_unidad_fecha ON controles (unidad_id, fecha);
CREATE INDEX IF NOT EXISTS idx_resultados_control ON resultados (control_id);
CREATE INDEX IF NOT EXISTS idx_resultados_pendientes ON resultados (estado, resuelto);
`;

// Bases creadas antes de que existiera resultados.valor: tienen estado NOT NULL y
// SQLite no deja cambiar eso con ALTER TABLE, asi que se rearma la tabla copiando
// los datos. Despues se vuelve a correr el esquema para recrear los indices.
function migrar(db) {
    const columnas = db.pragma("table_info(resultados)").map(c => c.name);
    if (columnas.includes("valor")) return;

    db.transaction(() => {
        db.exec(`
            CREATE TABLE resultados_nueva (
                id           INTEGER PRIMARY KEY,
                control_id   INTEGER NOT NULL REFERENCES controles (id),
                item_id      INTEGER NOT NULL REFERENCES items (id),
                estado       TEXT    CHECK (estado IN ('bien', 'mal')),
                valor        TEXT,
                observacion  TEXT,
                resuelto     INTEGER NOT NULL DEFAULT 0,
                resuelto_por INTEGER REFERENCES usuarios (id)
            );
            INSERT INTO resultados_nueva (id, control_id, item_id, estado, observacion, resuelto, resuelto_por)
                SELECT id, control_id, item_id, estado, observacion, resuelto, resuelto_por FROM resultados;
            DROP TABLE resultados;
            ALTER TABLE resultados_nueva RENAME TO resultados;
        `);
        db.exec(ESQUEMA);
    })();
}

module.exports = { ESQUEMA, migrar };
