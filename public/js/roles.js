// Roles y usuarios, sin acceso al DOM.

const ROLES = ["bombero", "encargado", "admin"];
const LARGO_MINIMO_PASSWORD = 8;

const PERMISOS = {
    control: ROLES,                   // hacer controles
    historial: ROLES,                 // ver el historial
    pendientes: ROLES,                // ver los pendientes
    resolver: ["encargado", "admin"], // resolver un pendiente
    usuarios: ["admin"]               // administrar usuarios
};

// true si el rol puede ver esa opción.
function puedeVer(rol, opcion) {
    const roles = Object.prototype.hasOwnProperty.call(PERMISOS, opcion) ? PERMISOS[opcion] : null;
    return Array.isArray(roles) && roles.includes(rol);
}

function puedeCambiarUsuario(usuario, yo) {
    return Boolean(usuario && yo) && usuario.id !== yo.id;
}

// Arma el cuerpo de POST /api/usuarios con lo cargado en el formulario.
function armarNuevoUsuario(datos) {
    const d = datos || {};
    const texto = (valor) => (typeof valor === "string" ? valor.trim() : "");

    const cuerpo = {
        usuario: texto(d.usuario),
        nombre: texto(d.nombre),
        apellido: texto(d.apellido),
        password: typeof d.password === "string" ? d.password : "",
        rol: d.rol
    };

    if (!cuerpo.usuario) return { error: "Ingresá el nombre de usuario." };
    if (!cuerpo.nombre) return { error: "Ingresá el nombre." };
    if (!cuerpo.apellido) return { error: "Ingresá el apellido." };
    if (cuerpo.password.length < LARGO_MINIMO_PASSWORD) {
        return { error: `La contraseña tiene que tener al menos ${LARGO_MINIMO_PASSWORD} caracteres.` };
    }
    if (!ROLES.includes(cuerpo.rol)) return { error: "Elegí un rol." };
    return { cuerpo };
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = { ROLES, PERMISOS, puedeVer, puedeCambiarUsuario, armarNuevoUsuario };
}
