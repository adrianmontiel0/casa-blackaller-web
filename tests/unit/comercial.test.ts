// @not-prod-safe — writes exclusively to a disposable local D1.
import { expect, it, describe } from "vitest";
import { getDb } from "@/db/client";
import {
  archivarTemporada, catalogoComercial, crearSalida, crearTemporada, editarSalida,
  editarTemporada, listarSalidas, listarTemporadas, obtenerSalida, obtenerTemporada,
  proximasSalidas, salidaPublica,
} from "@/db/comercial";
import { listarPaquetes } from "@/db/paquetes";
import { datosSalida, datosTemporada, estadoComercial, fechaSalida, GRUPO_PERSONALIZADO, precioSalida } from "@/lib/comercial";
import { todayInMazatlan } from "@/lib/fechas";
import { getFreshMigratedD1 } from "./setup/d1";

const abierta = { estado: "abierta", visible: 1, anio: 2028 } as const;
const viaje = { inicio: "2028-02-29", fin: "2028-03-02", estado: "disponible", visible: 1, plazas: null } as const;
const ahora = new Date("2028-02-29T06:59:59Z");
const hoy = todayInMazatlan(ahora);

describe("CB-05 · fechas, cupo y dinero", () => {
  it.each([
    { inicio: "2027-02-29" }, { fin: "2028-13-01" }, { inicio: "2028-03-03" },
    { capacidad: 0 }, { capacidad: 1.5 }, { plazas: -1 }, { plazas: 1.2 },
    { plazas: 3, capacidad: 2 }, { precioCentavos: 500 }, { publicarPrecio: 1 },
    { precioCentavos: -10, moneda: "USD", modalidad: "persona" },
    { precioCentavos: 1.2, moneda: "MXN", modalidad: "grupo" },
    { precioCentavos: 1, moneda: "ABC", modalidad: "grupo" },
    { moneda: "USD", modalidad: "grupo" }, { temporadaId: 23 }, { estado: "invalido" },
  ])("rechaza %j", cambio => {
    expect(datosSalida.safeParse({ ...viaje, ...cambio }).success).toBe(false);
  });

  it("la regla personalizada no limita las salidas programadas", () => {
    expect(GRUPO_PERSONALIZADO).toEqual({ min: 6, max: 10 });
    expect(datosSalida.parse({ ...viaje, capacidad: 40, fin: viaje.inicio }).capacidad).toBe(40);
    expect(datosTemporada.safeParse({ estado: "abierta" }).success).toBe(false);
  });

  it("mantiene fechas y centavos en los cuatro idiomas", () => {
    expect(hoy).toBe("2028-02-28");
    expect(todayInMazatlan(new Date(ahora.getTime() + 1000))).toBe(viaje.inicio);
    for (const idioma of ["es", "en", "fr", "de"] as const) {
      expect(fechaSalida(viaje.inicio, idioma)).toContain("29");
      const importe = precioSalida({ centavos: Number.MAX_SAFE_INTEGER, moneda: "MXN" }, idioma);
      expect(importe).toContain("MXN");
      expect(importe.replace(/\D/g, "")).toBe("9007199254740991");
      expect(precioSalida({ centavos: 1, moneda: "USD" }, idioma)).toContain(idioma === "de" || idioma === "fr" ? ",01" : ".01");
    }
  });

  it("aplica estados explícitos, fechas y cupos en orden", () => {
    expect(estadoComercial(abierta, viaje, hoy)).toBe("disponible");
    expect(estadoComercial(abierta, viaje, viaje.inicio)).toBe("iniciada");
    expect(estadoComercial(abierta, viaje, viaje.fin)).toBe("iniciada");
    expect(estadoComercial(abierta, viaje, "2028-03-03")).toBe("finalizada");
    expect(estadoComercial(abierta, { ...viaje, estado: "cancelada" }, "2028-03-03")).toBe("cancelada");
    for (const estado of ["proximamente", "por_confirmar", "cerrada"] as const) {
      expect(estadoComercial({ ...abierta, estado }, viaje, hoy)).toBe("cerrada");
    }
    expect(estadoComercial(abierta, { ...viaje, plazas: 0 }, hoy)).toBe("agotada");
    expect(estadoComercial(abierta, { ...viaje, plazas: 2 }, hoy)).toBe("ultimos_lugares");
    expect(estadoComercial(abierta, { ...viaje, plazas: 3 }, hoy)).toBe("disponible");
  });
});

