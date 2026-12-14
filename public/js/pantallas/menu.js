// Menu principal (sectores) y barra superior con el usuario logueado.

/* global mostrarPantalla, mostrarAviso, nombreParaMostrar */
/* exported pantallaMenu */

const pantallaMenu = (() => {
    const $ = (id) => document.getElementById(id);

    return {
        iniciar({ alElegirSector, alSalir }) {
            for (const boton of document.querySelectorAll("[data-sector]")) {
                boton.addEventListener("click", () => {
                    const sector = boton.dataset.sector;
                    if (sector === "ELEC") return mostrarAviso("El sector Electricidad todavía está en construcción.");
                    alElegirSector(sector);
                });
            }
            $("btn-salir").addEventListener("click", alSalir);
        },

        mostrarUsuario(usuario) {
            $("nombre-usuario").textContent = nombreParaMostrar(usuario);
            $("rol-usuario").textContent = usuario.rol;
            $("barra").hidden = false;
        },

        mostrar() {
            mostrarPantalla("pantalla-menu");
        }
    };
})();
