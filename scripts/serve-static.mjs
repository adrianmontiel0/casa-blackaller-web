// Minimal static file server for the parity baselines (RD-34). Serves a directory as-is, the way a
// static host would serve the original site at 6ae98cd: no rewrites, 404 for missing files.
// Usage: node scripts/serve-static.mjs <dir> <port>
// Admin panel (task adm-2.2, design D-15 / AD-30): an optional third argument
// `{ onRequest?, redirects? }` turns it into the REAL local iCal server of the sync tests (P-07, no
// HTTP mock): `onRequest(req)` sees every incoming request (the tests record its headers) and
// `redirects` maps a path to `{ status, location? }`, answered before the file lookup (read on each
// request, so a test may change it). Without the argument the behaviour is exactly the original.
import { createReadStream, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, resolve } from "node:path";

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".mp4": "video/mp4",
  ".txt": "text/plain; charset=utf-8",
};

export function serveStatic(dir, port, { onRequest, redirects } = {}) {
  const root = resolve(dir);
  const server = createServer((req, res) => {
    onRequest?.(req);
    const path = decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname);
    const redirect = redirects && Object.hasOwn(redirects, path) ? redirects[path] : undefined;
    if (redirect) {
      res.writeHead(redirect.status, redirect.location === undefined ? {} : { Location: redirect.location }).end();
      return;
    }
    let file = normalize(join(root, path));
    if (!file.startsWith(root)) {
      res.writeHead(403).end();
      return;
    }
    try {
      if (statSync(file).isDirectory()) file = join(file, "index.html");
      const size = statSync(file).size;
      res.writeHead(200, { "Content-Type": TYPES[extname(file)] ?? "application/octet-stream", "Content-Length": size });
      createReadStream(file).pipe(res);
    } catch {
      res.writeHead(404, { "Content-Type": "text/plain" }).end("not found");
    }
  });
  return new Promise((ok) => server.listen(port, () => ok(server)));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [dir = ".", port = "8790"] = process.argv.slice(2);
  await serveStatic(dir, Number(port));
  console.log(`serving ${resolve(dir)} on http://localhost:${port}`);
}
