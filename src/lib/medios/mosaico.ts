// Change medios-la-casa (design D-4): the mosaic of a /la-casa section as explicit rows. Each row is a
// flex line whose items grow by their aspect ratio, so every photo keeps its whole frame (no crop),
// a row has one height, and vertical photos simply take less width. Pure, client-safe.
import type { FotoDatos } from "./claves";

/**
 * Row sizes for n photos: up to 3 in one row; otherwise a lead row of 2, then rows of 3, never a
 * lone photo in the last row (…3+1 becomes …2+2).
 */
export function filasDe(n: number): number[] {
  if (n <= 0) return [];
  if (n <= 3) return [n];
  const filas = [2];
  let resto = n - 2;
  while (resto > 0) {
    if (resto === 4) {
      filas.push(2, 2);
      break;
    }
    const k = Math.min(3, resto);
    filas.push(k);
    resto -= k;
  }
  return filas;
}

export type CeldaMosaico = { foto: FotoDatos; indice: number; ratio: number; sizes: string };

/**
 * Photos grouped in rows with their `sizes`: on wide screens a row spans about `anchoVw` of the
 * viewport; on phones a row of 3 shows its first photo full width and the other two side by side
 * (src/styles/la-casa.css), a row of 2 stays side by side.
 */
export function mosaico(fotos: FotoDatos[], anchoVw = 70): CeldaMosaico[][] {
  let i = 0;
  return filasDe(fotos.length).map((k) => {
    const fila = fotos.slice(i, i + k);
    const ratios = fila.map((f) => f.w / f.h);
    const total = ratios.reduce((a, b) => a + b, 0);
    const celdas = fila.map((foto, j) => {
      const ratio = ratios[j]!;
      const ancho = Math.ceil((ratio / total) * anchoVw);
      const resto = total - (ratios[0] ?? 0);
      const movil = k === 3 ? (j === 0 ? 100 : Math.ceil((ratio / resto) * 100)) : Math.ceil((ratio / total) * 100);
      return { foto, indice: i + j, ratio, sizes: `(min-width: 980px) ${ancho}vw, ${movil}vw` };
    });
    i += k;
    return celdas;
  });
}
