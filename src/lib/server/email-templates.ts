import { fmt } from "@/i18n/config";
import { getDictionary, type Dictionary } from "@/i18n/dictionary";
import { etiquetaPaquete } from "@/lib/paquetes";
import type { Idioma, SolicitudInput } from "@/lib/validation/solicitud";
import type { OutgoingEmail } from "./resend";

// Owner notice and guest confirmation (RD-10: built new on the pattern of
// T/src/lib/server/email-templates.ts — layout, owner, customer; RD-9: escapeHtml extended from T).
// Rules: every guest value is escaped; every email has a plain-text part; no prices (P-01); no
// invented contact data (P-02); no emojis (P-04). All copy comes from the dictionaries: the guest
// email in the guest's idioma, the owner notice in Spanish. Table-based, inline-styled HTML in the
// postcard palette of styles.css (ivory #F6F1EB / #FBF8F4, sand #DCC6B5 / #E7D2C3, ink #2A2829).

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Longest guest value interpolated into a subject line. */
export const SUBJECT_VALUE_MAX = 80;

/**
 * A guest value made safe for a subject line: CR/LF and every other control or line-separator
 * character become a space (no header injection, no broken subjects), whitespace collapses, and the
 * value is capped at SUBJECT_VALUE_MAX characters.
 */
export function subjectValue(value: string, max = SUBJECT_VALUE_MAX): string {
  const clean = value.replace(/[\u0000-\u001F\u007F-\u009F\u2028\u2029]/g, " ").replace(/\s+/g, " ").trim();
  const chars = [...clean];
  return chars.length <= max ? clean : `${chars.slice(0, max - 1).join("").trimEnd()}…`;
}

export type EmailContext = {
  /** solicitudes.id */
  id: string;
  /** Absolute site origin without a trailing slash (NEXT_PUBLIC_SITE_URL, OQ-17). */
  siteUrl: string;
  ownerEmail: string;
  /** `"FROM_NAME <FROM_EMAIL>"` */
  from: string;
  /**
   * The chosen package's name per language as D1 holds it (change paquetes-panel, design D-5),
   * already resolved with the Spanish fallback. Absent for "aun-no-se" or no package: the label then
   * comes from the dictionary (src/lib/paquetes.ts etiquetaPaquete).
   */
  paqueteNombres?: Partial<Record<Idioma, string>>;
  temporada?: { anio: number | null; etiqueta: string | null };
};

/** The owner reads the panel in Spanish. */
const OWNER_LANG = "es" as const;

const C = { ivory: "#F6F1EB", paper: "#FBF8F4", sand: "#DCC6B5", sandSoft: "#E7D2C3", ink: "#2A2829", muted: "#5D4A50" };
const SANS = "font-family:'Jost',Helvetica,Arial,sans-serif";
const DISPLAY = "font-family:'Josefin Sans',Helvetica,Arial,sans-serif";
const MONO = "font-family:'Courier Prime','Courier New',Courier,monospace";

type Row = { label: string; value: string };

/** The submitted stay details shared by both emails (only fields that carry a value). */
function inquiryRows(s: SolicitudInput, dict: Dictionary, ctx: EmailContext, lang: Idioma): Row[] {
  const f = dict.form;
  const actividad = s.salida_id !== undefined;
  const temporada = [ctx.temporada?.etiqueta, ctx.temporada?.anio].filter(Boolean).join(" ");
  const mundo = s.origen === "experiencias-agua" ? dict.experience.agua.title : dict.experience.tierra.title;
  const rows: (Row | null)[] = [
    { label: actividad ? dict.comercial.inicio : f.llegada, value: s.llegada },
    { label: actividad ? dict.comercial.fin : f.salida, value: s.salida },
    s.huespedes !== null ? { label: actividad ? f.personas : f.huespedes, value: String(s.huespedes) } : null,
    s.paquete !== null ? { label: f.paquete, value: (actividad ? mundo + " · " : "") + etiquetaPaquete(s.paquete, dict, ctx.paqueteNombres?.[lang]) } : null,
    actividad && temporada ? { label: dict.comercial.temporada, value: temporada } : null,
    s.mensaje !== null ? { label: f.mensaje, value: s.mensaje } : null,
  ];
  return rows.filter((r): r is Row => r !== null);
}

function rowsHtml(rows: Row[]): string {
  return (
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid ${C.sand}">` +
    rows
      .map(
        (r) =>
          `<tr><td style="padding:9px 12px 9px 0;border-bottom:1px solid ${C.sand};${MONO};font-size:13px;letter-spacing:.05em;color:${C.muted};vertical-align:top;width:34%">${escapeHtml(r.label)}</td>` +
          `<td style="padding:9px 0;border-bottom:1px solid ${C.sand};${SANS};font-size:15px;color:${C.ink};white-space:pre-wrap">${escapeHtml(r.value)}</td></tr>`,
      )
      .join("") +
    `</table>`
  );
}

const rowsText = (rows: Row[]) => rows.map((r) => `${r.label}: ${r.value}`).join("\n");

