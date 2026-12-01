import { z } from "zod";

// Airbnb iCal import URL rule, masking and the sync result vocabulary (design D-1, D-4, D-5).
// Pure, free of drizzle-orm. `esHostAirbnb` is also the host rule of the public listing URL
// (./airbnb.ts, design D-12).

/**
 * Airbnb's full set of registrable country domains (design D-5, DOC-SOURCED 2026-11-30: the union
 * of the SearchAPI Airbnb domain table and the omkarcloud/airbnb-scraper country sites). Explicit on
 * purpose: a pattern such as `airbnb.<label>(.<label>)` also matches third-party domains like
 * `airbnb.ab.io`. A domain Airbnb launches later is one entry here plus its unit case.
 */
export const AIRBNB_DOMINIOS = [
  "airbnb.ae", "airbnb.al", "airbnb.am", "airbnb.at", "airbnb.az", "airbnb.ba", "airbnb.be", "airbnb.ca", "airbnb.cat", "airbnb.ch",
  "airbnb.cl", "airbnb.cn", "airbnb.co.cr", "airbnb.co.id", "airbnb.co.in", "airbnb.co.kr", "airbnb.co.nz", "airbnb.co.uk", "airbnb.co.ve",
  "airbnb.co.za", "airbnb.com", "airbnb.com.ar", "airbnb.com.au", "airbnb.com.bo", "airbnb.com.br", "airbnb.com.bz", "airbnb.com.co",
  "airbnb.com.ec", "airbnb.com.ee", "airbnb.com.gt", "airbnb.com.hk", "airbnb.com.hn", "airbnb.com.mt", "airbnb.com.my", "airbnb.com.ni",
  "airbnb.com.pa", "airbnb.com.pe", "airbnb.com.ph", "airbnb.com.py", "airbnb.com.ro", "airbnb.com.sg", "airbnb.com.sv", "airbnb.com.tr",
  "airbnb.com.tw", "airbnb.com.ua", "airbnb.com.vn", "airbnb.cz", "airbnb.de", "airbnb.dk", "airbnb.es", "airbnb.fi", "airbnb.fr", "airbnb.gr",
  "airbnb.gy", "airbnb.hu", "airbnb.ie", "airbnb.is", "airbnb.it", "airbnb.jp", "airbnb.lt", "airbnb.lu", "airbnb.lv", "airbnb.me", "airbnb.mx",
  "airbnb.nl", "airbnb.no", "airbnb.pl", "airbnb.pt", "airbnb.rs", "airbnb.ru", "airbnb.se", "airbnb.si",
] as const;

/**
 * True when `hostname` (as `URL` reports it, lower-cased) equals one of AIRBNB_DOMINIOS or is a
 * subdomain of one. A trailing-dot host (`airbnb.com.`) matches neither form and is refused.
 */
export function esHostAirbnb(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return AIRBNB_DOMINIOS.some((d) => host === d || host.endsWith(`.${d}`));
}

export const ICAL_URL_MAX = 2048;

const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost"]);

const parseUrl = (raw: string): URL | null => {
  try {
    return new URL(raw);
  } catch {
    return null;
  }
};

/** The D-5 rule for one URL string under `siteEnv` (unset counts as production). */
export function esUrlIcalPermitida(raw: string, siteEnv: string | undefined): boolean {
  if (raw.length > ICAL_URL_MAX) return false;
  const url = parseUrl(raw);
  if (!url) return false;
  if (url.protocol === "https:" && esHostAirbnb(url.hostname)) return true;
  return siteEnv === "development" && url.protocol === "http:" && LOCAL_HOSTS.has(url.hostname);
}

/**
 * zod schema of the import URL (design D-5): production rule (SITE_ENV `preview`, `production` or
 * unset) is `https:` plus an Airbnb host; development additionally accepts `http:` to `127.0.0.1` or
 * `localhost` (the real local test server). Max 2048 characters. Error code `invalid`. Also used to
 * re-validate the stored URL and every redirect target at sync time (design D-4).
 */
export const icalUrlSchema = (siteEnv: string | undefined) =>
  z.preprocess(
    (v) => (typeof v === "string" ? v.trim() : v),
    z.string({ message: "invalid" }).refine((s) => esUrlIcalPermitida(s, siteEnv), "invalid"),
  );

/** What the panel shows of a stored URL: `${protocol}//${host}/…<last 4 characters>` (design D-5). */
export function enmascararUrl(url: string): string {
  const u = parseUrl(url);
  const origen = u ? `${u.protocol}//${u.host}` : "";
  return `${origen}/…${url.slice(-4)}`;
}

/**
 * Fixed vocabulary of `ajustes.sync_ultimo_detalle` (design D-1), plus `http_<status>` for a non-2xx
 * answer. `no_url` is NOT a member: no stored URL is the core's own `sin_url` result (design D-4).
 */
export const SYNC_DETALLES = ["network", "timeout", "too_large", "invalid_ical", "invalid_url", "too_many_redirects"] as const;
export type SyncDetalle = (typeof SYNC_DETALLES)[number] | `http_${number}`;

export const detalleHttp = (status: number): SyncDetalle => `http_${status}`;

export function esSyncDetalle(value: unknown): value is SyncDetalle {
  if (typeof value !== "string") return false;
  return (SYNC_DETALLES as readonly string[]).includes(value) || /^http_\d{3}$/.test(value);
}
