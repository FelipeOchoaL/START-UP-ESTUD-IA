// Pruebas de las reglas de validación. Se corren con: npm test
// No necesitan base de datos ni internet: por eso GitHub Actions las corre en segundos.

const { test } = require("node:test");
const assert = require("node:assert");
const { validar, limpiar, TRAMITES } = require("../src/validar");

const valido = { nombre: "Laura Gómez", tramite: "Corte", celular: "3001234567" };

test("acepta un turno completo", () => {
  assert.deepStrictEqual(validar(valido), []);
});

test("acepta todos los trámites de la lista", () => {
  for (const tramite of TRAMITES) assert.deepStrictEqual(validar({ ...valido, tramite }), []);
});

test("rechaza un turno vacío con un error por campo", () => {
  assert.strictEqual(validar({}).length, 3);
  assert.strictEqual(validar(undefined).length, 3);
});

test("el nombre debe tener entre 2 y 60 caracteres", () => {
  assert.strictEqual(validar({ ...valido, nombre: "L" }).length, 1);
  assert.strictEqual(validar({ ...valido, nombre: "   " }).length, 1);
  assert.strictEqual(validar({ ...valido, nombre: "a".repeat(61) }).length, 1);
  assert.deepStrictEqual(validar({ ...valido, nombre: "Lu" }), []);
});

test("rechaza un trámite que no está en la lista", () => {
  assert.strictEqual(validar({ ...valido, tramite: "Tinte" }).length, 1);
});

test("el celular debe ser colombiano: 10 dígitos y empieza por 3", () => {
  assert.strictEqual(validar({ ...valido, celular: "300123456" }).length, 1);
  assert.strictEqual(validar({ ...valido, celular: "30012345678" }).length, 1);
  assert.strictEqual(validar({ ...valido, celular: "6011234567" }).length, 1);
  assert.strictEqual(validar({ ...valido, celular: "300abc4567" }).length, 1);
  assert.deepStrictEqual(validar({ ...valido, celular: "300 123 4567" }), []);
});

test("limpiar quita espacios y descarta campos desconocidos", () => {
  const limpio = limpiar({ nombre: "  Laura ", tramite: "Barba", celular: "300 123 4567", admin: true });
  assert.deepStrictEqual(limpio, { nombre: "Laura", tramite: "Barba", celular: "3001234567" });
});
