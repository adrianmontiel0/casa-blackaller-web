// @prod-safe — pure classifier plus a throw-away node:http server on 127.0.0.1; no D1, no deployed URL.
// Task adm-5.1 (design D-13 "Failed or refused saves", D-15): every panel action of this change sends
// through enviarPanel, which never follows a redirect (Cloudflare Access answers an expired session at
// the edge with a cross-origin redirect) and maps each response class to ok / sesion / red / rechazo.
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { clasificarRespuesta, enviarPanel } from "@/components/panel/panelFetch";

describe("clasificarRespuesta", () => {
  it.each([200, 201, 204])("2xx %i → ok", (status) => {
    expect(clasificarRespuesta({ type: "basic", status })).toBe("ok");
  });
  it("opaqueredirect (fetch with redirect: manual in a browser) → sesion", () => {
    expect(clasificarRespuesta({ type: "opaqueredirect", status: 0 })).toBe("sesion");
  });
  it.each([301, 302, 303, 307, 308])("an unfollowed redirect %i → sesion", (status) => {
    expect(clasificarRespuesta({ type: "basic", status })).toBe("sesion");
  });
  it.each([401, 403])("guard refusal %i → sesion", (status) => {
    expect(clasificarRespuesta({ type: "basic", status })).toBe("sesion");
  });
  it("a network error response (type error, status 0) → red", () => {
    expect(clasificarRespuesta({ type: "error", status: 0 })).toBe("red");
  });
  it.each([400, 404, 405, 409, 413, 415, 500, 502, 503])("any other non-2xx %i → rechazo", (status) => {
    expect(clasificarRespuesta({ type: "basic", status })).toBe("rechazo");
  });
});

type Visto = { method: string; contentType: string | undefined; accept: string | undefined; body: string; path: string };
const vistos: Visto[] = [];
let server: Server;
let base = "";

function responder(req: IncomingMessage, res: ServerResponse, body: string) {
  const path = req.url ?? "/";
  vistos.push({ method: req.method ?? "", contentType: req.headers["content-type"], accept: req.headers["accept"], body, path });
  const send = (status: number, payload: string, headers: Record<string, string> = { "Content-Type": "application/json" }) => {
    res.writeHead(status, headers).end(payload);
  };
  if (path === "/ok") return send(200, JSON.stringify({ id: 7, empalme: false }));
  if (path === "/rechazo") return send(400, JSON.stringify({ error: "validation", fields: { salida: "after_llegada" } }));
  if (path === "/edge") return send(302, "", { Location: "https://equipo.cloudflareaccess.com/cdn-cgi/access/login" });
  if (path === "/401") return send(401, JSON.stringify({ error: "unauthorized" }));
  if (path === "/403") return send(403, JSON.stringify({ error: "forbidden" }));
  if (path === "/502-texto") return send(502, "Bad gateway", { "Content-Type": "text/plain" });
  return send(404, JSON.stringify({ error: "not_found" }));
}

beforeAll(async () => {
  server = createServer((req, res) => {
    let body = "";
    req.on("data", (c: Buffer) => (body += c.toString("utf8")));
    req.on("end", () => responder(req, res, body));
  });
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(async () => {
  await new Promise<void>((ok) => server.close(() => ok()));
});

describe("enviarPanel (real local HTTP server)", () => {
  it("2xx → ok with the JSON body; POST sends JSON", async () => {
    vistos.length = 0;
    const r = await enviarPanel(`${base}/ok`, { body: { llegada: "2031-03-10", salida: "2031-03-14" } });
    expect(r).toEqual({ ok: true, data: { id: 7, empalme: false } });
    expect(vistos).toEqual([
      {
        method: "POST",
        contentType: "application/json",
        accept: "application/json",
        body: JSON.stringify({ llegada: "2031-03-10", salida: "2031-03-14" }),
        path: "/ok",
      },
    ]);
  });

  it("DELETE is sent without a body", async () => {
    vistos.length = 0;
    await enviarPanel(`${base}/ok`, { method: "DELETE" });
    expect(vistos).toHaveLength(1);
    expect(vistos[0]).toMatchObject({ method: "DELETE", body: "", accept: "application/json" });
  });

  it("formulario is sent form-urlencoded with Accept: application/json (change ajustes-formularios-fechas D-8)", async () => {
    vistos.length = 0;
    const r = await enviarPanel(`${base}/ok`, { formulario: new URLSearchParams({ estado: "respondida" }) });
    expect(r).toEqual({ ok: true, data: { id: 7, empalme: false } });
    expect(vistos).toHaveLength(1);
    expect(vistos[0]?.method).toBe("POST");
    expect(vistos[0]?.contentType).toMatch(/^application\/x-www-form-urlencoded/);
    expect(vistos[0]?.accept).toBe("application/json");
    expect(vistos[0]?.body).toBe("estado=respondida");
  });

  it("a POST without body or formulario sends no body and still asks for JSON", async () => {
    vistos.length = 0;
    await enviarPanel(`${base}/ok`);
    expect(vistos[0]).toMatchObject({ method: "POST", body: "", accept: "application/json", contentType: undefined });
  });

  it("a 400 with field errors → rechazo with the body", async () => {
    const r = await enviarPanel(`${base}/rechazo`, { body: {} });
    expect(r).toEqual({ ok: false, motivo: "rechazo", status: 400, data: { error: "validation", fields: { salida: "after_llegada" } } });
  });

  it("a redirect (Access edge) → sesion, never followed", async () => {
    vistos.length = 0;
    const r = await enviarPanel(`${base}/edge`, { body: {} });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.motivo).toBe("sesion");
    expect(vistos.map((v) => v.path)).toEqual(["/edge"]);
  });

  it.each(["/401", "/403"])("%s → sesion", async (path) => {
    const r = await enviarPanel(`${base}${path}`, { body: {} });
    expect(r).toMatchObject({ ok: false, motivo: "sesion" });
  });

  it("a thrown fetch (closed port) → red", async () => {
    const closed = createServer();
    await new Promise<void>((ok) => closed.listen(0, "127.0.0.1", ok));
    const port = (closed.address() as AddressInfo).port;
    await new Promise<void>((ok) => closed.close(() => ok()));
    const r = await enviarPanel(`http://127.0.0.1:${port}/x`, { body: {} });
    expect(r).toEqual({ ok: false, motivo: "red", status: 0, data: null });
  });

  it("a non-JSON error body → rechazo with data null", async () => {
    const r = await enviarPanel(`${base}/502-texto`, { body: {} });
    expect(r).toEqual({ ok: false, motivo: "rechazo", status: 502, data: null });
  });
});
