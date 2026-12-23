// @prod-safe — examples only. These seven alternatives describe one fictional test package.
import type { PaqueteComercial, SalidaPublica, TemporadaPublica } from "@/db/comercial";

const base: PaqueteComercial = {
  clave: "actividad-de-prueba", mundo: "agua", nombre: "Prueba", descripcion: "Solo pruebas",
  detalles: [], temporadas: [], proximaSalidaId: null,
};
const periodo: TemporadaPublica = {
  id: 20, anio: 2031, etiqueta: "", notas: null, estado: "abierta", salidas: [],
};
const salida: SalidaPublica = {
  id: 101, temporadaId: periodo.id, clave: base.clave, mundo: base.mundo,
  inicio: "2031-05-12", fin: "2031-05-12", plazas: null, notas: null,
  estado: "disponible", admiteSolicitudes: true,
};
const conSalidas = (...salidas: SalidaPublica[]): PaqueteComercial => ({
  ...base, temporadas: [{ ...periodo, salidas }],
  proximaSalidaId: salidas.find(s => s.admiteSolicitudes)?.id ?? null,
});

export const ejemplosCB06 = {
  proximamente: { ...base, temporadas: [{ ...periodo, anio: null, estado: "proximamente" }] },
  sinFechas: { ...base, temporadas: [{ ...periodo, estado: "por_confirmar" }] },
  varias: conSalidas(salida, { ...salida, id: 102, inicio: "2031-06-01", fin: "2031-06-03" }),
  agotada: conSalidas({ ...salida, estado: "agotada", plazas: 0, admiteSolicitudes: false }),
  precioPublico: conSalidas({ ...salida, precio: { centavos: 12500, moneda: "MXN", modalidad: "persona" } }),
  precioPrivado: conSalidas(salida),
  sinTemporada: base,
} satisfies Record<string, PaqueteComercial>;
