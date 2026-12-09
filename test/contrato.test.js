// Corre los tests de contrato contra las implementaciones que existen hoy.
// Cuando este src/db y src/auth (parte [1]) se agrega una linea por cada uno, por ejemplo:
//   probarContratoRepo("SQLite en memoria", () => crearRepo(":memory:"));
// y si pasa, la API funciona con la base real sin tocar las rutas.

const { probarContratoRepo } = require("./contrato/repo");
const { probarContratoAuth } = require("./contrato/auth");
const { crearRepoEnMemoria } = require("./dobles/repoEnMemoria");
const { crearAuthFalso } = require("./dobles/authFalso");

probarContratoRepo("repo en memoria (doble)", () => crearRepoEnMemoria());

probarContratoAuth("auth falso (doble)", () => {
    const repo = crearRepoEnMemoria();
    return { repo, auth: crearAuthFalso(repo) };
});
