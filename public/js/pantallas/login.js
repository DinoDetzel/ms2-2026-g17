// Pantalla de login: usuario + contraseña contra POST /api/auth/login.

/* global mostrarPantalla, mensajeDeError */
/* exported pantallaLogin */

const pantallaLogin = (() => {
    let api = null;
    let alIngresar = () => {};

    const $ = (id) => document.getElementById(id);

    function mostrarError(texto) {
        $("error-login").textContent = texto || "";
        $("error-login").hidden = !texto;
    }

    async function ingresar(evento) {
        evento.preventDefault();
        const usuario = $("usuario-login").value.trim();
        const campoPassword = $("password-login");
        if (!usuario || !campoPassword.value) return mostrarError("Ingresá usuario y contraseña.");

        const boton = $("btn-ingresar");
        boton.disabled = true;
        boton.textContent = "Ingresando...";
        mostrarError(null);
        try {
            const respuesta = await api.login(usuario, campoPassword.value);
            if (!respuesta.ok) {
                campoPassword.value = "";
                return mostrarError(respuesta.status === 401
                    ? "Usuario o contraseña incorrectos."
                    : mensajeDeError(respuesta, "No se pudo iniciar sesión."));
            }
            campoPassword.value = "";
            await alIngresar();
        } catch (error) {
            mostrarError(mensajeDeError(error, "No se pudo iniciar sesión."));
        } finally {
            boton.disabled = false;
            boton.textContent = "Ingresar";
        }
    }

    return {
        iniciar(deps) {
            api = deps.api;
            alIngresar = deps.alIngresar;
            $("form-login").addEventListener("submit", ingresar);
        },
        mostrar(motivo) {
            $("barra").hidden = true;
            mostrarError(motivo);
            mostrarPantalla("pantalla-login");
            $("usuario-login").focus();
        }
    };
})();
