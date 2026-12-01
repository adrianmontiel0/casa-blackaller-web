// @prod-safe — pure: exercises panelDb() with a fake/absent DB binding; no database is touched.
import { afterEach, describe, expect, it, vi } from "vitest";
import { MISSING_DB_LOG, panelDb } from "@/components/panel/panelDb";

describe("panelDb (7.3: no env.DB! in the panel pages)", () => {
  afterEach(() => vi.restoreAllMocks());

  it("returns null and logs one fixed, data-free line when the DB binding is missing", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(panelDb({})).toBeNull();
    expect(log).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledWith(MISSING_DB_LOG);
    expect(MISSING_DB_LOG).not.toMatch(/@|\d{3,}/);
  });

  it("returns a Drizzle client when the binding exists, without logging", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const db = panelDb({ DB: {} as D1Database });
    expect(db).not.toBeNull();
    expect(typeof db!.select).toBe("function");
    expect(log).not.toHaveBeenCalled();
  });
});
