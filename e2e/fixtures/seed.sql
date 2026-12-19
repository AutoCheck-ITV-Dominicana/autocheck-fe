BEGIN;
INSERT INTO autocheck."Center" ("Id", "Name", "Address", "Active")
VALUES
('10000000-0000-4000-8000-000000000001', 'Centro E2E', 'Santo Domingo', true),
('10000000-0000-4000-8000-000000000011', 'Santo Domingo Central', 'Av. John F. Kennedy #142, Distrito Nacional, Santo Domingo', true),
('10000000-0000-4000-8000-000000000012', 'Santo Domingo Este — Megacentro', 'Av. San Vicente de Paúl #88, Santo Domingo Este, Santo Domingo', true),
('10000000-0000-4000-8000-000000000013', 'Santiago Norte — Estrella Sadhalá', 'Av. Estrella Sadhalá #210, Santiago de los Caballeros, Santiago', true),
('10000000-0000-4000-8000-000000000014', 'La Romana Este — Circunvalación', 'Autopista del Coral Km 4, La Romana, La Romana', true),
('10000000-0000-4000-8000-000000000015', 'San Cristóbal Sur — 6 de Noviembre', 'Autopista 6 de Noviembre Km 22, San Cristóbal, San Cristóbal', true),
('10000000-0000-4000-8000-000000000016', 'Puerto Plata Costa — Luperón', 'Av. Manolo Tavárez Justo #19, San Felipe de Puerto Plata, Puerto Plata', true)
ON CONFLICT ("Id") DO NOTHING;
INSERT INTO autocheck."Ramp" ("Id", "CenterId", "Name", "Active")
VALUES
('10000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 'Rampa E2E', true),
('10000000-0000-4000-8000-000000000021', '10000000-0000-4000-8000-000000000011', 'Rampa Central A', true),
('10000000-0000-4000-8000-000000000022', '10000000-0000-4000-8000-000000000011', 'Rampa Central B', true),
('10000000-0000-4000-8000-000000000023', '10000000-0000-4000-8000-000000000012', 'Rampa Este 1', true),
('10000000-0000-4000-8000-000000000024', '10000000-0000-4000-8000-000000000012', 'Rampa Este 2', true),
('10000000-0000-4000-8000-000000000025', '10000000-0000-4000-8000-000000000013', 'Rampa Cibao 1', true),
('10000000-0000-4000-8000-000000000026', '10000000-0000-4000-8000-000000000013', 'Rampa Cibao 2', true),
('10000000-0000-4000-8000-000000000027', '10000000-0000-4000-8000-000000000014', 'Rampa Romana 1', true),
('10000000-0000-4000-8000-000000000028', '10000000-0000-4000-8000-000000000015', 'Rampa Sur 1', true),
('10000000-0000-4000-8000-000000000029', '10000000-0000-4000-8000-000000000015', 'Rampa Sur 2', true),
('10000000-0000-4000-8000-000000000030', '10000000-0000-4000-8000-000000000016', 'Rampa Costa 1', true)
ON CONFLICT ("Id") DO NOTHING;
INSERT INTO autocheck."CenterSchedule" ("CenterId", "Day", "Opens", "Closes")
SELECT c."Id", day, 0, 1440
FROM (VALUES
  ('10000000-0000-4000-8000-000000000001'::uuid),
  ('10000000-0000-4000-8000-000000000011'::uuid),
  ('10000000-0000-4000-8000-000000000012'::uuid),
  ('10000000-0000-4000-8000-000000000013'::uuid),
  ('10000000-0000-4000-8000-000000000014'::uuid),
  ('10000000-0000-4000-8000-000000000015'::uuid),
  ('10000000-0000-4000-8000-000000000016'::uuid)
) AS c("Id")
CROSS JOIN generate_series(0, 6) AS day
ON CONFLICT ("CenterId", "Day") DO NOTHING;

-- The CI checkout has account revisions; older local API checkouts do not.
SELECT EXISTS (
    SELECT FROM information_schema.columns
    WHERE table_schema = 'autocheck' AND table_name = 'UserAccount' AND column_name = 'Version'
) AS has_user_version
\gset
\if :has_user_version
\set account_version_column '"Version",'
\set account_version_value '1,'
\else
\set account_version_column ''
\set account_version_value ''
\endif

INSERT INTO autocheck."UserAccount" ("Id", "AuthId", "Email", "Name", "Phone", "Role", "Permissions", "CenterId", "Active", :account_version_column "SessionVersion", "PasswordResetPending")
VALUES
('11000000-0000-4000-8000-000000000001', '12000000-0000-4000-8000-000000000001', 'ciudadano1@example.test', 'Ciudadano E2E', '', 'Ciudadano', '{}', NULL, true, :account_version_value 0, false),
('11000000-0000-4000-8000-000000000002', '12000000-0000-4000-8000-000000000002', 'inspector1@example.test', 'Inspector SD Central', '', 'Inspector', '{}', '10000000-0000-4000-8000-000000000011', true, :account_version_value 0, false),
('11000000-0000-4000-8000-000000000003', '12000000-0000-4000-8000-000000000003', 'admin1@example.test', 'Administrador E2E', '', 'Administrador', '{usuarios.gestionar,centros.gestionar,reglas.gestionar,auditoria.consultar}', NULL, true, :account_version_value 0, false),
('11000000-0000-4000-8000-000000000011', '12000000-0000-4000-8000-000000000011', 'inspector.e2e@example.test', 'Inspector Centro E2E', '', 'Inspector', '{}', '10000000-0000-4000-8000-000000000001', true, :account_version_value 0, false),
('11000000-0000-4000-8000-000000000012', '12000000-0000-4000-8000-000000000012', 'inspector.este@example.test', 'Inspector SD Este', '', 'Inspector', '{}', '10000000-0000-4000-8000-000000000012', true, :account_version_value 0, false),
('11000000-0000-4000-8000-000000000013', '12000000-0000-4000-8000-000000000013', 'inspector.santiago@example.test', 'Inspector Santiago', '', 'Inspector', '{}', '10000000-0000-4000-8000-000000000013', true, :account_version_value 0, false),
('11000000-0000-4000-8000-000000000014', '12000000-0000-4000-8000-000000000014', 'inspector.romana@example.test', 'Inspector La Romana', '', 'Inspector', '{}', '10000000-0000-4000-8000-000000000014', true, :account_version_value 0, false),
('11000000-0000-4000-8000-000000000015', '12000000-0000-4000-8000-000000000015', 'inspector.sancristobal@example.test', 'Inspector San Cristóbal', '', 'Inspector', '{}', '10000000-0000-4000-8000-000000000015', true, :account_version_value 0, false),
('11000000-0000-4000-8000-000000000016', '12000000-0000-4000-8000-000000000016', 'inspector.puertoplata@example.test', 'Inspector Puerto Plata', '', 'Inspector', '{}', '10000000-0000-4000-8000-000000000016', true, :account_version_value 0, false)
ON CONFLICT ("Id") DO NOTHING;
COMMIT;
