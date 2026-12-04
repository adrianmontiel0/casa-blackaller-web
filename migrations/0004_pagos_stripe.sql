CREATE TABLE `pagos_stripe` (
	`event_id` text PRIMARY KEY NOT NULL,
	`session_id` text NOT NULL,
	`propuesta_id` integer,
	`monto` integer NOT NULL,
	`moneda` text NOT NULL,
	`resultado` text NOT NULL,
	`creado_en` text NOT NULL,
	CONSTRAINT "pagos_stripe_resultado_check" CHECK(resultado IN ('confirmada', 'ya_confirmada', 'monto_distinto', 'moneda_distinta', 'ocupada', 'sin_fechas', 'sin_propuesta'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `pagos_stripe_session_id_unique` ON `pagos_stripe` (`session_id`);--> statement-breakpoint
CREATE INDEX `pagos_stripe_propuesta_idx` ON `pagos_stripe` (`propuesta_id`);