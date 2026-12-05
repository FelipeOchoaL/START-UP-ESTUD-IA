// Conexión a PostgreSQL en Supabase y las consultas de Turnito.
// La contraseña nunca va en el código: se lee de DATABASE_URL (variable de entorno en Render).

const { Pool, types } = require("pg");

// Las fechas (tipo DATE) llegan como texto "2026-12-05", sin horas ni zonas horarias
types.setTypeParser(1082, (valor) => valor);

// "Hoy" en Colombia, no en UTC
const HOY = "(now() at time zone 'America/Bogota')::date";

function crearBaseDeDatos(urlConexion) {
  if (!urlConexion) return null; // la API arranca igual y avisa en /salud

  const pool = new Pool({
    connectionString: urlConexion,
    ssl: { rejectUnauthorized: false }, // Supabase exige conexión cifrada
    max: 3, // pocas conexiones: el plan gratuito tiene un límite
  });
  pool.on("error", (err) => console.error("[base de datos]", err.message));

  return {
    async probar() {
      await pool.query("select 1");
    },

    // Fila de hoy en orden de llegada. El celular no sale de la API.
    async listarHoy() {
      const { rows } = await pool.query(
        `select row_number() over (order by id)::int as numero, nombre, tramite, creado_en
           from turnos where fecha = ${HOY} order by id`
      );
      return rows;
    },

    // Guarda el turno y devuelve su número: su posición entre los turnos del día
    async crear({ nombre, tramite, celular }) {
      const { rows } = await pool.query(
        `with nuevo as (
           insert into turnos (nombre, tramite, celular) values ($1, $2, $3)
           returning id, nombre, tramite, fecha
         )
         select (select count(*) from turnos t where t.fecha = nuevo.fecha and t.id < nuevo.id)::int + 1 as numero,
                nombre, tramite, fecha
           from nuevo`,
        [nombre, tramite, celular]
      );
      return rows[0];
    },

    // Número que ya tiene un celular hoy (para el mensaje del 409)
    async numeroDeHoy(celular) {
      const { rows } = await pool.query(
        `select numero from (
           select celular, row_number() over (order by id)::int as numero
             from turnos where fecha = ${HOY}
         ) fila where celular = $1`,
        [celular]
      );
      return rows[0] ? rows[0].numero : null;
    },
  };
}

module.exports = { crearBaseDeDatos };
