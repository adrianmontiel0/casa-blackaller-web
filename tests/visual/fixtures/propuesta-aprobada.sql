-- Approved-design fixture (change propuesta-documento-anticipo, task 5.2, design D-9): the proposal
-- behind /es/p/aprobadapropuestafixture, fully populated with the content the owner approved at gate
-- 4.6 (every section: itinerary, conceptos, incluye / no incluye, anticipo 50 % with a saldo date).
-- Unconfirmed, so it occupies no night. Idempotent: re-running it resets the row. Applied by
-- tests/visual/propuesta-documento.spec.ts through queryLocal (the running Worker's own D1).
INSERT INTO propuestas (slug, idioma, grupo, fechas, personas, noches, itinerario, conceptos, total, incluye, no_incluye, vigente_hasta, creado_en, actualizado_en, activa, confirmada, anticipo_pct, saldo_fecha)
VALUES ('aprobadapropuestafixture', 'es', 'Familia Documento (fixture)', '{"llegada":"2032-10-04","salida":"2032-10-07"}', 6, 3,
  '[{"titulo":"Llegada","texto":"Check-in desde las 15:00.\nCena en la terraza."},{"titulo":"Día libre","texto":"Mañana en la playa del residencial; tarde sin plan."},{"titulo":"Salida","texto":"Desayuno sin prisa. Check-out a las 11:00."}]',
  '[{"concepto":"Hospedaje · 3 noches","monto":600000,"moneda":"MXN"},{"concepto":"Traslados aeropuerto","monto":400000,"moneda":"MXN"}]',
  '{"monto":1000000,"moneda":"MXN"}', 'Hospedaje
Desayunos', 'Vuelos
Propinas', '2032-09-15', '2026-12-04T00:00:00.000Z', '2026-12-04T00:00:00.000Z', 1, 0, 50, '2032-09-20')
ON CONFLICT(slug) DO UPDATE SET
  idioma = excluded.idioma, grupo = excluded.grupo, fechas = excluded.fechas, personas = excluded.personas,
  noches = excluded.noches, itinerario = excluded.itinerario, conceptos = excluded.conceptos, total = excluded.total,
  incluye = excluded.incluye, no_incluye = excluded.no_incluye, vigente_hasta = excluded.vigente_hasta,
  activa = 1, confirmada = 0, anticipo_pct = excluded.anticipo_pct, saldo_fecha = excluded.saldo_fecha;