function layout(o: { lang: string; siteUrl: string; preheader: string; title: string; body: string; signature: string }): string {
  return (
    `<!doctype html><html lang="${escapeHtml(o.lang)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">` +
    `<title>${escapeHtml(o.title)}</title></head>` +
    `<body style="margin:0;padding:0;background:${C.ivory}">` +
    `<div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(o.preheader)}</div>` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.ivory}"><tr><td align="center" style="padding:28px 12px">` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:${C.paper};border:1px solid ${C.sandSoft}">` +
    // The isotipo file as published on the site (the logo is never redrawn, P-06).
    `<tr><td align="center" style="padding:32px 32px 8px"><img src="${escapeHtml(o.siteUrl)}/assets/img/isotipo.png" width="64" height="64" alt="${escapeHtml(o.signature)}" style="display:block;border:0;width:64px;height:auto"></td></tr>` +
    `<tr><td style="padding:16px 32px 32px;color:${C.ink}">${o.body}</td></tr>` +
    `<tr><td style="padding:0 32px 28px;${DISPLAY};font-size:15px;letter-spacing:.04em;color:${C.muted}">${escapeHtml(o.signature)}</td></tr>` +
    `</table></td></tr></table></body></html>`
  );
}

const p = (text: string, extra = "") =>
  `<p style="margin:0 0 14px;${SANS};font-size:16px;line-height:1.7;color:${C.ink};${extra}">${escapeHtml(text)}</p>`;
const label = (text: string) =>
  `<p style="margin:22px 0 8px;${MONO};font-size:13px;letter-spacing:.05em;color:${C.muted}">${escapeHtml(text)}</p>`;

/** Guest confirmation in the guest's idioma (R05 §Backend). */
export function guestEmail(s: SolicitudInput, ctx: EmailContext): OutgoingEmail {
  const dict = getDictionary(s.idioma);
  const g = s.salida_id === undefined ? dict.email.guest
    : { ...dict.email.guest, preheader: dict.comercial.recibida, lead: dict.comercial.recibida };
  const rows = inquiryRows(s, dict, ctx, s.idioma);
  const title = `${dict.gracias.thanks} ${s.nombre}`;
  const body =
    `<p style="margin:0 0 6px;${MONO};font-size:13px;letter-spacing:.05em;color:${C.muted}">${escapeHtml(dict.gracias.received)}</p>` +
    `<h1 style="margin:0 0 18px;${DISPLAY};font-weight:300;font-size:30px;line-height:1.2;color:${C.ink}">${escapeHtml(title)}</h1>` +
    p(g.lead) +
    p(g.confirm, "font-weight:400") +
    label(g.summaryTitle) +
    rowsHtml(rows) +
    `<div style="height:22px"></div>` +
    p(dict.gracias.text2) +
    p(g.reply);
  const text = [
    dict.gracias.received,
    "",
    title,
    "",
    g.lead,
    g.confirm,
    "",
    `${g.summaryTitle}:`,
    rowsText(rows),
    "",
    dict.gracias.text2,
    g.reply,
    "",
    dict.gracias.signature,
  ].join("\n");
  return {
    meta: { solicitudId: ctx.id, template: "guest", idioma: s.idioma },
    from: ctx.from,
    to: s.correo,
    replyTo: ctx.ownerEmail,
    subject: g.subject,
    html: layout({ lang: s.idioma, siteUrl: ctx.siteUrl, preheader: g.preheader, title: g.subject, body, signature: dict.gracias.signature }),
    text,
  };
}

/** Owner notice with every field, origen, idioma and the panel link (R05 §Backend). */
export function ownerEmail(s: SolicitudInput, ctx: EmailContext): OutgoingEmail {
  const dict = getDictionary(OWNER_LANG);
  const o = dict.email.owner;
  const f = dict.form;
  const panelUrl = `${ctx.siteUrl}/panel/solicitudes/${encodeURIComponent(ctx.id)}`;
  const rows: Row[] = [
    { label: f.nombre, value: s.nombre },
    { label: f.correo, value: s.correo },
    ...(s.telefono !== null ? [{ label: f.telefono, value: s.telefono }] : []),
    ...inquiryRows(s, dict, ctx, OWNER_LANG),
    { label: o.origen, value: s.origen },
    { label: o.idioma, value: s.idioma },
    ...(s.propuesta_slug !== null ? [{ label: o.propuesta, value: s.propuesta_slug }] : []),
  ];
  const subject = fmt(o.subject, { nombre: subjectValue(s.nombre), llegada: subjectValue(s.llegada) });
  const body =
    p(o.lead) +
    rowsHtml(rows) +
    `<p style="margin:24px 0 14px"><a href="${escapeHtml(panelUrl)}" style="display:inline-block;padding:12px 22px;border:1px solid ${C.ink};${MONO};font-size:13px;letter-spacing:.05em;color:${C.ink};text-decoration:none">${escapeHtml(o.panelLink)}</a></p>` +
    `<p style="margin:0 0 14px;${SANS};font-size:13px;line-height:1.6;color:${C.muted}">${escapeHtml(panelUrl)}</p>` +
    p(o.replyHint, `font-size:14px;color:${C.muted}`);
  const text = [o.lead, "", rowsText(rows), "", `${o.panelLink}: ${panelUrl}`, "", o.replyHint].join("\n");
  return {
    meta: { solicitudId: ctx.id, template: "owner", idioma: OWNER_LANG },
    from: ctx.from,
    to: ctx.ownerEmail,
    replyTo: s.correo,
    subject,
    html: layout({ lang: OWNER_LANG, siteUrl: ctx.siteUrl, preheader: o.lead, title: subject, body, signature: dict.gracias.signature }),
    text,
  };
}
