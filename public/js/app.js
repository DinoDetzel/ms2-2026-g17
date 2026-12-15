// Arranque de index.html: crea el cliente de la API y conecta las pantallas.

/* global crearApi, borrarSesionVieja, mostrarAviso, mensajeDeError, pantallaLogin, pantallaMenu, pantallaControl, pantallaUsuarios */

let usuarioActivo = null;

const api = crearApi({
    alVencerSesion: () => salir("Tu sesión venció. Volvé a ingresar.")
});

async function entrar() {
    const respuesta = await api.yo();
    if (!respuesta.ok) {
        if (respuesta.status !== 401) salir(mensajeDeError(respuesta, "No se pudo iniciar sesión."));
        return;
    }
    usuarioActivo = respuesta.cuerpo;
    pantallaMenu.mostrarUsuario(usuarioActivo);
    pantallaMenu.mostrar();
}

function salir(motivo) {
    api.cerrarSesion();
    usuarioActivo = null;
    pantallaControl.reiniciar();
    pantallaLogin.mostrar(motivo);
}

function volverAlMenu() {
    pantallaMenu.mostrar();
}

function iniciarApp() {
    pantallaLogin.iniciar({ api, alIngresar: entrar });
    pantallaMenu.iniciar({
        alElegirSector: (sector) => pantallaControl.abrir(sector),
        alAbrirUsuarios: () => pantallaUsuarios.abrir(),
        alSalir: () => salir()
    });
    pantallaControl.iniciar({ api, alVolver: volverAlMenu });
    pantallaUsuarios.iniciar({ api, alVolver: volverAlMenu, obtenerUsuario: () => usuarioActivo });

    borrarSesionVieja();
    if (!api.haySesion()) return pantallaLogin.mostrar();
    entrar().catch(() => {
        pantallaLogin.mostrar();
        mostrarAviso("No se pudo conectar con el servidor.", "error");
    });
}

iniciarApp();
