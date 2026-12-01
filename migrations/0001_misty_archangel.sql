CREATE TABLE `ajustes` (
	`id` integer PRIMARY KEY NOT NULL,
	`ical_import_url` text,
	`ical_export_token` text NOT NULL,
	`sync_ultima_en` text,
	`sync_ultimo_resultado` text,
	`sync_ultimo_detalle` text,
	`sync_ultimos_eventos` integer,
	`airbnb_calificacion` integer,
	`airbnb_resenas` integer,
	`airbnb_url` text,
	`sello_superanfitrion` integer DEFAULT false NOT NULL,
	`sello_luxe` integer DEFAULT false NOT NULL,
	`actualizado_en` text NOT NULL,
	CONSTRAINT "ajustes_singleton_check" CHECK(id = 1),
	CONSTRAINT "ajustes_sync_resultado_check" CHECK(sync_ultimo_resultado IN ('ok', 'error')),
	CONSTRAINT "ajustes_calificacion_check" CHECK(airbnb_calificacion BETWEEN 0 AND 500),
	CONSTRAINT "ajustes_resenas_check" CHECK(airbnb_resenas >= 0)
);
--> statement-breakpoint
CREATE TABLE `bloqueos` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`origen` text NOT NULL,
	`llegada` text NOT NULL,
	`salida` text NOT NULL,
	`nota` text,
	`uid` text,
	`propuesta_id` integer,
	`tipo_airbnb` text,
	`creado_en` text NOT NULL,
	`actualizado_en` text NOT NULL,
	CONSTRAINT "bloqueos_origen_check" CHECK(origen IN ('manual', 'airbnb', 'propuesta')),
	CONSTRAINT "bloqueos_rango_check" CHECK(salida > llegada),
	CONSTRAINT "bloqueos_propuesta_check" CHECK((origen = 'propuesta') = (propuesta_id IS NOT NULL)),
	CONSTRAINT "bloqueos_tipo_airbnb_check" CHECK(tipo_airbnb IN ('reserva', 'no_disponible')),
	CONSTRAINT "bloqueos_airbnb_check" CHECK((origen = 'airbnb') = (tipo_airbnb IS NOT NULL))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `bloqueos_propuesta_id_unique` ON `bloqueos` (`propuesta_id`);--> statement-breakpoint
CREATE INDEX `bloqueos_llegada_salida_idx` ON `bloqueos` (`llegada`,`salida`);--> statement-breakpoint
CREATE INDEX `bloqueos_origen_idx` ON `bloqueos` (`origen`);--> statement-breakpoint
CREATE TABLE `liberaciones` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`llegada` text NOT NULL,
	`salida` text NOT NULL,
	`creado_en` text NOT NULL,
	CONSTRAINT "liberaciones_rango_check" CHECK(salida > llegada)
);
--> statement-breakpoint
CREATE INDEX `liberaciones_salida_idx` ON `liberaciones` (`salida`);--> statement-breakpoint
CREATE TABLE `resena_traducciones` (
	`resena_id` integer NOT NULL,
	`idioma` text NOT NULL,
	`texto` text,
	`estado` text NOT NULL,
	`actualizado_en` text NOT NULL,
	PRIMARY KEY(`resena_id`, `idioma`),
	CONSTRAINT "resena_traducciones_idioma_check" CHECK(idioma IN ('es', 'en', 'fr', 'de')),
	CONSTRAINT "resena_traducciones_estado_check" CHECK(estado IN ('automatica', 'revisada', 'pendiente', 'desactualizada'))
);
--> statement-breakpoint
CREATE TABLE `resenas` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`nombre` text NOT NULL,
	`fecha` text NOT NULL,
	`texto` text NOT NULL,
	`idioma_original` text NOT NULL,
	`visible` integer DEFAULT true NOT NULL,
	`orden` integer NOT NULL,
	`creado_en` text NOT NULL,
	`actualizado_en` text NOT NULL,
	CONSTRAINT "resenas_idioma_original_check" CHECK(idioma_original IN ('es', 'en', 'fr', 'de', 'otro'))
);
--> statement-breakpoint
CREATE INDEX `resenas_visible_orden_idx` ON `resenas` (`visible`,`orden`);--> statement-breakpoint
ALTER TABLE `propuestas` ADD `confirmada` integer DEFAULT false NOT NULL;
--> statement-breakpoint
INSERT INTO ajustes (id, ical_export_token, actualizado_en) VALUES (1, lower(hex(randomblob(24))), strftime('%Y-%m-%dT%H:%M:%fZ','now'));
