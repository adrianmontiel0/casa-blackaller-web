-- Use column CHECKs instead of rebuilding the parent tables with foreign keys disabled.
-- NULL platform keeps historical rows private until the owner confirms provenance.
ALTER TABLE ajustes ADD COLUMN airbnb_resenas_url text;
--> statement-breakpoint
ALTER TABLE ajustes ADD COLUMN vrbo_url text;
--> statement-breakpoint
ALTER TABLE ajustes ADD COLUMN vrbo_resenas_url text;
--> statement-breakpoint
ALTER TABLE ajustes ADD COLUMN vrbo_calificacion integer CONSTRAINT vrbo_calificacion_check CHECK (vrbo_calificacion BETWEEN 0 AND 1000);
--> statement-breakpoint
ALTER TABLE ajustes ADD COLUMN vrbo_resenas integer CONSTRAINT vrbo_resenas_check CHECK (vrbo_resenas >= 0);
--> statement-breakpoint
ALTER TABLE resenas ADD COLUMN plataforma text CONSTRAINT resenas_plataforma_check CHECK (plataforma IN ('airbnb','vrbo'));
--> statement-breakpoint
ALTER TABLE resenas ADD COLUMN iniciales text;
--> statement-breakpoint
ALTER TABLE resenas ADD COLUMN url text;
