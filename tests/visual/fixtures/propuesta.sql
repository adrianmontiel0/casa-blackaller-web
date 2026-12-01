-- Parity fixture (task 8.4, R01-1): the proposal behind /<lang>/p/paritypropuestafixture01.
-- Every content column is NULL, so the public page renders the approved template's [placeholders]
-- exactly as propuesta-privada.html at 6ae98cd. Active and without expiry. Idempotent: re-running it
-- resets the row. Applied by the :8787 webServer before the Worker starts (playwright.config.ts).
INSERT INTO propuestas (slug, idioma, grupo, fechas, personas, noches, itinerario, conceptos, total, incluye, no_incluye, vigente_hasta, creado_en, actualizado_en, activa)
VALUES ('paritypropuestafixture01', 'es', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '2026-11-27T19:00:00.000Z', '2026-11-27T19:00:00.000Z', 1)
ON CONFLICT(slug) DO UPDATE SET
  idioma = 'es', grupo = NULL, fechas = NULL, personas = NULL, noches = NULL, itinerario = NULL, conceptos = NULL,
  total = NULL, incluye = NULL, no_incluye = NULL, vigente_hasta = NULL, activa = 1, confirmada = 0;
