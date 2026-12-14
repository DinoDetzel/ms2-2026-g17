// Menu principal (sectores) y barra superior con el usuario logueado.

/* global mostrarPantalla, mostrarAviso, puedeVer, nombreParaMostrar */
/* exported pantallaMenu */

const pantallaMenu = (() => {
    const $ = (id) => document.getElementById(id);

    function aplicarPermisos(rol) {
        for (const elemento of document.querySelectorAll("[data-permiso]")) {
            elemento.hidden = !puedeVer(rol, elemento.dataset.permiso);
        }
    }

    return {
        iniciar({ alElegirSector, alAbrirUsuarios, alSalir }) {
            for (const boton of document.querySelectorAll("[data-sector]")) {
                boton.addEventListener("click", () => {
                    const sector = boton.dataset.sector;
                    if (sector === "ELEC") return mostrarAviso("El sector Electricidad todavía está en construcción.");
                    alElegirSector(sector);
                });
            }
            $("btn-usuarios").addEventListener("click", alAbrirUsuarios);
            $("btn-salir").addEventListener("click", alSalir);
        },

        mostrarUsuario(usuario) {
            $("nombre-usuario").textContent = nombreParaMostrar(usuario);
            $("rol-usuario").textContent = usuario.rol;
            $("barra").hidden = false;
            aplicarPermisos(usuario.rol);
        },

        mostrar() {
            mostrarPantalla("pantalla-menu");
        }
    };
})();
