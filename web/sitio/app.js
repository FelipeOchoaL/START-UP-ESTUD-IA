// Frontend de Turnito. Sin frameworks: HTML, CSS y JavaScript puro.
// Habla solo con la API (API_URL); la API es la única que toca la base de datos.

const CONFIG = window.CONFIG || { API_URL: "", VERSION: "local" };
const API = CONFIG.API_URL;

const $ = (id) => document.getElementById(id);

function luz(pieza, estado) {
  $(`pieza-${pieza}`).querySelector(".luz").className = `luz ${estado}`;
}

function diagnosticar(texto) {
  $("diagnostico").hidden = !texto;
  $("diagnostico").textContent = texto || "";
}

// fetch con aviso: el plan gratuito de Render "duerme" la API y tarda en despertar
async function pedir(ruta, opciones) {
  const aviso = setTimeout(() => {
    diagnosticar("Despertando la API… En el plan gratuito de Render puede tardar hasta un minuto la primera vez.");
  }, 3000);
  try {
    const respuesta = await fetch(API + ruta, opciones);
    const cuerpo = await respuesta.json().catch(() => ({}));
    return { ok: respuesta.ok, estado: respuesta.status, cuerpo };
  } finally {
    clearTimeout(aviso);
  }
}

async function revisarSalud() {
  if (!API) {
    luz("api", "mal");
    diagnosticar("Falta API_URL. En Vercel: Settings → Environment Variables → API_URL = la dirección de la API en Render. Luego vuelve a desplegar (Redeploy).");
    return false;
  }
  try {
    const { cuerpo } = await pedir("/salud");
    luz("api", "ok");
    $("versiones").textContent = `frontend ${CONFIG.VERSION} · API ${cuerpo.version}`;
    if (cuerpo.baseDeDatos === "conectada") {
      luz("db", "ok");
      diagnosticar("");
    } else {
      luz("db", "mal");
      diagnosticar(`La API responde, pero la base de datos no: ${cuerpo.baseDeDatos}. Revisa DATABASE_URL en Render.`);
    }
    return true;
  } catch (err) {
    luz("api", "mal");
    diagnosticar(`No se pudo llamar la API en ${API}. Causas comunes: API_URL mal escrita, la API no ha terminado de desplegar en Render, o CORS_ORIGIN en Render no coincide con la dirección de este sitio (${location.origin}).`);
    return false;
  }
}

function hora(iso) {
  return new Date(iso).toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit", timeZone: "America/Bogota" });
}

async function cargarFila() {
  const { ok, cuerpo } = await pedir("/api/turnos");
  const lista = $("lista");
  lista.innerHTML = "";
  if (!ok) {
    luz("db", "mal");
    diagnosticar(cuerpo.error || "No se pudo leer la fila de hoy.");
    return;
  }
  if (!cuerpo.turnos.length) {
    lista.innerHTML = "<li class='vacio'>Hoy aún no hay turnos. ¡Pide el primero!</li>";
    return;
  }
  for (const turno of cuerpo.turnos) {
    const item = document.createElement("li");
    const titulo = document.createElement("strong");
    const numero = document.createElement("span");
    numero.className = "numero";
    numero.textContent = `#${turno.numero}`;
    titulo.append(numero, turno.nombre); // texto plano: nunca se interpreta como HTML
    const detalle = document.createElement("span");
    detalle.textContent = `${turno.tramite} · pidió a las ${hora(turno.creado_en)}`;
    item.append(titulo, detalle);
    lista.append(item);
  }
}

function mostrarMiTurno(numero, detalle) {
  $("mi-turno").hidden = false;
  $("mi-numero").textContent = `#${numero}`;
  $("mi-detalle").textContent = detalle;
}

$("formulario").addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const datos = Object.fromEntries(new FormData(evento.target));
  const mensaje = $("mensaje");
  const boton = evento.target.querySelector("button");
  mensaje.className = "mensaje";
  mensaje.textContent = "Pidiendo tu turno…";
  boton.disabled = true;

  try {
    const { ok, estado, cuerpo } = await pedir("/api/turnos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(datos),
    });

    if (ok) {
      mostrarMiTurno(cuerpo.numero, `${cuerpo.nombre} · ${cuerpo.tramite}`);
      mensaje.classList.add("exito");
      mensaje.textContent = "¡Listo! Guarda tu número y espera a que te llamen.";
      evento.target.reset();
      cargarFila();
    } else {
      if (estado === 409 && cuerpo.numero) mostrarMiTurno(cuerpo.numero, "Ya lo habías pedido hoy");
      mensaje.classList.add("error");
      mensaje.textContent = cuerpo.error || "No se pudo pedir el turno.";
    }
  } catch (err) {
    mensaje.classList.add("error");
    mensaje.textContent = "No hay conexión con la API. Intenta de nuevo en un momento.";
  } finally {
    boton.disabled = false;
  }
});

(async function iniciar() {
  $("versiones").textContent = `frontend ${CONFIG.VERSION} · API ?`;
  if (await revisarSalud()) await cargarFila();
})();
