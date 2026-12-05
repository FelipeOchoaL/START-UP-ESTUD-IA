# Reparto de misiones · Turnito

El checklist del taller es de la plantilla genérica. En Turnito cambian tres cosas:

- **No hay `VARIANTE`.** En Render solo va `DATABASE_URL`.
- **La ruta es `/api/turnos`,** no `/api/registros`.
- **El SQL es `db/turnito.sql`.**

Las misiones van en cadena: cada una necesita un dato de la anterior. Mientras esperan, cada persona deja lista su parte para no perder tiempo.

## 🟢 Persona 1 · Misión 1 · Supabase (base de datos)

1. Crear el proyecto en la región **East US (North Virginia)**.
2. SQL Editor → pegar todo `db/turnito.sql` → **Run**.
3. Revisar en Table Editor que la tabla `turnos` tenga 3 filas.
4. Connect → **Session pooler** (puerto 5432) → copiar la `DATABASE_URL` con la contraseña puesta.

**Entrega:** la `DATABASE_URL` a la persona 2, **por mensaje privado** y no en el grupo, porque es secreta.

## 🔵 Persona 2 · Misión 2 · Render (API)

**Mientras espera:** crear la cuenta en Render, conectar GitHub y dejar armado el Web Service:

- Root Directory `api`
- Build `npm ci`
- Start `npm start`
- Health Check `/salud`
- Región Virginia

**Cuando reciba la `DATABASE_URL`:**

1. Agregarla como variable de entorno y desplegar.
2. Revisar que `https://<api>.onrender.com/salud` diga `"baseDeDatos": "conectada"`.
3. Revisar que `/api/turnos` muestre los 3 turnos.

**Entrega:** la URL de Render a la persona 3.

## 🟣 Persona 3 · Misión 3 · Vercel (frontend)

**Mientras espera:** crear la cuenta en Vercel e importar el repo con Root Directory `web` y Framework preset `Other`.

**Cuando reciba la URL de Render:**

1. Agregar `API_URL` (sin `/` al final) y desplegar. Si después cambia `API_URL`, hay que hacer **Redeploy**.
2. Abrir la página y revisar que las 3 luces estén en verde.
3. Pedir un turno desde el celular y comprobar que aparezca su número.

**Entrega:** la URL de Vercel a la persona 2, que la pone en Render como `CORS_ORIGIN` (sin `/` al final).

## 🟠 Persona 4 · Misión 4 · GitHub Actions (pipeline)

**Mientras espera:** revisar `.github/workflows/ci.yml`, que ya está completo y no tiene espacios por llenar, y pedir acceso de colaborador al repo si no lo tiene.

**Cuando la API esté en Render:**

1. Junto con la persona 2: en Render, **Settings → Deploy Hook**, copiar la URL.
2. En GitHub: **Settings → Secrets and variables → Actions** → crear `RENDER_DEPLOY_HOOK`.
3. En Render: poner **Auto-Deploy en Off**.
4. Hacer un push (o **Actions → Run workflow**) y revisar que todo quede en verde y que Render despliegue.
5. **Romper la app:** en `api/src/validar.js` cambiar `/^3\d{9}$/` por `/^3\d{8}$/` y hacer push. Las pruebas fallan y Render **no** despliega.
6. **Arreglarla:** devolver el cambio, hacer push y comprobar que vuelve a verde.

## Para tener en cuenta

- **La fila muestra solo los turnos de hoy.** Si se corre el SQL un día y se prueba otro, `/api/turnos` sale vacío. Eso no es un error; para tener otra vez las 3 filas de ejemplo basta con volver a correr el SQL.
- **La primera visita a Render puede tardar casi un minuto,** porque el plan gratis se duerme.
- **Si son 3 personas:** la persona 2 también hace la Misión 4, porque ya tiene acceso a Render.
