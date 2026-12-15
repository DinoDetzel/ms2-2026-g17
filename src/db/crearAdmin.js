// Crea el usuario admin inicial. Hace falta una sola vez: /api/usuarios solo lo
// puede usar un admin, asi que sin este primer usuario nadie podria crear a los demas.
//
// Uso (la contrasena va por variable de entorno o en .env, para que no quede en el codigo):
//   ADMIN_PASSWORD='una-clave-larga' npm run crear-admin
// Opcionales: ADMIN_USUARIO (por defecto "admin"), ADMIN_NOMBRE, ADMIN_APELLIDO, DB_RUTA.

const { validarNuevoUsuario } = require("../validaciones");

// Devuelve { creado, usuario } o { error }. No pisa un usuario que ya existe.
function crearAdminInicial(repo, { usuario = "admin", password, nombre = "Administrador", apellido = "Sistema" } = {}) {
    const datos = { usuario: String(usuario).trim(), nombre, apellido, password, rol: "admin" };
    const error = validarNuevoUsuario(datos);
    if (error) return { error };

    if (repo.buscarUsuario(datos.usuario)) {
        return { error: `Ya existe un usuario "${datos.usuario}": no se crea de nuevo` };
    }
    // eslint-disable-next-line no-unused-vars
    const { password_hash, ...creado } = repo.crearUsuario(datos);
    return { creado: true, usuario: creado };
}

if (require.main === module) {
    const { crearRepo } = require("./index");
    const { cargarEnv, rutaDb } = require("../config");

    cargarEnv();
    const repo = crearRepo(rutaDb(process.env));
    const resultado = crearAdminInicial(repo, {
        usuario: process.env.ADMIN_USUARIO || undefined,
        password: process.env.ADMIN_PASSWORD,
        nombre: process.env.ADMIN_NOMBRE || undefined,
        apellido: process.env.ADMIN_APELLIDO || undefined
    });
    repo.cerrar();

    if (resultado.error) {
        console.error(`No se creo el admin: ${resultado.error}`);
        if (!process.env.ADMIN_PASSWORD) {
            console.error("Pasa la contrasena asi: ADMIN_PASSWORD='una-clave-larga' npm run crear-admin");
        }
        process.exitCode = 1;
    } else {
        console.log(`Admin creado: ${resultado.usuario.usuario} (id ${resultado.usuario.id})`);
    }
}

module.exports = { crearAdminInicial };
