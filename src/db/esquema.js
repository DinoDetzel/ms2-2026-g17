// Esquema de la base SQLite. Se ejecuta cada vez que se abre la base:
// "IF NOT EXISTS" hace que no pase nada si las tablas ya estan creadas.
//
// Las fechas se guardan como texto ISO (2026-12-08T13:20:00.000Z): comparar
// ese texto equivale a comparar fechas, y el filtro por dia usa los 10 primeros caracteres.
// Los booleanos (activo, resuelto) son 0/1 en SQLite; el repo los devuelve como true/false.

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
    estado       TEXT    NOT NULL CHECK (estado IN ('bien', 'mal')),
    observacion  TEXT,
    resuelto     INTEGER NOT NULL DEFAULT 0,
    resuelto_por INTEGER REFERENCES usuarios (id)
);

CREATE INDEX IF NOT EXISTS idx_items_unidad ON items (unidad_id);
CREATE INDEX IF NOT EXISTS idx_controles_unidad_fecha ON controles (unidad_id, fecha);
CREATE INDEX IF NOT EXISTS idx_resultados_control ON resultados (control_id);
CREATE INDEX IF NOT EXISTS idx_resultados_pendientes ON resultados (estado, resuelto);
`;

module.exports = { ESQUEMA };
