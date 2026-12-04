// "Cómo llegar" map (change como-llegar, design D-1 .. D-3): an original line drawing of the bay of
// La Paz built from OpenStreetMap data (© OpenStreetMap contributors, ODbL 1.0). No tiles, no map
// service, no API key at runtime: the page draws the paths this script writes.
//
//   node scripts/generar-mapa-llegar.ts --descargar   fetch scripts/mapa-llegar/consulta.overpassql
//                                                     from the Overpass API once and store the compact
//                                                     extract in scripts/mapa-llegar/osm-extract.json
//   node scripts/generar-mapa-llegar.ts               project + simplify the stored extract into
//                                                     src/components/site/mapa-llegar.geo.ts
//
// The extract is committed, so the second command is reproducible offline and byte-for-byte.
// Projection: equirectangular around the frame's middle latitude (≈ 30 km of a bay: the distortion
// is far below one drawing unit). Simplification: Douglas–Peucker at SIMPLIFICAR units.
// The house is never drawn: the zone is an ellipse (ZONA_KM) centred on the OSM way "Camino del
// Pedregal" next to the Carretera a Pichilingue, deliberately wider than any single lot.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const CONSULTA = join(raiz, "scripts/mapa-llegar/consulta.overpassql");
const EXTRACTO = join(raiz, "scripts/mapa-llegar/osm-extract.json");
const SALIDA = join(raiz, "src/components/site/mapa-llegar.geo.ts");
const OVERPASS = "https://overpass-api.de/api/interpreter";

/** The drawing: 500 × 400 units, the 5:4 box of the home's `.map`. */
const ANCHO = 500;
const ALTO = 400;
/** Frame: latitude span (top/bottom) and the longitude of the middle. */
const LAT_NORTE = 24.318;
const LAT_SUR = 24.048;
const LON_CENTRO = -110.318;
/** Douglas–Peucker tolerance in drawing units. */
const SIMPLIFICAR = 0.45;
/** The approximate zone: semi-axes in km (along / across the road). */
const ZONA_KM = { largo: 1.6, ancho: 1.05 };

type Elemento = { tipo: "way" | "node"; id: number; tags: Record<string, string>; coords: Array<[number, number]> };
type Extracto = { fuente: string; licencia: string; timestamp_osm_base: string; consulta: string; elementos: Elemento[] };

const TAGS = ["natural", "highway", "ref", "aeroway", "name", "place"];

async function descargar(): Promise<void> {
  const consulta = readFileSync(CONSULTA, "utf8");
  let espera = 10_000;
  for (let intento = 1; intento <= 6; intento++) {
    const res = await fetch(OVERPASS, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "casa-blackaller-map-build/1.0" },
      body: new URLSearchParams({ data: consulta }),
    });
    const texto = await res.text();
    if (res.ok && texto.startsWith("{")) {
      const json = JSON.parse(texto) as {
        osm3s: { timestamp_osm_base: string };
        elements: Array<{ type: "way" | "node"; id: number; tags?: Record<string, string>; lat?: number; lon?: number; geometry?: Array<{ lat: number; lon: number }> }>;
      };
      const elementos: Elemento[] = json.elements.map((e) => ({
        tipo: e.type,
        id: e.id,
        tags: Object.fromEntries(Object.entries(e.tags ?? {}).filter(([k]) => TAGS.includes(k))),
        coords: (e.geometry ?? [{ lat: e.lat ?? 0, lon: e.lon ?? 0 }]).map((p) => [Number(p.lon.toFixed(6)), Number(p.lat.toFixed(6))]),
      }));
      elementos.sort((a, b) => a.tipo.localeCompare(b.tipo) || a.id - b.id);
      const extracto: Extracto = {
        fuente: "OpenStreetMap via the Overpass API (scripts/mapa-llegar/consulta.overpassql)",
        licencia: "© OpenStreetMap contributors, Open Database License (ODbL) 1.0 — https://www.openstreetmap.org/copyright",
        timestamp_osm_base: json.osm3s.timestamp_osm_base,
        consulta,
        elementos,
      };
      writeFileSync(EXTRACTO, `${JSON.stringify(extracto)}\n`);
      console.log(`osm-extract.json: ${elementos.length} elements, OSM base ${extracto.timestamp_osm_base}`);
      return;
    }
    console.log(`Overpass answered ${res.status} (attempt ${intento}); retrying in ${espera / 1000} s`);
    await new Promise((r) => setTimeout(r, espera));
    espera *= 2;
  }
  throw new Error("Overpass did not answer; try again later");
}

// ── projection ───────────────────────────────────────────────────────────────────────────────────
const LAT_MEDIA = (LAT_NORTE + LAT_SUR) / 2;
const KM_LAT = 110.574;
const KM_LON = 111.32 * Math.cos((LAT_MEDIA * Math.PI) / 180);
/** Drawing units per km. */
const ESCALA = ALTO / ((LAT_NORTE - LAT_SUR) * KM_LAT);
type P = [number, number];
const proyectar = ([lon, lat]: [number, number]): P => [ANCHO / 2 + (lon - LON_CENTRO) * KM_LON * ESCALA, (LAT_NORTE - lat) * KM_LAT * ESCALA];

// ── simplification and clipping ──────────────────────────────────────────────────────────────────
function distSeg(p: P, a: P, b: P): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l = dx * dx + dy * dy;
  const t = l === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}
