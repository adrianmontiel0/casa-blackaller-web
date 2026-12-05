CREATE TABLE `paquetes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`clave` text NOT NULL,
	`mundo` text NOT NULL,
	`nombre_es` text NOT NULL,
	`nombre_en` text,
	`nombre_fr` text,
	`nombre_de` text,
	`descripcion_es` text NOT NULL,
	`descripcion_en` text,
	`descripcion_fr` text,
	`descripcion_de` text,
	`duracion_es` text,
	`duracion_en` text,
	`duracion_fr` text,
	`duracion_de` text,
	`nivel_es` text,
	`nivel_en` text,
	`nivel_fr` text,
	`nivel_de` text,
	`incluye_es` text,
	`incluye_en` text,
	`incluye_fr` text,
	`incluye_de` text,
	`activo` integer DEFAULT true NOT NULL,
	`orden` integer NOT NULL,
	`creado_en` text NOT NULL,
	`actualizado_en` text NOT NULL,
	CONSTRAINT "paquetes_mundo_check" CHECK(mundo IN ('agua', 'tierra'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `paquetes_clave_unique` ON `paquetes` (`clave`);--> statement-breakpoint
CREATE INDEX `paquetes_mundo_activo_orden_idx` ON `paquetes` (`mundo`,`activo`,`orden`);--> statement-breakpoint
-- Seed (change paquetes-panel, design D-3): the six packages of the original site, word for word from
-- the four dictionaries (experience.<mundo>.packages), under their original stable keys (OQ-10) so
-- every stored solicitudes.paquete keeps resolving. Duración, nivel and incluye stay NULL (not captured).
INSERT OR IGNORE INTO `paquetes` (`clave`, `mundo`, `nombre_es`, `nombre_en`, `nombre_fr`, `nombre_de`, `descripcion_es`, `descripcion_en`, `descripcion_fr`, `descripcion_de`, `activo`, `orden`, `creado_en`, `actualizado_en`)
  VALUES ('bautismo-de-buceo', 'agua', 'Bautismo de buceo', 'Discover scuba diving', 'Baptême de plongée', 'Schnuppertauchen', 'Primer contacto con el mar, acompañado de principio a fin.', 'A first contact with the sea, accompanied from start to finish.', 'Un premier contact avec la mer, accompagné du début à la fin.', 'Ein erster Kontakt mit dem Meer, von Anfang bis Ende begleitet.', 1, 1, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));--> statement-breakpoint
INSERT OR IGNORE INTO `paquetes` (`clave`, `mundo`, `nombre_es`, `nombre_en`, `nombre_fr`, `nombre_de`, `descripcion_es`, `descripcion_en`, `descripcion_fr`, `descripcion_de`, `activo`, `orden`, `creado_en`, `actualizado_en`)
  VALUES ('pecios-y-arrecife', 'agua', 'Pecios y arrecife', 'Wrecks and reef', 'Épaves et récif', 'Wracks und Riff', 'Inmersiones en estructuras hundidas que hoy son arrecife.', 'Dives on sunken structures that are now reefs.', 'Plongées sur des structures englouties devenues récifs.', 'Tauchgänge an versunkenen Strukturen, die heute Riffe sind.', 1, 2, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));--> statement-breakpoint
INSERT OR IGNORE INTO `paquetes` (`clave`, `mundo`, `nombre_es`, `nombre_en`, `nombre_fr`, `nombre_de`, `descripcion_es`, `descripcion_en`, `descripcion_fr`, `descripcion_de`, `activo`, `orden`, `creado_en`, `actualizado_en`)
  VALUES ('mar-abierto', 'agua', 'Mar abierto', 'Open sea', 'Pleine mer', 'Offenes Meer', 'Una salida larga para ver lo grande del Mar de Cortés.', 'A long outing to see the vastness of the Sea of Cortez.', 'Une longue sortie pour voir l''immensité de la mer de Cortés.', 'Eine lange Ausfahrt, um die Weite des Golfs von Kalifornien zu erleben.', 1, 3, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));--> statement-breakpoint
INSERT OR IGNORE INTO `paquetes` (`clave`, `mundo`, `nombre_es`, `nombre_en`, `nombre_fr`, `nombre_de`, `descripcion_es`, `descripcion_en`, `descripcion_fr`, `descripcion_de`, `activo`, `orden`, `creado_en`, `actualizado_en`)
  VALUES ('sierra-de-la-laguna', 'tierra', 'Sierra de la Laguna', 'Sierra de la Laguna', 'Sierra de la Laguna', 'Sierra de la Laguna', 'Bosque en lo alto de la sierra, entre el Pacífico y el golfo.', 'Forest high in the sierra, between the Pacific and the gulf.', 'Une forêt au sommet de la sierra, entre le Pacifique et le golfe.', 'Wald hoch oben in der Sierra, zwischen Pazifik und Golf.', 1, 1, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));--> statement-breakpoint
INSERT OR IGNORE INTO `paquetes` (`clave`, `mundo`, `nombre_es`, `nombre_en`, `nombre_fr`, `nombre_de`, `descripcion_es`, `descripcion_en`, `descripcion_fr`, `descripcion_de`, `activo`, `orden`, `creado_en`, `actualizado_en`)
  VALUES ('pinturas-rupestres', 'tierra', 'Pinturas rupestres', 'Cave paintings', 'Peintures rupestres', 'Felsmalereien', 'Los murales de la Sierra de San Francisco, Patrimonio de la Humanidad.', 'The murals of the Sierra de San Francisco, a World Heritage Site.', 'Les fresques de la Sierra de San Francisco, patrimoine mondial de l''humanité.', 'Die Wandmalereien der Sierra de San Francisco, UNESCO-Welterbe.', 1, 2, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));--> statement-breakpoint
INSERT OR IGNORE INTO `paquetes` (`clave`, `mundo`, `nombre_es`, `nombre_en`, `nombre_fr`, `nombre_de`, `descripcion_es`, `descripcion_en`, `descripcion_fr`, `descripcion_de`, `activo`, `orden`, `creado_en`, `actualizado_en`)
  VALUES ('volcan-tres-virgenes', 'tierra', 'Volcán de las Tres Vírgenes', 'Tres Vírgenes volcano', 'Volcan des Tres Vírgenes', 'Vulkan Tres Vírgenes', 'Ascenso al volcán y paisaje de lava en el norte del estado.', 'Climbing the volcano and lava landscapes in the north of the state.', 'Ascension du volcan et paysages de lave dans le nord de l''État.', 'Aufstieg zum Vulkan und Lavalandschaft im Norden des Bundesstaats.', 1, 3, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));
