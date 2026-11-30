// Honeypot (RD-27, OQ-12). The forms carry a visually hidden, aria-hidden, tabindex=-1,
// autocomplete=off text input named `sitio_web` that people never fill. Checked by the handler after
// Turnstile; a filled one gets 200 with a fresh random id and no D1 write and no email.
export const HONEYPOT_FIELD = "sitio_web";

export function isHoneypotFilled(value: string | null | undefined): boolean {
  return typeof value === "string" && value.trim() !== "";
}