it("D1 · catálogo, gestión independiente, proyección privada y consulta individual", async () => {
  const local = await getFreshMigratedD1();
  try {
    const db = getDb(local.db);
    const catalogo = () => catalogoComercial(db, "agua", "fr", hoy);
    const agua = (await listarPaquetes(db)).find(p => p.clave === "mar-abierto")!;
    expect((await catalogo()).every(p => p.temporadas.length === 0 && p.proximaSalidaId === null)).toBe(true);
    const temporada = await crearTemporada(db, agua.id, abierta, ahora);
    const futura = await crearTemporada(db, agua.id, { ...abierta, anio: 2030, estado: "por_confirmar" }, ahora);
    const oculta = await crearTemporada(db, agua.id, { ...abierta, etiqueta: "Otra", visible: 0 }, ahora);
    expect(await listarTemporadas(db, agua.id)).toHaveLength(3);
    expect((await catalogo()).at(-1)?.temporadas).toMatchObject([
      { id: temporada.id, salidas: [] }, { id: futura.id, salidas: [] },
    ]);
    const secreta = await crearSalida(db, oculta.id, viaje, ahora);
    expect(await salidaPublica(db, secreta.id, hoy)).toBeNull();
    await editarTemporada(db, oculta.id, { estado: "borrador", visible: 1 }, ahora);
    expect(await salidaPublica(db, secreta.id, hoy)).toBeNull();

    const privada = await crearSalida(db, temporada.id, {
      ...viaje, inicio: "2028-12-31", fin: "2029-01-02", moneda: "USD", precioCentavos: 9876543, modalidad: "grupo",
    }, ahora);
    const primera = await crearSalida(db, temporada.id, { ...viaje, plazas: 1, capacidad: 18 }, ahora);
    const otra = await crearSalida(db, temporada.id, { ...viaje, referencia: "B", estado: "borrador" }, ahora);
    expect(await listarSalidas(db, temporada.id)).toHaveLength(3);
    expect(await salidaPublica(db, otra.id, hoy)).toBeNull();
    const vista = await catalogo();
    expect(vista.at(-1)?.proximaSalidaId).toBe(primera.id);
    expect(proximasSalidas(vista).map(s => s.id)).toEqual([primera.id, privada.id]);
    expect(JSON.stringify(vista)).not.toMatch(/9876543|USD|moneda|modalidad|precio/i);
    expect(await salidaPublica(db, privada.id, hoy)).not.toHaveProperty("precio");
    expect(await obtenerSalida(db, privada.id)).toMatchObject({ precioCentavos: 9876543 });
    await editarSalida(db, privada.id, { publicarPrecio: 1 }, ahora);
    expect((await salidaPublica(db, privada.id, hoy))?.precio).toEqual({ centavos: 9876543, moneda: "USD", modalidad: "grupo" });
    await editarSalida(db, privada.id, { estado: "agotada", modalidad: "persona" }, ahora);
    expect(await salidaPublica(db, privada.id, hoy)).toMatchObject({
      estado: "agotada", plazas: null, admiteSolicitudes: false, precio: { modalidad: "persona" },
    });
    await expect(editarSalida(db, primera.id, { plazas: 19 }, ahora)).rejects.toThrow();
    expect((await obtenerSalida(db, primera.id))?.plazas).toBe(1);
    await editarSalida(db, primera.id, { plazas: 0 }, ahora);
    expect(await salidaPublica(db, primera.id, hoy)).toMatchObject({ plazas: 0, estado: "agotada", admiteSolicitudes: false });
    expect(proximasSalidas(await catalogo())).toEqual([]);
    for (const estado of ["cerrada", "cancelada", "finalizada"] as const) {
      await editarSalida(db, primera.id, { estado, plazas: 10 }, ahora);
      expect(await salidaPublica(db, primera.id, hoy)).toMatchObject({ estado, admiteSolicitudes: false });
    }
    await editarSalida(db, primera.id, { estado: "disponible", visible: 0 }, ahora);
    expect(await salidaPublica(db, primera.id, hoy)).toBeNull();
    await editarSalida(db, primera.id, { visible: 1 }, ahora);
    expect(await salidaPublica(db, primera.id, viaje.inicio)).toMatchObject({ admiteSolicitudes: false });
    await local.db.prepare("UPDATE paquetes SET activo = 0 WHERE id = ?").bind(agua.id).run();
    expect(await salidaPublica(db, primera.id, hoy)).toBeNull();
    expect((await catalogo()).map(p => p.clave)).not.toContain(agua.clave);
    await local.db.prepare("UPDATE paquetes SET activo = 1 WHERE id = ?").bind(agua.id).run();
    await editarTemporada(db, temporada.id, { estado: "cerrada" }, ahora);
    expect(await salidaPublica(db, primera.id, hoy)).toMatchObject({ estado: "cerrada", admiteSolicitudes: false });
    await archivarTemporada(db, temporada.id, ahora);
    expect(await obtenerTemporada(db, temporada.id)).toMatchObject({ visible: 0, estado: "cerrada" });
    expect(await salidaPublica(db, primera.id, hoy)).toBeNull();
    expect(await listarSalidas(db, temporada.id)).toHaveLength(3);
  } finally {
    await local.dispose();
  }
}, 30000);
