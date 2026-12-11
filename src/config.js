// Configuracion del servidor que sale de las variables de entorno (ver .env.example).

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const RAIZ = path.join(__dirname, "..");
const RUTA_ENV = path.join(RAIZ, ".env");
const RUTA_DB_POR_DEFECTO = path.join(RAIZ, "datos", "bomberos.db");

// Carga el archivo .env de la raiz del proyecto, si existe.
// Las variables que ya estan definidas en la terminal tienen prioridad sobre el archivo.
function cargarEnv(ruta = RUTA_ENV) {
    if (fs.existsSync(ruta)) process.loadEnvFile(ruta);
}

// Ruta de la base. Una ruta relativa en DB_RUTA se toma desde la raiz del proyecto:
// asi funciona igual si el servidor se inicia desde otra carpeta.
function rutaDb(env = {}) {
    return env.DB_RUTA ? path.resolve(RAIZ, env.DB_RUTA) : RUTA_DB_POR_DEFECTO;
}

// Secreto con el que se firman los tokens de sesion.
// Si no esta en el entorno se inventa uno al azar: funciona, pero al reiniciar el
// servidor todas las sesiones se cierran. En produccion hay que definir JWT_SECRETO.
function leerSecreto(env = {}) {
    if (env.JWT_SECRETO) return { secreto: env.JWT_SECRETO, generado: false };
    return { secreto: crypto.randomBytes(32).toString("hex"), generado: true };
}

module.exports = { RUTA_DB_POR_DEFECTO, cargarEnv, rutaDb, leerSecreto };
