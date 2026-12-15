// Doble de prueba del auth (parte [1], src/auth). Misma interfaz que el real:
// login(usuario, password) -> token | null, requiereLogin y requiereRol(...roles).
// El "token" es simplemente "token-<id de usuario>": alcanza para probar las rutas.

function crearAuthFalso(repo) {
    function login(usuario, password) {
        const u = repo._datos.usuarios.find(x => x.usuario === usuario);
        if (!u || !u.activo || repo._datos.passwords.get(u.id) !== password) return null;
        return `token-${u.id}`;
    }

    function requiereLogin(req, res, next) {
        const [tipo, token] = (req.headers.authorization || "").split(" ");
        const id = tipo === "Bearer" && /^token-\d+$/.test(token) ? Number(token.slice(6)) : null;
        const usuario = id && repo._datos.usuarios.find(u => u.id === id && u.activo);
        if (!usuario) return res.status(401).json({ status: "error", message: "Sesion invalida o vencida" });
        const { id: uid, usuario: nombreUsuario, nombre, apellido, rol } = usuario;
        req.usuario = { id: uid, usuario: nombreUsuario, nombre, apellido, rol };
        next();
    }

    function requiereRol(...roles) {
        return (req, res, next) => {
            if (!roles.includes(req.usuario.rol)) {
                return res.status(403).json({ status: "error", message: "No tenes permiso para esta accion" });
            }
            next();
        };
    }

    return { login, requiereLogin, requiereRol };
}

module.exports = { crearAuthFalso };
