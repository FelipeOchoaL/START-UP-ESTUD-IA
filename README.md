# 🎟️ Turnito

**Fila virtual para negocios pequeños.** El cliente escanea un QR, pide su turno desde el celular y ve su número. Sin app, sin registro y sin hacer fila de pie.

> Problema: en la barbería, la oficina de admisiones o el taller, la gente espera de pie sin saber cuánto le falta, y el negocio no sabe cuántos vienen.
> Acción única: **pedir un turno**.

## Cómo funciona

1. El negocio pega un QR en la puerta.
2. El cliente lo abre, escribe nombre, trámite y celular, y pide el turno.
3. Turnito le responde con su número del día (`#7`) y muestra la fila de hoy.

### Datos que guarda

| Campo | Tipo | Ejemplo |
| --- | --- | --- |
| `nombre` | texto (2–60) | Laura Gómez |
| `tramite` | uno de una lista | Corte, Barba, Corte + barba |
| `celular` | 10 dígitos, empieza por 3 | 3001234567 |
| `fecha` | fecha, la pone la base de datos | 2026-12-05 |
| `creado_en` | timestamp, la pone la base de datos | 2026-12-05 09:41 |

### Reglas del negocio

| Regla | Dónde vive | Por qué ahí |
| --- | --- | --- |
| Nombre, trámite válido y celular colombiano | `api/src/validar.js` | Es una función pura: se prueba en CI sin base de datos |
| **Un solo turno por celular por día** | Índice `unique (celular, fecha)` en Postgres | Dos peticiones simultáneas no pueden saltarse la regla; solo la base de datos lo garantiza |

Si el mismo celular pide otro turno el mismo día, la API responde `409` con *"Ya tienes el turno #7 de hoy"*.

**Ojo con la zona horaria.** Supabase trabaja en UTC. Si `fecha` usara `current_date`, el "día" cambiaría a las 7:00 p. m. hora de Colombia. Por eso se calcula como `(now() at time zone 'America/Bogota')::date`.

## Arquitectura

```mermaid
flowchart LR
    U["Celular del cliente"] -- HTTPS --> V["Vercel<br/>frontend · API_URL"]
    V -- JSON --> R["Render<br/>API Express · DATABASE_URL"]
    R -- SQL --> S["Supabase<br/>PostgreSQL · RLS"]
    G["GitHub<br/>código · pruebas · deploy hook"] -. cada push .-> V
    G -. solo si pasan las pruebas .-> R
```

| Pieza | Plataforma | Carpeta |
| --- | --- | --- |
| Base de datos | Supabase (PostgreSQL) | `db/` |
| API | Render (Node.js + Express) | `api/` |
| Frontend | Vercel (HTML, CSS y JS sin frameworks) | `web/` |
| CI/CD | GitHub Actions + deploy hook de Render | `.github/workflows/` |

Solo la API habla con la base de datos. RLS está activo sin políticas, así que las llaves públicas de Supabase no pueden leer la tabla.

## API

| Método | Ruta | Qué hace | Respuestas |
| --- | --- | --- | --- |
| `GET` | `/salud` | Estado de la API, la base de datos y CORS | `200` |
| `GET` | `/api/turnos` | Fila de hoy, en orden de llegada | `200` |
| `POST` | `/api/turnos` | Pide un turno y devuelve su número | `201`, `400` (datos inválidos), `409` (ya tiene turno hoy) |

```json
// POST /api/turnos
{ "nombre": "Laura Gómez", "tramite": "Corte", "celular": "3001234567" }

// 201
{ "numero": 7, "nombre": "Laura Gómez", "tramite": "Corte", "fecha": "2026-12-05" }
```

El número de turno es la posición del registro entre los turnos del día.

## Variables de entorno

| Variable | Dónde | Qué es |
| --- | --- | --- |
| `DATABASE_URL` | Render | Cadena del **Session pooler** de Supabase (puerto 5432). Secreto |
| `CORS_ORIGIN` | Render | URL del frontend en Vercel, sin `/` al final |
| `API_URL` | Vercel | URL de la API en Render. Se lee al construir: si cambia, hay que redesplegar |
| `RENDER_DEPLOY_HOOK` | GitHub → Secrets | URL que dispara el despliegue en Render. Secreto |

## Despliegue

1. **Supabase**: crea un proyecto en East US (North Virginia), corre `db/turnito.sql` en el SQL Editor y copia la `DATABASE_URL` del Session pooler.
2. **Render**: crea un Web Service con Root Directory `api`, Build `npm ci`, Start `npm start` y Health Check `/salud`. Agrega `DATABASE_URL`.
3. **Vercel**: importa el repo con Root Directory `web`, preset `Other` y la variable `API_URL`.
4. **CORS**: en Render, agrega `CORS_ORIGIN` con la URL de Vercel.
5. **CI/CD**: guarda el deploy hook como secreto `RENDER_DEPLOY_HOOK`, pon Auto-Deploy en **Off** en Render y haz push. Las pruebas corren y, si pasan, Render despliega.

## Desarrollo local

```bash
cd api
npm ci
npm test                                  # pruebas de validación, sin base de datos
DATABASE_URL="postgresql://..." npm start # API en http://localhost:10000
```

## Límites conocidos

- La API gratuita de Render se duerme tras 15 minutos sin uso, así que la primera visita puede tardar casi un minuto.
- Por ahora no hay vista para el negocio: nadie marca un turno como *atendido*. Es el siguiente paso natural (`estado` + `PATCH /api/turnos/:id`).
- Los datos (nombre y celular) quedan en Virginia, EE. UU. Para clientes reales en Colombia aplica la ley de habeas data: hace falta un aviso de privacidad y una casilla de autorización.
