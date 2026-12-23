CREATE TABLE `paquete_salidas` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`temporada_id` integer NOT NULL,
	`referencia` text DEFAULT '' NOT NULL,
	`inicio` text NOT NULL,
	`fin` text NOT NULL,
	`capacidad` integer,
	`plazas` integer,
	`estado` text DEFAULT 'borrador' NOT NULL,
	`precio_centavos` integer,
	`moneda` text,
	`modalidad` text,
	`publicar_precio` integer DEFAULT 0 NOT NULL,
	`visible` integer DEFAULT 0 NOT NULL,
	`notas` text,
	`creado_en` text NOT NULL,
	`actualizado_en` text NOT NULL,
	FOREIGN KEY (`temporada_id`) REFERENCES `paquete_temporadas`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "salida_estado" CHECK(estado IN ('borrador', 'disponible', 'agotada', 'cerrada', 'cancelada', 'finalizada')),
	CONSTRAINT "salida_fechas" CHECK(inicio IS date(inicio,'+0 days') AND fin IS date(fin,'+0 days') AND inicio <= fin),
	CONSTRAINT "salida_capacidad" CHECK(capacidad IS NULL OR (typeof(capacidad) = 'integer' AND capacidad BETWEEN 1 AND 9007199254740991)),
	CONSTRAINT "salida_plazas" CHECK(plazas IS NULL OR (typeof(plazas) = 'integer' AND plazas BETWEEN 0 AND coalesce(capacidad,9007199254740991))),
	CONSTRAINT "salida_visible" CHECK(visible IN (0,1) AND publicar_precio IN (0,1)),
	CONSTRAINT "salida_precio" CHECK((precio_centavos IS NULL AND moneda IS NULL AND modalidad IS NULL AND publicar_precio = 0)
    OR (typeof(precio_centavos) = 'integer' AND precio_centavos BETWEEN 0 AND 9007199254740991
      AND moneda IS NOT NULL AND moneda IN ('MXN','USD') AND modalidad IS NOT NULL AND modalidad IN ('persona','grupo')))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `salida_identidad` ON `paquete_salidas` (`temporada_id`,`inicio`,`fin`,lower(trim(referencia)));--> statement-breakpoint
CREATE TABLE `paquete_temporadas` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`paquete_id` integer NOT NULL,
	`anio` integer,
	`etiqueta` text DEFAULT '' NOT NULL,
	`estado` text DEFAULT 'borrador' NOT NULL,
	`visible` integer DEFAULT 0 NOT NULL,
	`notas` text,
	`orden` integer DEFAULT 0 NOT NULL,
	`creado_en` text NOT NULL,
	`actualizado_en` text NOT NULL,
	FOREIGN KEY (`paquete_id`) REFERENCES `paquetes`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "temporada_estado" CHECK(estado IN ('borrador', 'proximamente', 'por_confirmar', 'abierta', 'cerrada')),
	CONSTRAINT "temporada_anio" CHECK((anio IS NULL AND estado IN ('borrador','proximamente','cerrada'))
    OR (typeof(anio) = 'integer' AND anio BETWEEN 1000 AND 9999)),
	CONSTRAINT "temporada_orden" CHECK(typeof(orden) = 'integer' AND orden >= 0),
	CONSTRAINT "temporada_visible" CHECK(visible IN (0,1))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `temporada_identidad` ON `paquete_temporadas` (`paquete_id`,coalesce(anio,0),lower(trim(etiqueta)));--> statement-breakpoint
CREATE INDEX `temporada_orden_idx` ON `paquete_temporadas` (`paquete_id`,`orden`,`anio`);--> statement-breakpoint
ALTER TABLE `solicitudes` ADD `salida_id` integer REFERENCES paquete_salidas(id) ON DELETE RESTRICT;--> statement-breakpoint
CREATE INDEX `solicitudes_salida_id_idx` ON `solicitudes` (`salida_id`);--> statement-breakpoint
CREATE INDEX `solicitudes_paquete_idx` ON `solicitudes` (`paquete`);
--> statement-breakpoint
CREATE TRIGGER salida_anio_insert BEFORE INSERT ON paquete_salidas
WHEN NOT EXISTS (SELECT 1 FROM paquete_temporadas WHERE id = NEW.temporada_id AND anio = CAST(substr(NEW.inicio,1,4) AS INTEGER))
BEGIN
  SELECT RAISE(ABORT, 'salida_anio');
END;
--> statement-breakpoint
CREATE TRIGGER salida_anio_update BEFORE UPDATE OF inicio, temporada_id ON paquete_salidas
WHEN NEW.temporada_id <> OLD.temporada_id OR NOT EXISTS (
  SELECT 1 FROM paquete_temporadas WHERE id = NEW.temporada_id AND anio = CAST(substr(NEW.inicio,1,4) AS INTEGER)
)
BEGIN
  SELECT RAISE(ABORT, 'salida_anio');
END;
--> statement-breakpoint
CREATE TRIGGER temporada_anio_update BEFORE UPDATE OF anio, paquete_id ON paquete_temporadas
WHEN NEW.paquete_id <> OLD.paquete_id OR (NEW.anio IS NOT OLD.anio AND EXISTS (
  SELECT 1 FROM paquete_salidas WHERE temporada_id = OLD.id
))
BEGIN
  SELECT RAISE(ABORT, 'temporada_con_salidas');
END;
--> statement-breakpoint
-- Initial commercial announcements only. Never replace an owner's existing calendar.
INSERT INTO paquete_temporadas (paquete_id, anio, estado, visible, creado_en, actualizado_en)
SELECT p.id, CASE WHEN p.clave = 'pinturas-rupestres' THEN 2027 END,
  CASE WHEN p.clave = 'pinturas-rupestres' THEN 'por_confirmar' ELSE 'proximamente' END,
  1, strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')
FROM paquetes p
WHERE p.mundo = 'tierra' AND p.clave IN ('pinturas-rupestres','sierra-de-la-laguna','volcan-tres-virgenes')
AND NOT EXISTS (SELECT 1 FROM paquete_temporadas WHERE paquete_id = p.id);
