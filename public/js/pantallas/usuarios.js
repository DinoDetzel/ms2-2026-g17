// Pantalla de administracion de usuarios (solo admin).

/* global ROLES, puedeCambiarUsuario, armarNuevoUsuario, nombreParaMostrar,
   crearElemento, mostrarPantalla, mostrarAviso, mensajeDeError */
/* exported pantallaUsuarios */

const pantallaUsuarios = (() => {
    let api = null;
    let obtenerYo = () => null;

    const $ = (id) => document.getElementById(id);

    function mostrarError(id, texto) {
        $(id).textContent = texto || "";
        $(id).hidden = !texto;
    }

    async function cargarLista() {
        const lista = $("lista-usuarios");
        mostrarError("error-usuarios", null);
        lista.replaceChildren(crearElemento("li", "mensaje-lista", "Cargando usuarios..."));
        try {
            const respuesta = await api.listarUsuarios();
            if (!respuesta.ok) {
                lista.replaceChildren();
                return mostrarError("error-usuarios", mensajeDeError(respuesta, "No se pudieron cargar los usuarios."));
            }
            // Activos primero y despues por apellido
            const usuarios = [...respuesta.cuerpo].sort((a, b) =>
                Number(b.activo) - Number(a.activo) || String(a.apellido).localeCompare(String(b.apellido), "es"));
            $("cantidad-usuarios").textContent = `${usuarios.filter(u => u.activo).length} activos de ${usuarios.length}`;
            lista.replaceChildren(...usuarios.map(filaUsuario));
        } catch (error) {
            lista.replaceChildren();
            mostrarError("error-usuarios", mensajeDeError(error, "No se pudieron cargar los usuarios."));
        }
    }

    function filaUsuario(usuario) {
        const yo = obtenerYo();
        const editable = puedeCambiarUsuario(usuario, yo);

        const fila = crearElemento("li", `fila-usuario${usuario.activo ? "" : " de-baja"}`);
        const datos = crearElemento("div", "datos-usuario");
        datos.append(
            crearElemento("strong", "", nombreParaMostrar(usuario)),
            crearElemento("span", "usuario-login", `@${usuario.usuario}`)
        );
        if (!usuario.activo) datos.append(crearElemento("span", "etiqueta etiqueta-baja", "Dado de baja"));
        if (!editable) datos.append(crearElemento("span", "etiqueta", "Vos"));

        const selectRol = crearElemento("select", "campo-select");
        selectRol.setAttribute("aria-label", `Rol de ${usuario.usuario}`);
        for (const rol of ROLES) {
            const opcion = crearElemento("option", "", rol);
            opcion.value = rol;
            opcion.selected = rol === usuario.rol;
            selectRol.appendChild(opcion);
        }
        selectRol.disabled = !editable || !usuario.activo;
        selectRol.addEventListener("change", () => cambiarRol(usuario, selectRol));

        const botonEstado = crearElemento("button", `boton ${usuario.activo ? "boton-peligro" : "boton-secundario"}`,
            usuario.activo ? "Dar de baja" : "Reactivar");
        botonEstado.type = "button";
        botonEstado.hidden = !editable;
        botonEstado.addEventListener("click", () => cambiarEstado(usuario, botonEstado));

        const acciones = crearElemento("div", "acciones-usuario");
        acciones.append(selectRol, botonEstado);
        fila.append(datos, acciones);
        return fila;
    }

    async function actualizar(usuario, cambios, textoOk) {
        try {
            const respuesta = await api.actualizarUsuario(usuario.id, cambios);
            if (!respuesta.ok) {
                mostrarAviso(mensajeDeError(respuesta, "No se pudo actualizar el usuario."), "error");
                return false;
            }
            mostrarAviso(textoOk, "ok");
            return true;
        } catch (error) {
            mostrarAviso(mensajeDeError(error, "No se pudo actualizar el usuario."), "error");
            return false;
        }
    }

    async function cambiarRol(usuario, select) {
        select.disabled = true;
        const ok = await actualizar(usuario, { rol: select.value }, `${usuario.usuario} ahora es ${select.value}.`);
        if (!ok) select.value = usuario.rol;
        await cargarLista();
    }

    async function cambiarEstado(usuario, boton) {
        if (usuario.activo && !window.confirm(`¿Dar de baja a ${nombreParaMostrar(usuario)}? No va a poder ingresar.`)) return;
        boton.disabled = true;
        const ok = await actualizar(usuario, { activo: !usuario.activo },
            usuario.activo ? `${usuario.usuario} quedó dado de baja.` : `${usuario.usuario} se reactivó.`);
        if (!ok) boton.disabled = false;
        await cargarLista();
    }

    async function crearUsuario(evento) {
        evento.preventDefault();
        const form = $("form-usuario");
        const { cuerpo, error } = armarNuevoUsuario({
            usuario: form.elements.usuario.value,
            nombre: form.elements.nombre.value,
            apellido: form.elements.apellido.value,
            password: form.elements.password.value,
            rol: form.elements.rol.value
        });
        if (error) return mostrarError("error-alta", error);

        const boton = $("btn-crear-usuario");
        boton.disabled = true;
        mostrarError("error-alta", null);
        try {
            const respuesta = await api.crearUsuario(cuerpo);
            if (!respuesta.ok) return mostrarError("error-alta", mensajeDeError(respuesta, "No se pudo crear el usuario."));
            form.reset();
            mostrarAviso(`Usuario ${respuesta.cuerpo.usuario} creado.`, "ok");
            await cargarLista();
        } catch (err) {
            mostrarError("error-alta", mensajeDeError(err, "No se pudo crear el usuario."));
        } finally {
            boton.disabled = false;
        }
    }

    return {
        iniciar(deps) {
            api = deps.api;
            obtenerYo = deps.obtenerUsuario;
            $("volver-usuarios").addEventListener("click", deps.alVolver);
            $("form-usuario").addEventListener("submit", crearUsuario);
        },

        abrir() {
            mostrarError("error-alta", null);
            mostrarPantalla("pantalla-usuarios");
            cargarLista();
        }
    };
})();
