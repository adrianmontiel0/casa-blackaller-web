// @not-prod-safe — deletes visible reviews (and their translations), clears the Airbnb, payment and cómo llegar columns of ajustes, and deletes test packages / restores the six seeded ones in the LOCAL :8787 D1 through queryLocal.
// Task adm-6.5 (design D-15): the `visual-reset` setup project, a dependency of `visual` and `e2e`.
// A crashed or aborted estado-publico run can leave visible reviews or Airbnb values in the
// persistent :8787 D1 (.wrangler/state, reuseExistingServer); the parity shots, home.spec.ts,
// no-hardcoded-text.spec.ts and a11y.spec.ts need EMPTY public data. Scoped to what is public and what
// no e2e spec writes: only `visible = 1` reviews (panel-resenas.spec works with hidden ones), and the
// Airbnb columns only WHERE one is set (a no-op on empty data, so `actualizado_en` stays untouched).
import { expect, test } from "@playwright/test";
import { queryLocal } from "../e2e/integration/support";

// Run 4 item 8: the payment data feed every proposal's "forma de pago" section; the proposal specs and
// the approved document shots need it empty (cleared only WHERE one is set, like the Airbnb columns).
const PAGO_SET = "pago_banco IS NOT NULL OR pago_beneficiario IS NOT NULL OR pago_clabe IS NOT NULL OR pago_whatsapp IS NOT NULL";
// Change como-llegar: the transfer times show on the home (approved header shots) and the exact
// location on confirmed proposals; both empty unless a spec sets them (como-llegar.spec.ts).
const LLEGADA_SET =
  "traslado_lap IS NOT NULL OR traslado_sjd IS NOT NULL OR traslado_lto IS NOT NULL OR ubicacion_url IS NOT NULL OR ubicacion_indicaciones IS NOT NULL";
// Change paquetes-panel: the experience pages show the D1 packages; e2e (package-pick) and the visual
// shots expect exactly the six seeded by migration 0006, active, in their original order. Test
// packages are always named "… prueba" (tests/e2e/estado-publico/paquetes.spec.ts).
const SEMILLA = ["bautismo-de-buceo", "pecios-y-arrecife", "mar-abierto", "sierra-de-la-laguna", "pinturas-rupestres", "volcan-tres-virgenes"];
const PAQUETES_RESET =
  "DELETE FROM paquetes WHERE lower(nombre_es) LIKE '%prueba%'; " +
  SEMILLA.map((clave, i) => `UPDATE paquetes SET activo = 1, orden = ${(i % 3) + 1} WHERE clave = '${clave}' AND (activo <> 1 OR orden <> ${(i % 3) + 1});`).join(" ");
const AIRBNB_SET = "airbnb_calificacion IS NOT NULL OR airbnb_resenas IS NOT NULL OR airbnb_url IS NOT NULL OR airbnb_resenas_url IS NOT NULL OR vrbo_calificacion IS NOT NULL OR vrbo_resenas IS NOT NULL OR vrbo_url IS NOT NULL OR vrbo_resenas_url IS NOT NULL OR sello_superanfitrion = 1 OR sello_luxe = 1";

test("public state is empty: no visible review, no Airbnb value, no payment data, no cómo llegar data; the six seeded packages", () => {
  queryLocal(
    "DELETE FROM resena_traducciones WHERE resena_id IN (SELECT id FROM resenas WHERE visible = 1); DELETE FROM resenas WHERE visible = 1; " +
      `UPDATE ajustes SET airbnb_calificacion = NULL, airbnb_resenas = NULL, airbnb_url = NULL, airbnb_resenas_url = NULL, vrbo_calificacion = NULL, vrbo_resenas = NULL, vrbo_url = NULL, vrbo_resenas_url = NULL, sello_superanfitrion = 0, sello_luxe = 0 WHERE id = 1 AND (${AIRBNB_SET}); ` +
      `UPDATE ajustes SET pago_banco = NULL, pago_beneficiario = NULL, pago_clabe = NULL, pago_whatsapp = NULL WHERE id = 1 AND (${PAGO_SET}); ` +
      "UPDATE ajustes SET traslado_lap = NULL, traslado_sjd = NULL, traslado_lto = NULL, ubicacion_url = NULL, ubicacion_indicaciones = NULL " +
      `WHERE id = 1 AND (${LLEGADA_SET}); ` +
      PAQUETES_RESET,
  );
  expect(queryLocal("SELECT COUNT(*) AS n FROM resenas WHERE visible = 1")).toEqual([{ n: 0 }]);
  expect(queryLocal(`SELECT COUNT(*) AS n FROM ajustes WHERE ${AIRBNB_SET}`)).toEqual([{ n: 0 }]);
  expect(queryLocal(`SELECT COUNT(*) AS n FROM ajustes WHERE ${PAGO_SET}`)).toEqual([{ n: 0 }]);
  expect(queryLocal(`SELECT COUNT(*) AS n FROM ajustes WHERE ${LLEGADA_SET}`)).toEqual([{ n: 0 }]);
  expect(queryLocal("SELECT clave FROM paquetes WHERE activo = 1 ORDER BY mundo, orden").map((r) => r["clave"])).toEqual(SEMILLA);
});
