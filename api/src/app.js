// API de Turnito
//
// Rutas:
//   GET  /salud        ¿la API está viva? ¿llega a la base de datos? (health check de Render)
//   GET  /api/turnos   fila de hoy, en orden de llegada
//   POST /api/turnos   pide un turno y devuelve su número (201, 400 o 409)
//
// Variables de entorno (en Render, nunca en el código):
//   DATABASE_URL   cadena del Session pooler de Supabase
//   CORS_ORIGIN    URL del frontend en Vercel, sin "/" al final
//   PORT           la pone Render automáticamente

const express = require("express");
const cors = require("cors");
const { validar, limpiar } = require("./validar");

const SIN_BASE = "La API no tiene base de datos: falta DATABASE_URL en Render";

function crearApp({ db, origenesPermitidos = [], version = "local" }) {
  const app = express();
  app.use(express.json());
  app.use(cors({ origin: origenesPermitidos.length ? origenesPermitidos : "*" }));

  app.get("/", (req, res) => {
    res.json({ mensaje: "API de Turnito. Prueba /salud o /api/turnos" });
  });

  app.get("/salud", async (req, res) => {
    let baseDeDatos = "sin configurar (falta DATABASE_URL)";
    if (db) {
      try {
        await db.probar();
        baseDeDatos = "conectada";
      } catch (err) {
        baseDeDatos = `sin conexión: ${err.message}`;
      }
    }
    // Siempre 200: la API está viva aunque la base de datos falle (así Render no la reinicia en bucle)
    res.json({
      estado: "ok",
      version,
      baseDeDatos,
      cors: origenesPermitidos.length ? origenesPermitidos : "abierto a cualquier origen",
    });
  });

  app.get("/api/turnos", async (req, res) => {
    if (!db) return res.status(503).json({ error: SIN_BASE });
    try {
      res.json({ turnos: await db.listarHoy() });
    } catch (err) {
      res.status(500).json({ error: explicarError(err) });
    }
  });

  app.post("/api/turnos", async (req, res) => {
    const errores = validar(req.body);
    if (errores.length) return res.status(400).json({ error: errores.join(". "), errores });
    if (!db) return res.status(503).json({ error: SIN_BASE });

    const datos = limpiar(req.body);
    try {
      res.status(201).json(await db.crear(datos));
    } catch (err) {
      if (err.code === "23505") {
        // Un solo turno por celular por día: lo garantiza el índice unique (celular, fecha)
        const numero = await db.numeroDeHoy(datos.celular).catch(() => null);
        return res.status(409).json({
          error: numero ? `Ya tienes el turno #${numero} de hoy` : "Ya tienes un turno hoy",
          numero,
        });
      }
      res.status(500).json({ error: explicarError(err) });
    }
  });

  return app;
}

// Traduce los errores de PostgreSQL a mensajes claros
function explicarError(err) {
  console.error("[base de datos]", err.code || "", err.message);
  if (err.code === "42P01") return 'La tabla "turnos" no existe. ¿Ejecutaste db/turnito.sql en Supabase?';
  if (err.code === "28P01") return "Supabase rechazó la contraseña. Revisa DATABASE_URL en Render.";
  if (err.code === "23514") return "Los datos no cumplen las reglas de la base de datos.";
  return `Error de la base de datos: ${err.message}`;
}

module.exports = { crearApp, explicarError };
