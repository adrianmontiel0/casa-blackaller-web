// @prod-safe — pure functions and server markup; no I/O.
// Change header-fijo-contraste-nombres, task 1.2 (design D-1, D-2): the fixed-header controller's
// pure halves. `estadoHeader` turns the header's top edge into its state (solid as soon as it would
// leave the viewport, never on negative overscroll); `extensionBarra` turns the dock parent's box
// into the fixed bar's left / right insets (whole pixels, never negative, scrollbar excluded).
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { estadoHeader, extensionBarra, HeaderDock } from "@/components/site/MobileMenu";

describe("estadoHeader", () => {
  it("is solido once the top edge is above the viewport top", () => {
    expect(estadoHeader(-1)).toBe("solido");
    expect(estadoHeader(-0.5)).toBe("solido");
    expect(estadoHeader(-929)).toBe("solido");
  });

  it("stays arriba at or below the viewport top", () => {
    expect(estadoHeader(0)).toBe("arriba");
    expect(estadoHeader(1)).toBe("arriba");
    expect(estadoHeader(487)).toBe("arriba");
  });

  it("stays arriba on negative overscroll (iOS rubber band pushes the page down)", () => {
    expect(estadoHeader(60)).toBe("arriba");
    expect(estadoHeader(0.25)).toBe("arriba");
  });
});

describe("extensionBarra", () => {
  it("full-width parent: no inset on either side", () => {
    expect(extensionBarra(0, 1440, 1440)).toEqual({ izq: 0, der: 0 });
    expect(extensionBarra(0, 390, 390)).toEqual({ izq: 0, der: 0 });
  });

  it("reservar at 1440: the form column (7/12 of the grid) starts at 600", () => {
    expect(extensionBarra(600, 1440, 1440)).toEqual({ izq: 600, der: 0 });
  });

  it("rounds sub-pixel edges to whole pixels", () => {
    expect(extensionBarra(593.75, 1424, 1424)).toEqual({ izq: 594, der: 0 });
    expect(extensionBarra(12.4, 1427.6, 1440)).toEqual({ izq: 12, der: 12 });
  });

  it("measures against the viewport without the scrollbar (clientWidth)", () => {
    // 15 px classic scrollbar: clientWidth 1425 and the parent ends there, so no right inset.
    expect(extensionBarra(0, 1425, 1425)).toEqual({ izq: 0, der: 0 });
  });

  it("never returns a negative inset", () => {
    expect(extensionBarra(-3, 1450, 1440)).toEqual({ izq: 0, der: 0 });
  });
});

describe("HeaderDock server markup", () => {
  it("renders the arriba state: dock > bar > children, with the variant", () => {
    const html = renderToStaticMarkup(
      createElement(HeaderDock, { variante: "hero" } as Parameters<typeof HeaderDock>[0], createElement("header", { className: "hdr pad wrap" }, "x")),
    );
    expect(html).toBe('<div class="hdr-dock" data-variante="hero" data-estado="arriba"><div class="hdr-bar"><header class="hdr pad wrap">x</header></div></div>');
  });
});
