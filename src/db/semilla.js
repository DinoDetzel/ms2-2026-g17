// Carga inicial de unidades e items a partir de los checklists de public/js/data.js.
// Asi hay una sola fuente de los checklists: si se agrega una unidad en data.js,
// aparece en la base la proxima vez que arranca el servidor.

const { CONTROLES } = require("../../public/js/data");
const { nombreEnBase } = require("../../public/js/controles");

// Nombre que se guarda en la base: el mismo texto del boton de la grilla
// (U-1, MAT U-2, CENTRAL, DESTACAMENTO). La pantalla busca la unidad por este
// nombre, por eso las dos usan la misma funcion de controles.js.
function nombreDeUnidad(sector, clave) {
    return nombreEnBase(sector, clave);
}

// Convierte un item de data.js ({ cat, item, cant, tipo }) al formato de la tabla items.
// Las categorias se guardan sin espacios de mas (data.js tiene algunas con espacios al final).
function itemDeChecklist(control) {
    return {
        categoria: String(control.cat ?? "").trim(),
        descripcion: String(control.item ?? "").trim(),
        tipo: control.tipo || null,
        cantidad: control.cant ?? null
    };
}

// Agrega las unidades de CONTROLES que todavia no estan en la base, con sus items.
// Las que ya existen no se tocan: sus items pueden tener controles que los referencian.
// Devuelve cuantas unidades se agregaron.
function cargarUnidades(db, catalogo = CONTROLES) {
    const existe = db.prepare("SELECT 1 FROM unidades WHERE sector = ? AND clave = ?");
    const insertarUnidad = db.prepare("INSERT INTO unidades (sector, clave, nombre) VALUES (?, ?, ?)");
    const insertarItem = db.prepare(`
        INSERT INTO items (unidad_id, categoria, descripcion, tipo, cantidad)
        VALUES (@unidad_id, @categoria, @descripcion, @tipo, @cantidad)
    `);

    const cargar = db.transaction(() => {
        let agregadas = 0;
        for (const sector of Object.keys(catalogo)) {
            for (const [clave, lista] of Object.entries(catalogo[sector])) {
                if (existe.get(sector, clave)) continue;
                const { lastInsertRowid } = insertarUnidad.run(sector, clave, nombreDeUnidad(sector, clave));
                for (const control of lista) {
                    insertarItem.run({ unidad_id: Number(lastInsertRowid), ...itemDeChecklist(control) });
                }
                agregadas++;
            }
        }
        return agregadas;
    });

    return cargar();
}

module.exports = { cargarUnidades, nombreDeUnidad, itemDeChecklist };