function douglasPeucker(pts: P[], tol: number): P[] {
  if (pts.length < 3) return pts;
  const keep = new Array<boolean>(pts.length).fill(false);
  keep[0] = keep[pts.length - 1] = true;
  const pila: Array<[number, number]> = [[0, pts.length - 1]];
  while (pila.length) {
    const [i, j] = pila.pop()!;
    let max = 0;
    let k = -1;
    for (let m = i + 1; m < j; m++) {
      const d = distSeg(pts[m]!, pts[i]!, pts[j]!);
      if (d > max) [max, k] = [d, m];
    }
    if (k !== -1 && max > tol) {
      keep[k] = true;
      pila.push([i, k], [k, j]);
    }
  }
  return pts.filter((_, k) => keep[k]);
}
const MARGEN = 6;
const dentro = ([x, y]: P) => x >= -MARGEN && x <= ANCHO + MARGEN && y >= -MARGEN && y <= ALTO + MARGEN;
/** Runs of points inside the frame (plus the first point outside on each side, the SVG clips it). */
function recortar(pts: P[]): P[][] {
  const tramos: P[][] = [];
  let actual: P[] = [];
  pts.forEach((p, k) => {
    const visible = dentro(p) || (k > 0 && dentro(pts[k - 1]!)) || (k < pts.length - 1 && dentro(pts[k + 1]!));
    if (visible) actual.push(p);
    else if (actual.length) {
      tramos.push(actual);
      actual = [];
    }
  });
  if (actual.length) tramos.push(actual);
  return tramos.filter((t) => t.length > 1);
}
const num = (v: number) => (Math.round(v * 10) / 10).toString();
function trazo(elementos: Elemento[]): string {
  const partes: string[] = [];
  for (const e of elementos) {
    for (const tramo of recortar(e.coords.map(proyectar))) {
      const s = douglasPeucker(tramo, SIMPLIFICAR);
      partes.push(`M${s.map(([x, y]) => `${num(x)} ${num(y)}`).join("L")}`);
    }
  }
  return partes.join("");
}
const centro = (e: Elemento): P => {
  const pts = e.coords.map(proyectar);
  return [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
};
const punto = ([x, y]: P) => ({ x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 });

function generar(): void {
  const ex = JSON.parse(readFileSync(EXTRACTO, "utf8")) as Extracto;
  const de = (f: (e: Elemento) => boolean) => ex.elementos.filter(f);
  const costa = de((e) => e.tags["natural"] === "coastline");
  const mex11 = de((e) => e.tags["ref"] === "MEX 11");
  const mex1 = de((e) => e.tags["ref"] === "MEX 1");
  const pista = de((e) => e.tags["aeroway"] === "runway");
  const pedregal = de((e) => e.tags["name"] === "Camino del Pedregal");
  const laPaz = de((e) => e.tags["place"] === "city");
  if (!costa.length || !mex11.length || !mex1.length || pista.length !== 1 || pedregal.length !== 1 || laPaz.length !== 1) {
    throw new Error("osm-extract.json does not hold the expected elements; re-run with --descargar");
  }

  // The zone: centred on Camino del Pedregal, its long axis along the nearest stretch of the road.
  const cz = centro(pedregal[0]!);
  let mejor: { d: number; a: P; b: P } = { d: Infinity, a: [0, 0], b: [0, 0] };
  for (const e of mex11) {
    const pts = e.coords.map(proyectar);
    for (let k = 1; k < pts.length; k++) {
      const d = distSeg(cz, pts[k - 1]!, pts[k]!);
      if (d < mejor.d) mejor = { d, a: pts[k - 1]!, b: pts[k]! };
    }
  }
  let giro = (Math.atan2(mejor.b[1] - mejor.a[1], mejor.b[0] - mejor.a[0]) * 180) / Math.PI;
  if (giro > 90) giro -= 180;
  if (giro < -90) giro += 180;

  // Label anchors from the data: the city node, the runway's middle, the road's northern end.
  const norte = mex11.flatMap((e) => e.coords).reduce((a, b) => (b[1] > a[1] ? b : a));

  const geo = {
    ancho: ANCHO,
    alto: ALTO,
    osmBase: ex.timestamp_osm_base,
    costa: trazo(costa),
    carreteraPichilingue: trazo(mex11),
    carretera1: trazo(mex1),
    pista: trazo(pista),
    laPaz: punto(proyectar(laPaz[0]!.coords[0]!)),
    aeropuerto: punto(centro(pista[0]!)),
    pichilingue: punto(proyectar(norte)),
    zona: {
      cx: punto(cz).x,
      cy: punto(cz).y,
      rx: Math.round(ZONA_KM.largo * ESCALA * 10) / 10,
      ry: Math.round(ZONA_KM.ancho * ESCALA * 10) / 10,
      giro: Math.round(giro),
    },
    kmPorUnidad: Math.round((1 / ESCALA) * 1000) / 1000,
  };
  const cuerpo =
    "// GENERATED by scripts/generar-mapa-llegar.ts from scripts/mapa-llegar/osm-extract.json — do not edit by hand.\n" +
    "// Map data © OpenStreetMap contributors, Open Database License (ODbL) 1.0: https://www.openstreetmap.org/copyright\n" +
    "// Change como-llegar (design D-1 .. D-3): projected, simplified paths in a 500 × 400 drawing; the\n" +
    "// zone is an approximate ellipse, never the house's point.\n" +
    `export const MAPA_LLEGAR = ${JSON.stringify(geo, null, 2)} as const;\n`;
  writeFileSync(SALIDA, cuerpo);
  console.log(`${SALIDA}: ${cuerpo.length} bytes`);
}

if (process.argv.includes("--descargar")) await descargar();
generar();
