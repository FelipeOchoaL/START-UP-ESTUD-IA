// Reglas de validación de un turno, ANTES de tocar la base de datos.
// Función pura: se prueba en CI sin base de datos (test/validar.test.js).
// Devuelve una lista de errores. Lista vacía = el turno está bien.

const TRAMITES = ["Corte", "Barba", "Corte + barba"];

function validar(datos) {
  const errores = [];
  const entrada = datos || {};

  const nombre = String(entrada.nombre ?? "").trim();
  if (nombre.length < 2 || nombre.length > 60) {
    errores.push("El nombre debe tener entre 2 y 60 caracteres");
  }

  if (!TRAMITES.includes(entrada.tramite)) {
    errores.push(`El trámite debe ser uno de: ${TRAMITES.join(", ")}`);
  }

  const celular = String(entrada.celular ?? "").replace(/\s+/g, "");
  if (!/^3\d{9}$/.test(celular)) {
    errores.push("El celular debe tener 10 dígitos y empezar por 3");
  }

  return errores;
}

// Deja solo los campos conocidos, ya limpios (lo demás que llegue se ignora)
function limpiar(datos) {
  const entrada = datos || {};
  return {
    nombre: String(entrada.nombre ?? "").trim(),
    tramite: entrada.tramite,
    celular: String(entrada.celular ?? "").replace(/\s+/g, ""),
  };
}

module.exports = { validar, limpiar, TRAMITES };
