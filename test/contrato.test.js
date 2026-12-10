// Corre los tests de contrato contra todas las implementaciones del repo y del auth:
// los dobles de prueba y los reales. Si los reales pasan, la API funciona con la
// base real sin tocar las rutas.

const { probarContratoRepo } = require("./contrato/repo");
const { probarContratoAuth } = require("./contrato/auth");
const { crearRepoEnMemoria } = require("./dobles/repoEnMemoria");
const { crearAuthFalso } = require("./dobles/authFalso");
const { crearRepo } = require("../src/db");

// rondasHash bajo: bcrypt con el costo real hace que los tests tarden mucho
const repoSqlite = () => crearRepo(":memory:", { rondasHash: 4 });

probarContratoRepo("repo en memoria (doble)", () => crearRepoEnMemoria());
probarContratoRepo("SQLite en memoria", repoSqlite);

probarContratoAuth("auth falso (doble)", () => {
    const repo = crearRepoEnMemoria();
    return { repo, auth: crearAuthFalso(repo) };
});
