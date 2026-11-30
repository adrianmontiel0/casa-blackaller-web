// Resend over fetch (RD-8: extends T/src/lib/server/resend.ts; no SDK). One POST per email.
// sendEmail returns {ok, error} instead of a boolean so the handler can store the reason in
// `correo_error`. Without an API key outside production the email goes to the mail recorder: the
// only authorized mock (P-07, OQ-16), and the handler stores `mock_testing_authorized`. In
// production a missing key is a failure, never a silent skip (the handler answers 503 before that).
import { isNonProduction } from "./env";
import { safeErrorSummary } from "./log";

export const RESEND_URL = "https://api.resend.com/emails";

/** Non-PII facts about an email, for logs only (never sent to Resend). */
export type EmailMeta = { solicitudId: string; template: "owner" | "guest"; idioma: string };

export type OutgoingEmail = {
  meta?: EmailMeta;
  from: string;
  to: string;
  replyTo: string;
  subject: string;
  html: string;
  text: string;
};

export type SendResult = { ok: true; error: null; recorded: boolean } | { ok: false; error: string };

/** Receives the emails that would have gone to Resend (no key, outside production). */
export type MailRecorder = (email: OutgoingEmail) => void;

export type MailTransport = {
  fetch: typeof fetch;
  apiKey?: string | undefined;
  siteEnv?: string | undefined;
  recorder?: MailRecorder | undefined;
};

/** Domain of an address, for logs (`@example.com`); never the local part. */
const domainOf = (address: string) => {
  const at = address.lastIndexOf("@");
  return at >= 0 ? address.slice(at).toLowerCase() : "@?";
};

/**
 * Default recorder of the Worker: one line per email with the solicitud id, the template, the
 * language and the recipient domain. Never the guest's name, address or the subject (which carries
 * the name).
 */
export const logRecorder: MailRecorder = (email) => {
  const m = email.meta;
  console.info(
    `mail recorder (mock_testing_authorized): solicitud=${m?.solicitudId ?? "?"} template=${m?.template ?? "?"} ` +
      `idioma=${m?.idioma ?? "?"} to=${domainOf(email.to)}`,
  );
};

/** `"FROM_NAME <FROM_EMAIL>"`. */
export const formatFrom = (name: string, address: string) => `${name.replace(/[<>"]/g, "")} <${address}>`;

export async function sendEmail(transport: MailTransport, email: OutgoingEmail): Promise<SendResult> {
  if (!transport.apiKey) {
    // Fail closed: only an explicit non-production SITE_ENV may use the recorder.
    if (!isNonProduction(transport.siteEnv)) return { ok: false, error: "no_api_key" };
    (transport.recorder ?? logRecorder)(email);
    return { ok: true, error: null, recorded: true };
  }
  try {
    const res = await transport.fetch(RESEND_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${transport.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: email.from,
        to: [email.to],
        reply_to: email.replyTo,
        subject: email.subject,
        html: email.html,
        text: email.text,
      }),
    });
    if (!res.ok) {
      // Resend's error message can echo the recipient address: log the status and error name only.
      const name = await res
        .json()
        .then((b: unknown) => (typeof (b as { name?: unknown })?.name === "string" ? (b as { name: string }).name : "error"))
        .catch(() => "error");
      console.error(`resend: ${res.status} ${name.replace(/[^a-z0-9_]/gi, "").slice(0, 60)}`);
      return { ok: false, error: `resend_${res.status}` };
    }
    return { ok: true, error: null, recorded: false };
  } catch (err) {
    console.error(`resend: request failed: ${safeErrorSummary(err)}`);
    return { ok: false, error: "network" };
  }
}
