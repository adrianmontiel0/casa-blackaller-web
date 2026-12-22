import type { CSSProperties, HTMLAttributes, KeyboardEvent, ReactNode } from "react";

// Shell primitives shared by every page (RD-3). No hooks and no "use client": they render as
// server components and can also be composed inside client islands (TimeOfDayGallery).

type CustomProps = CSSProperties & Record<`--${string}`, string>;

/** `.tab` label that sits on top of a section, coloured by `--c` (static markup `<div class="tab">`). */
export function Tab({ label, style }: { label: string; style?: CustomProps }) {
  return (
    <div className="tab" style={style}>
      <span className="dot"></span>
      <span className="mono">{label}</span>
    </div>
  );
}

type SectionProps = Omit<HTMLAttributes<HTMLElement>, "style"> & {
  as?: "section" | "footer" | "main";
  /** Section colour, written as the `--c` custom property. */
  c: string;
  /** Text of the `.tab` label; omitted when the section has none. */
  tab?: string;
  /** Extra classes after `sec` (e.g. `dark`). */
  extraClass?: string;
  style?: CustomProps;
  children: ReactNode;
  [data: `data-${string}`]: string | boolean | undefined;
};

/** `.sec` block with its grain, `--c` colour and optional `.tab`. */
export function Section({ as = "section", c, tab, extraClass, style, children, ...rest }: SectionProps) {
  const Tag = as;
  return (
    <Tag className={extraClass ? `sec ${extraClass}` : "sec"} style={{ "--c": c, ...style } as CustomProps} {...rest}>
      {tab !== undefined && <Tab label={tab} />}
      {children}
    </Tag>
  );
}

/** Grain placeholder `.ph` with the isotipo, used wherever a client photo is still pending (P-02). */
export function PhotoPlaceholder({
  label,
  iso = "/assets/img/isotipo.png",
  style,
}: {
  label: string;
  iso?: string;
  style?: CSSProperties;
}) {
  return (
    <div className="ph" style={{ height: "100%", ...style }}>
      <img className={iso === "/assets/img/isotipo.png" ? "iso marca-oscura" : "iso"} src={iso} alt="" loading="lazy" />
      <span className="mono">{label}</span>
    </div>
  );
}

/**
 * Keyboard for a row of selectable buttons (WAI-ARIA tabs pattern, automatic activation): ArrowRight /
 * ArrowLeft move to the next / previous item (wrapping), Home / End to the first / last; the new item
 * is selected and focused. `selector` finds the items among the button's siblings. Callers give the
 * selected item tabIndex 0 and the others -1 (roving tabindex).
 */
export function selectByArrowKeys(event: KeyboardEvent<HTMLElement>, current: number, count: number, select: (next: number) => void, selector: string) {
  const keys: Record<string, number> = { ArrowRight: (current + 1) % count, ArrowLeft: (current - 1 + count) % count, Home: 0, End: count - 1 };
  const next = keys[event.key];
  if (next === undefined) return;
  event.preventDefault();
  select(next);
  event.currentTarget.parentElement?.querySelectorAll<HTMLElement>(selector)[next]?.focus();
}
