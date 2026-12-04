// Local stand-in for api.stripe.com (change pago-propuesta; started by playwright.config.ts for the
// `pago-stripe` project only). The :8790 Worker reaches it through STRIPE_API_BASE, which the code
// honours only with SITE_ENV=development. It implements the one call the site makes,
// POST /v1/checkout/sessions, the way Stripe answers it (form body in, {id, url} JSON out, 401
// without the expected Bearer key, the same session for a repeated Idempotency-Key), and records
// every call for the spec: GET /__llamadas lists them, POST /__reset clears them. Not a spec file.
import { createServer } from "node:http";
import { STUB_PORT } from "./secretos.ts";

const CLAVE = process.env["STRIPE_E2E_KEY"] ?? "";
if (!CLAVE) {
  console.error("stripe-stub: STRIPE_E2E_KEY is not set");
  process.exit(1);
}

type Llamada = { metodo: string; ruta: string; autorizada: boolean; idempotencia: string | null; cuerpo: Record<string, string> };
let llamadas: Llamada[] = [];
const porClave = new Map<string, { id: string; url: string }>();
let n = 0;

const responder = (res: import("node:http").ServerResponse, status: number, body: unknown) => {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
};

createServer((req, res) => {
  const chunks: Buffer[] = [];
  req.on("data", (c: Buffer) => chunks.push(c));
  req.on("end", () => {
    const ruta = new URL(req.url ?? "/", "http://stub").pathname;
    if (req.method === "GET" && ruta === "/__salud") return responder(res, 200, { ok: true });
    if (req.method === "GET" && ruta === "/__llamadas") return responder(res, 200, llamadas);
    if (req.method === "POST" && ruta === "/__reset") {
      llamadas = [];
      porClave.clear();
      return responder(res, 200, { ok: true });
    }
    const autorizada = req.headers["authorization"] === `Bearer ${CLAVE}`;
    const idempotencia = typeof req.headers["idempotency-key"] === "string" ? req.headers["idempotency-key"] : null;
    const cuerpo = Object.fromEntries(new URLSearchParams(Buffer.concat(chunks).toString("utf8")));
    llamadas.push({ metodo: req.method ?? "", ruta, autorizada, idempotencia, cuerpo });
    if (req.method !== "POST" || ruta !== "/v1/checkout/sessions") return responder(res, 404, { error: { type: "invalid_request_error", code: "resource_missing" } });
    if (!autorizada) return responder(res, 401, { error: { type: "invalid_request_error", code: "api_key_invalid" } });
    const previa = idempotencia ? porClave.get(idempotencia) : undefined;
    if (previa) return responder(res, 200, { object: "checkout.session", ...previa });
    n += 1;
    const id = `cs_test_stub_${n}`;
    const sesion = { id, url: `https://checkout.stripe.com/c/pay/${id}` };
    if (idempotencia) porClave.set(idempotencia, sesion);
    return responder(res, 200, { object: "checkout.session", ...sesion, amount_total: Number(cuerpo["line_items[0][price_data][unit_amount]"]), currency: "mxn" });
  });
}).listen(STUB_PORT, "127.0.0.1", () => console.log(`stripe-stub: listening on ${STUB_PORT}`));
