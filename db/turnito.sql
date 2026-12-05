-- Turnito · tabla "turnos"
-- Cómo usarlo:
--   1. En Supabase abre "SQL Editor" y crea una consulta nueva (New query).
--   2. Pega TODO este archivo y presiona "Run".
--   3. Debe decir "Success. No rows returned". Revisa la tabla en "Table Editor".
-- Puedes correrlo otra vez: borra la tabla y la crea de nuevo con los datos de ejemplo.

drop table if exists turnos;

create table turnos (
  id         bigint generated always as identity primary key,              -- orden de llegada
  creado_en  timestamptz not null default now(),
  -- Supabase trabaja en UTC: con current_date el "día" cambiaría a las 7:00 p. m. en Colombia
  fecha      date not null default (now() at time zone 'America/Bogota')::date,
  nombre     text not null check (char_length(nombre) between 2 and 60),
  tramite    text not null check (tramite in ('Corte', 'Barba', 'Corte + barba')),
  celular    text not null check (celular ~ '^3[0-9]{9}$')
);

-- Regla del negocio: un solo turno por celular por día.
-- Solo la base de datos lo garantiza aunque lleguen dos peticiones al mismo tiempo.
alter table turnos add constraint turnos_celular_dia_unico unique (celular, fecha);

-- Seguridad: RLS activo SIN políticas. Las llaves públicas de Supabase no pueden leer ni escribir.
-- Solo la API entra, porque se conecta con el usuario dueño de la base de datos (DATABASE_URL).
alter table turnos enable row level security;

-- Datos de ejemplo para que la fila de hoy no arranque vacía
insert into turnos (nombre, tramite, celular) values
  ('Laura Gómez', 'Corte', '3001234567'),
  ('Andrés Restrepo', 'Corte + barba', '3109876543'),
  ('Camila Ríos', 'Barba', '3205551234');
