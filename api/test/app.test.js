// Pruebas de las rutas de la API con una base de datos FALSA en memoria.
// Así se prueba la API sin depender de Supabase.

const { test, before, after } = require("node:test");
const assert = require("node:assert");
const { crearApp } = require("../src/app");

// Base de datos de mentiras: imita la regla unique (celular, fecha) de db/turnito.sql
function baseFalsa() {
  const filas = [];
  return {
    filas,
    probar: async () => {},
    listarHoy: async () => filas.map(({ celular, ...resto }, i) => ({ numero: i + 1, ...resto })),
    crear: async ({ nombre, tramite, celular }) => {
      if (filas.some((f) => f.celular === celular)) {
        throw Object.assign(new Error("duplicate key"), { code: "23505" });
      }
      filas.push({ nombre, tramite, celular });
      return { numero: filas.length, nombre, tramite, fecha: "2026-12-05" };
    },
    numeroDeHoy: async (celular) => filas.findIndex((f) => f.celular === celular) + 1 || null,
  };
}

let servidor;
let url;
const db = baseFalsa();

before(async () => {
  servidor = crearApp({ db }).listen(0);
  await new Promise((r) => servidor.once("listening", r));
  url = `http://127.0.0.1:${servidor.address().port}`;
});
after(() => servidor.close());

const pedir = (ruta, cuerpo) =>
  fetch(url + ruta, cuerpo ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) } : {});

test("/salud responde ok y ve la base de datos", async () => {
  const r = await pedir("/salud");
  assert.strictEqual(r.status, 200);
  const cuerpo = await r.json();
  assert.strictEqual(cuerpo.estado, "ok");
  assert.strictEqual(cuerpo.baseDeDatos, "conectada");
});

test("un turno inválido responde 400 y no toca la base de datos", async () => {
  const r = await pedir("/api/turnos", { nombre: "Laura" });
  assert.strictEqual(r.status, 400);
  assert.strictEqual(db.filas.length, 0);
});

test("un turno válido responde 201 con su número", async () => {
  const r = await pedir("/api/turnos", { nombre: "Laura Gómez", tramite: "Corte", celular: "3001234567" });
  assert.strictEqual(r.status, 201);
  const cuerpo = await r.json();
  assert.strictEqual(cuerpo.numero, 1);
  assert.strictEqual(cuerpo.nombre, "Laura Gómez");
});

test("el mismo celular el mismo día responde 409 con su número", async () => {
  await pedir("/api/turnos", { nombre: "Andrés", tramite: "Barba", celular: "3109876543" });
  const r = await pedir("/api/turnos", { nombre: "Laura otra vez", tramite: "Barba", celular: "300 123 4567" });
  assert.strictEqual(r.status, 409);
  assert.strictEqual((await r.json()).error, "Ya tienes el turno #1 de hoy");
});

test("la fila de hoy sale en orden y sin celulares", async () => {
  const { turnos } = await (await pedir("/api/turnos")).json();
  assert.deepStrictEqual(turnos.map((t) => t.numero), [1, 2]);
  assert.ok(turnos.every((t) => t.celular === undefined));
});

test("sin DATABASE_URL la API sigue viva y lo dice en /salud", async () => {
  const sinBase = crearApp({ db: null }).listen(0);
  await new Promise((r) => sinBase.once("listening", r));
  const base = `http://127.0.0.1:${sinBase.address().port}`;
  const salud = await (await fetch(`${base}/salud`)).json();
  const turnos = await fetch(`${base}/api/turnos`);
  sinBase.close();
  assert.match(salud.baseDeDatos, /falta DATABASE_URL/);
  assert.strictEqual(turnos.status, 503);
});
