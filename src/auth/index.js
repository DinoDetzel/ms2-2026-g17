// Login y permisos (parte [1], src/auth). Implementa la interfaz de docs/api.md
// y pasa los tests de contrato de test/contrato/auth.js.
//
// - login: compara la contrasena con el hash de la base (bcryptjs) y entrega un JWT.
// - requiereLogin: valida el JWT y vuelve a leer el usuario de la base en cada pedido.
//   Asi, si un admin da de baja a alguien o le cambia el rol, vale en el momento,
//   sin esperar a que el token se venza.
// - requiereRol: deja pasar solo a los roles indicados.

const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { responderError } = require("../routes/respuestas");

const DURACION_TOKEN = "12h"; // una guardia larga; despues hay que volver a entrar

function crearAuth(repo, { secreto, duracion = DURACION_TOKEN } = {}) {
    if (typeof secreto !== "string" || secreto.length === 0) {
        throw new Error("crearAuth necesita un secreto para firmar los tokens");
    }

    async function login(usuario, password) {
        const encontrado = await repo.buscarUsuario(usuario);
        if (!encontrado || !encontrado.activo) return null;
        if (!(await bcrypt.compare(password, encontrado.password_hash))) return null;
        return jwt.sign({ sub: String(encontrado.id) }, secreto, { expiresIn: duracion });
    }

    async function requiereLogin(req, res, next) {
        const [tipo, token] = (req.headers.authorization || "").split(" ");
        let id = null;
        if (tipo === "Bearer" && token) {
            try {
                id = Number(jwt.verify(token, secreto).sub);
            } catch {
                id = null; // firma invalida, token vencido o mal formado
            }
        }

        const usuario = id ? await repo.buscarUsuarioPorId(id) : null;
        if (!usuario || !usuario.activo) return responderError(res, 401, "Sesion invalida o vencida");

        const { usuario: nombreUsuario, nombre, apellido, rol } = usuario;
        req.usuario = { id: usuario.id, usuario: nombreUsuario, nombre, apellido, rol };
        next();
    }

    function requiereRol(...roles) {
        return (req, res, next) => {
            if (!req.usuario || !roles.includes(req.usuario.rol)) {
                return responderError(res, 403, "No tenes permiso para esta accion");
            }
            next();
        };
    }

    return { login, requiereLogin, requiereRol };
}

module.exports = { crearAuth };
