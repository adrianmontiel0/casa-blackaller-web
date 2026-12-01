import { nanoid } from "nanoid";

// Unguessable ids (RD-25). nanoid uses crypto.getRandomValues (Workers and Node) and the URL-safe
// alphabet A-Za-z0-9_-.

/** solicitudes.id: 21 characters (OQ-1). Also the plausible id answered to a filled honeypot. */
export const newId = (): string => nanoid(21);

/** propuestas.slug: 24 characters (R07 "nanoid de 20+ caracteres"). */
export const newSlug = (): string => nanoid(24);

/** ajustes.ical_export_token after a regeneration: 32 URL-safe characters (design D-6, AD-16). */
export const newExportToken = (): string => nanoid(32);

/** Shape of a solicitudes.id (and of the honeypot's fake id). */
export const SOLICITUD_ID_RE = /^[A-Za-z0-9_-]{21}$/;
/** Shape of a propuestas.slug. */
export const PROPUESTA_SLUG_RE = /^[A-Za-z0-9_-]{24}$/;
