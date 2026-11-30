// Log-safe error summaries (reviewer-g1, 5.5 round 3). Server logs must never carry personal data.
// A Drizzle query error's message holds the SQL text and the bound parameters (the guest's name,
// email, phone, message), and inspecting the error object prints them too. Every server log line
// therefore logs safeErrorSummary(err) instead of the error: the error name, an optional code and
// the D1/driver cause message, with any "params:" tail, SQL text and quoted literals removed.

const MAX = 300;

const EMAIL = /[^\s@'"<>(),;:]+@[^\s@'"<>(),;:]+\.[^\s@'"<>(),;:]+/g;
/** A digit run with phone separators (+ space . - parentheses); masked when it has 7+ digits. */
const PHONE_LIKE = /\+?\(?\d[\d\s().-]*\d\)?/g;

/**
 * Remove what can carry bound values: a "params: …" tail, the contents of single- and double-quoted
 * literals, email-shaped tokens and phone-shaped digit runs (RD-53). Short numbers (codes,
 * positions) stay readable.
 */
const scrub = (message: string) =>
  message
    .split(/\s*\bparams:/i)[0]!
    .replace(/'[^']*'/g, "'?'")
    .replace(/"[^"]*"/g, '"?"')
    .replace(EMAIL, "[email]")
    .replace(PHONE_LIKE, (m) => ((m.match(/\d/g) ?? []).length >= 7 ? "[phone]" : m))
    .replace(/\s+/g, " ")
    .trim();

export function safeErrorSummary(err: unknown): string {
  if (!(err instanceof Error)) return typeof err === "object" && err !== null ? "non-error object" : `non-error ${typeof err}`;
  const code = (err as { code?: unknown }).code;
  const head = `${err.name}${typeof code === "string" || typeof code === "number" ? ` [${code}]` : ""}`;
  const cause = (err as { cause?: unknown }).cause;
  // A failed-query wrapper's own message is the SQL plus params: report only its cause.
  const own = /^Failed query:/i.test(err.message) ? "" : err.message;
  const detail = cause instanceof Error ? scrub(cause.message) : scrub(own);
  return `${head}${detail ? `: ${detail}` : ""}`.slice(0, MAX);
}
