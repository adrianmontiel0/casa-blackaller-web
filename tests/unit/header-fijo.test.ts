// @prod-safe — pure functions and server markup; no I/O.
// Change header-fijo-contraste-nombres, task 1.2 (design D-1, D-2): the fixed-header controller's
// pure halves. `estadoHeader` turns the header's top edge into its state (solid as soon as it would
// leave the viewport, never on negative overscroll); `extensionBarra` turns the dock parent's box
// into the fixed bar's left / right insets (whole pixels, never negative, scrollbar excluded).
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { enInicio, estadoHeader, extensionBarra, HeaderDock, opacidadBajoBarra } from "@/components/site/MobileMenu";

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

// Change navegacion-home (design D-5, the owner's "alternative 3"): with the hero's bottom edge, the
// header stays transparent over the photo (sobre-foto) until the hero has passed the bar.
describe("estadoHeader over the home hero", () => {
  it("is sobre-foto while the hero's bottom edge is below the bar", () => {
    expect(estadoHeader(-1, 892, 97)).toBe("sobre-foto");
    expect(estadoHeader(-500, 392, 97)).toBe("sobre-foto");
    expect(estadoHeader(-794, 97.5, 97)).toBe("sobre-foto");
  });

  it("is solido once the hero has passed the bar", () => {
    expect(estadoHeader(-795, 97, 97)).toBe("solido");
    expect(estadoHeader(-900, 0, 97)).toBe("solido");
    expect(estadoHeader(-3000, -2100, 97)).toBe("solido");
  });

  it("stays arriba at the top whatever the hero, and is solido at once without one", () => {
    expect(estadoHeader(0, 892, 97)).toBe("arriba");
    expect(estadoHeader(40, 932, 97)).toBe("arriba");
    expect(estadoHeader(-1, null, 97)).toBe("solido");
    expect(estadoHeader(-1, undefined, 97)).toBe("solido");
  });
});

describe("opacidadBajoBarra (navegacion-home D-13)", () => {
  it("is 1 while the element's top is at least 64 px below the bar, 0 at or above the bar's edge", () => {
    expect(opacidadBajoBarra(500, 97)).toBe(1);
    expect(opacidadBajoBarra(161, 97)).toBe(1);
    expect(opacidadBajoBarra(129, 97)).toBe(0.5);
    expect(opacidadBajoBarra(97, 97)).toBe(0);
    expect(opacidadBajoBarra(-40, 97)).toBe(0);
  });
});

describe("enInicio", () => {
  it("is the home of the language with or without the trailing slash", () => {
    expect(enInicio("/es", "es")).toBe(true);
    expect(enInicio("/es/", "es")).toBe(true);
    expect(enInicio("/es/la-casa", "es")).toBe(false);
    expect(enInicio("/en", "es")).toBe(false);
    expect(enInicio(null, "es")).toBe(false);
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
