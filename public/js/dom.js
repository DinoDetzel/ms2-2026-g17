// Ayudas para dibujar que usan todas las pantallas de index.html.

/* exported crearElemento, mostrarPantalla, mostrarAviso, mensajeDeError */

// Crea un elemento con clase y texto opcionales.
function crearElemento(etiqueta, clase, texto) {
    const elemento = document.createElement(etiqueta);
    if (clase) elemento.className = clase;
    if (texto !== undefined && texto !== null) elemento.textContent = texto;
    return elemento;
}

// Muestra una sola pantalla y oculta las demás
function mostrarPantalla(id) {
    for (const pantalla of document.querySelectorAll(".pantalla")) {
        pantalla.hidden = pantalla.id !== id;
    }
    window.scrollTo(0, 0);
}

let temporizadorAviso = null;
function mostrarAviso(texto, tipo = "info") {
    const aviso = document.getElementById("aviso");
    aviso.textContent = texto;
    aviso.className = `aviso aviso-${tipo}`;
    aviso.hidden = false;
    clearTimeout(temporizadorAviso);
    temporizadorAviso = setTimeout(() => { aviso.hidden = true; }, tipo === "error" ? 6000 : 4000);
}

// Texto para mostrar a partir de una respuesta de la API o de una excepción de fetch.
function mensajeDeError(respuestaOError, porDefecto) {
    if (respuestaOError instanceof TypeError) return "No se pudo conectar con el servidor.";
    if (respuestaOError && respuestaOError.status === 403) return "Tu usuario no tiene permiso para esto.";
    const cuerpo = respuestaOError && respuestaOError.cuerpo;
    return (cuerpo && cuerpo.message) || porDefecto;
}
