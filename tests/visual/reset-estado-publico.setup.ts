// @not-prod-safe — deletes visible reviews (and their translations) and clears the Airbnb columns of ajustes in the LOCAL :8787 D1 through queryLocal.
// Task adm-6.5 (design D-15): the `visual-reset` setup project, a dependency of `visual` and `e2e`.
// A crashed or aborted estado-publico run can leave visible reviews or Airbnb values in the
// persistent :8787 D1 (.wrangler/state, reuseExistingServer); the parity shots, home.spec.ts,
// no-hardcoded-text.spec.ts and a11y.spec.ts need EMPTY public data. Scoped to what is public and what
// no e2e spec writes: only `visible = 1` reviews (panel-resenas.spec works with hidden ones), and the
// Airbnb columns only WHERE one is set (a no-op on empty data, so `actualizado_en` stays untouched).
import { expect, test } from "@playwright/test";
import { queryLocal } from "../e2e/integration/support";

const AIRBNB_SET = "airbnb_calificacion IS NOT NULL OR airbnb_resenas IS NOT NULL OR airbnb_url IS NOT NULL OR sello_superanfitrion = 1 OR sello_luxe = 1";

test("public state is empty: no visible review, no Airbnb value", () => {
  queryLocal(
    "DELETE FROM resena_traducciones WHERE resena_id IN (SELECT id FROM resenas WHERE visible = 1); DELETE FROM resenas WHERE visible = 1; " +
      `UPDATE ajustes SET airbnb_calificacion = NULL, airbnb_resenas = NULL, airbnb_url = NULL, sello_superanfitrion = 0, sello_luxe = 0 WHERE id = 1 AND (${AIRBNB_SET});`,
  );
  expect(queryLocal("SELECT COUNT(*) AS n FROM resenas WHERE visible = 1")).toEqual([{ n: 0 }]);
  expect(queryLocal(`SELECT COUNT(*) AS n FROM ajustes WHERE ${AIRBNB_SET}`)).toEqual([{ n: 0 }]);
});
