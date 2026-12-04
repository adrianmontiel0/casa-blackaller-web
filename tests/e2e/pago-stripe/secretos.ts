// Test-only Stripe values of the `pago-stripe` Playwright project (change pago-propuesta, design
// D-24 of the run log). Not a spec file. Generated at random on the first run and kept in
// .wrangler/state-pago/ (git-ignored), so playwright.config.ts (which starts the :8790 Worker and
// the api.stripe.com stand-in with them) and the spec (which signs webhooks) read the same values,
// also when a running server is reused. They are not Stripe credentials: the stand-in accepts only
// this key, and the webhook secret only signs local test events. Never printed.
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

export const PAGO_BASE = "http://localhost:8790";
export const STUB_PORT = 8791;
export const STUB_BASE = `http://127.0.0.1:${STUB_PORT}`;
export const PERSIST = ".wrangler/state-pago";

export type SecretosE2E = { clave: string; webhook: string };

export function secretosE2E(root: string): SecretosE2E {
  const dir = path.join(root, PERSIST);
  const file = path.join(dir, "e2e-stripe.json");
  if (existsSync(file)) {
    const s = JSON.parse(readFileSync(file, "utf8")) as Partial<SecretosE2E>;
    if (typeof s.clave === "string" && typeof s.webhook === "string") return { clave: s.clave, webhook: s.webhook };
  }
  const nuevos: SecretosE2E = { clave: `e2e_stub_${randomBytes(12).toString("hex")}`, webhook: `whsec_e2e_${randomBytes(24).toString("hex")}` };
  mkdirSync(dir, { recursive: true });
  writeFileSync(file, JSON.stringify(nuevos), { mode: 0o600 });
  return nuevos;
}
