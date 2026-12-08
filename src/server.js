const { crearApp } = require("./app");

const PORT = process.env.PORT || 3000;

// Cuando esten la base de datos y el login (src/db y src/auth) se pasan aca:
// crearApp({ repo, auth }). Mientras tanto la app sirve el frontend y /api/health.
const app = crearApp();

app.listen(PORT, () => {
    console.log(`Servidor ejecutandose en http://localhost:${PORT}`);
});
