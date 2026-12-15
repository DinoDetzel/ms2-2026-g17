// Formato unico de error para toda la API: { status: "error", message }
function responderError(res, codigo, mensaje) {
    return res.status(codigo).json({ status: "error", message: mensaje });
}

module.exports = { responderError };
