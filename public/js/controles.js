// Funciones sin acceso al DOM. Se usan desde app.js en el navegador
// y desde los tests en Node, por eso reciben los datos por parametro.

const UNIDADES_ESPECIALES = ["CENTRAL", "DESTACAMENTO"];

function obtenerControles(catalogo, sector, id) {
    const lista = catalogo?.[sector]?.[id];
    if (!Array.isArray(lista)) {
        console.warn(`Sin controles definidos para ${sector} / ${id}`);
        return [];
    }
    return lista;
}

function esUnidadEspecial(id) {
    return UNIDADES_ESPECIALES.includes(String(id));
}

// Texto del boton de la grilla
function etiquetaBoton(id, prefijo) {
    return esUnidadEspecial(id) ? String(id) : prefijo + id;
}

// Titulo que se muestra arriba del checklist
function nombreUnidad(sector, id) {
    if (esUnidadEspecial(id)) return "MAT " + id;
    return sector === "AUTO" ? "UNIDAD " + id : "MAT U-" + id;
}

// Credenciales provisorias hasta que este el login real contra la API
// (POST /api/auth/login, ver docs/api.md). Estan en el navegador: no son seguras.
const CREDENCIALES_PROVISORIAS = { usuario: "admin", password: "admin1234" };

// Devuelve el nombre de usuario si usuario y contrasena son correctos, o null si no.
// Al usuario se le sacan los espacios de los extremos; a la contrasena no.
function validarLogin(usuario, password) {
    const u = (usuario ?? "").trim();
    if (u !== CREDENCIALES_PROVISORIAS.usuario || password !== CREDENCIALES_PROVISORIAS.password) {
        return null;
    }
    return u;
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = {
        obtenerControles,
        esUnidadEspecial,
        etiquetaBoton,
        nombreUnidad,
        validarLogin
    };
}
