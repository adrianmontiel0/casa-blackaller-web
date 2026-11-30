CREATE TABLE `propuestas` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`slug` text NOT NULL,
	`idioma` text NOT NULL,
	`grupo` text,
	`fechas` text,
	`personas` integer,
	`noches` integer,
	`itinerario` text,
	`conceptos` text,
	`total` text,
	`incluye` text,
	`no_incluye` text,
	`vigente_hasta` text,
	`creado_en` text NOT NULL,
	`actualizado_en` text NOT NULL,
	`activa` integer DEFAULT true NOT NULL,
	CONSTRAINT "propuestas_idioma_check" CHECK(idioma IN ('es', 'en', 'fr', 'de'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `propuestas_slug_unique` ON `propuestas` (`slug`);--> statement-breakpoint
CREATE TABLE `solicitudes` (
	`id` text PRIMARY KEY NOT NULL,
	`creado_en` text NOT NULL,
	`origen` text NOT NULL,
	`idioma` text NOT NULL,
	`nombre` text NOT NULL,
	`correo` text NOT NULL,
	`telefono` text,
	`llegada` text NOT NULL,
	`salida` text NOT NULL,
	`huespedes` integer,
	`paquete` text,
	`propuesta_slug` text,
	`mensaje` text,
	`estado` text DEFAULT 'nueva' NOT NULL,
	`correo_error` text,
	CONSTRAINT "solicitudes_origen_check" CHECK(origen IN ('inicio', 'reservar', 'experiencias-agua', 'experiencias-tierra', 'propuesta')),
	CONSTRAINT "solicitudes_idioma_check" CHECK(idioma IN ('es', 'en', 'fr', 'de')),
	CONSTRAINT "solicitudes_estado_check" CHECK(estado IN ('nueva', 'respondida', 'confirmada', 'descartada'))
);
--> statement-breakpoint
CREATE INDEX `solicitudes_creado_en_idx` ON `solicitudes` (`creado_en`);--> statement-breakpoint
CREATE INDEX `solicitudes_estado_creado_en_idx` ON `solicitudes` (`estado`,`creado_en`);--> statement-breakpoint
CREATE INDEX `solicitudes_origen_creado_en_idx` ON `solicitudes` (`origen`,`creado_en`);