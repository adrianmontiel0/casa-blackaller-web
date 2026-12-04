// Change medios-la-casa (design D-4, Lead scope update): the /la-casa tour mirrors the owner's Airbnb
// photo tour (manifest entries with `espacio`, in the tour's order). Each section groups one or more
// official Airbnb spaces: every "Baño completo N" sits under its "Recámara N" (the tour labels them
// by the same number), and the balcony and both terraces read as one section. Spaces whose only
// photos were excluded for privacy (Patio trasero, Garaje) have no section. Titles and amenity lines
// live in the dictionaries under laCasa.secciones.<id>.
import type { Locale } from "@/i18n/config";
import { foto, MANIFIESTO } from "./fotos";
import type { FotoDatos } from "./claves";

export const SECCIONES_CASA = [
  { id: "alberca", espacios: ["Alberca"] },
  { id: "patio", espacios: ["Patio"] },
  { id: "sala", espacios: ["Sala"] },
  { id: "cocina", espacios: ["Cocina"] },
  { id: "comedor", espacios: ["Comedor"] },
  { id: "recamara-1", espacios: ["Recámara 1", "Baño completo 1"] },
  { id: "recamara-2", espacios: ["Recámara 2", "Baño completo 2"] },
  { id: "recamara-3", espacios: ["Recámara 3", "Baño completo 3"] },
  { id: "recamara-4", espacios: ["Recámara 4", "Baño completo 4"] },
  { id: "medio-bano", espacios: ["Medio baño"] },
  { id: "balcon-terrazas", espacios: ["Balcón", "Terraza 1", "Terraza 2"] },
  { id: "gimnasio", espacios: ["Gimnasio"] },
  { id: "lavado", espacios: ["Área de lavado"] },
  { id: "jacuzzi", espacios: ["Jacuzzi"] },
  { id: "exterior", espacios: ["Exterior"] },
  { id: "adicionales", espacios: ["Fotos adicionales"] },
] as const;

export type SeccionCasaId = (typeof SECCIONES_CASA)[number]["id"];

/** Manifest ids of a section: its spaces in the listed order, each space's photos in tour order. */
export function idsDeSeccion(id: SeccionCasaId): string[] {
  const seccion = SECCIONES_CASA.find((s) => s.id === id);
  if (!seccion) throw new Error(`sección desconocida: ${id}`);
  return seccion.espacios.flatMap((espacio) => MANIFIESTO.fotos.filter((f) => f.espacio === espacio).map((f) => f.id));
}

/** Every section with its photos resolved in one language. */
export function seccionesCasa(lang: Locale): Array<{ id: SeccionCasaId; fotos: FotoDatos[] }> {
  return SECCIONES_CASA.map((s) => ({ id: s.id, fotos: idsDeSeccion(s.id).map((i) => foto(i, lang)) }));
}

/** The four bedrooms of the home's room tabs, each with its bathroom: the same photos as /la-casa. */
export const RECAMARAS = ["recamara-1", "recamara-2", "recamara-3", "recamara-4"] as const;
