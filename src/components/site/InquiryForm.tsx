"use client";

import { useCallback, useMemo, useRef, useState, type CSSProperties, type FormEvent, type InputHTMLAttributes, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionary";
import { isCalendarDate, mesMas } from "@/lib/fechas";
import { LIMITS } from "@/lib/validation/limites";
import { AreaTexto } from "@/components/forms/AreaTexto";
import { AvisoFormulario, MensajeCampo, ResumenErrores, propsCampo, useEnfocarPrimerError, type CampoError } from "@/components/forms/ErroresFormulario";
import { RangoFechas, type Ocupacion } from "@/components/forms/SelectorFechas";
import { Stepper } from "./Stepper";
import { TurnstileSlot, useTurnstile } from "./Turnstile";

type Origen = "inicio" | "reservar" | "experiencias-agua" | "experiencias-tierra";

/** Confirmar propuesta (R07-2, OQ-4): reservar prefilled from the proposal, sent as origen=propuesta. */
export type PropuestaPrefill = { slug: string; llegada?: string; salida?: string; huespedes: number | null };
type FormText = Dictionary["form"];
type ErrorCode = keyof FormText["errors"];
/** Field errors of the current form: input id → API error code (`required`, `invalid`, …). */
type Errors = Partial<Record<string, string>>;

/** R03-2: "Al enviar aceptas el aviso de privacidad", beside the submit (same row, same mono note style). */
function Consent({ lang, text, style }: { lang: Locale; text: string; style: CSSProperties }) {
  return (
    <a className="mono" href={`/${lang}/aviso-de-privacidad`} style={style}>
      {text}
    </a>
  );
}

/** A `.fld` cell: the label, the control and its message (shared MensajeCampo, not an alert). */
function Celda({ id, label, mensaje, full, children }: { id: string; label: string; mensaje?: string; full?: boolean; children: ReactNode }) {
  return (
    <div className={full ? "fld full" : "fld"}>
      <label htmlFor={id}>{label}</label>
      {children}
      <MensajeCampo id={id} mensaje={mensaje} />
    </div>
  );
}

/** A single-line input with the shared ARIA wiring of its error. */
function Input({ error, ...props }: InputHTMLAttributes<HTMLInputElement> & { id: string; error?: string }) {
  return <input {...props} {...propsCampo(props.id, error)} />;
}

/** Field name → input id of each variant (ids of the static markup). */
const IDS: Record<"H" | "R" | "X", Record<string, string>> = {
  H: { nombre: "h-nombre", correo: "h-correo", telefono: "h-tel", huespedes: "h-hue", llegada: "h-lle", salida: "h-sal", mensaje: "h-msg" },
  R: { nombre: "r-nom", correo: "r-cor", telefono: "r-tel", llegada: "r-lle", salida: "r-sal", mensaje: "r-msg" },
  X: { paquete: "x-pkg", llegada: "x-lle", salida: "x-sal", nombre: "x-nom", correo: "x-cor", mensaje: "x-msg" },
};

/** Wait for the availability pre-check, never longer (design D-8). */
const DISPONIBILIDAD_TIMEOUT_MS = 5000;

/**
 * R09 pre-check (design D-8): the same-origin `GET /api/disponibilidad`, with the proposal slug when
 * the form confirms one (its own block and Airbnb's echo of it are then not counted). `false` only on
 * a definite `{disponible:false}`; any failure (timeout, network, non-200, odd body) → `null`, and
 * the caller posts anyway: the inquiry endpoint stays authoritative.
 */
async function consultarDisponibilidad(llegada: string, salida: string, propuesta: string | undefined): Promise<boolean | null> {
  const q = new URLSearchParams({ llegada, salida });
  if (propuesta) q.set("propuesta", propuesta);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DISPONIBILIDAD_TIMEOUT_MS);
  try {
    const res = await fetch(`/api/disponibilidad?${q.toString()}`, { cache: "no-store", signal: controller.signal });
    if (!res.ok) return null;
    const body = (await res.json()) as { disponible?: unknown } | null;
    return typeof body?.disponible === "boolean" ? body.disponible : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Browser constraint (same as the static markup: required, type=email, min/max) → API error code. */
function constraintCode(el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement): ErrorCode | null {
  const v = el.validity;
  if (v.valueMissing) return "required";
  if (v.rangeUnderflow || v.rangeOverflow) return "out_of_range";
  if (v.typeMismatch || v.badInput || v.stepMismatch || v.patternMismatch) return "invalid";
  if (v.tooLong) return "too_long";
  return null;
}

/** A date field is a text input now (design D-1): empty → `required`, not an ISO calendar date → `invalid`. */
function dateCode(value: string): ErrorCode | null {
  if (value === "") return "required";
  return isCalendarDate(value) ? null : "invalid";
}

/** Months loaded beyond the visible ones each time the calendar opens or moves (design D-5). */
const MESES_ADELANTE = 5;

/**
 * Occupied nights of the public calendar (design D-5): `GET /api/disponibilidad?desde&hasta`, with
 * `propuesta=<slug>` when the form confirms a proposal (its own nights are then free). The picker
 * asks for its visible months; this adds the five months ahead, requests only the months not loaded
 * or loading yet (one contiguous span per call) and caches the answer by month. Any failure (network,
 * timeout, non-200, odd body) → `estado: "error"`: nothing is struck and the picker shows
 * `fechas.sinDisponibilidad`; the submit pre-check and the server still decide.
 */
function useOcupacion(propuesta: string | undefined): Ocupacion {
  const noches = useRef(new Map<string, Set<string>>());
  const pendientes = useRef(new Set<string>());
  const enCurso = useRef(0);
  const fallo = useRef(false);
  const [estado, setEstado] = useState<NonNullable<Ocupacion["estado"]>>("listo");
  const [version, setVersion] = useState(0);

  const asegurar = useCallback(
    (desde: string, hasta: string) => {
      const ultimo = mesMas(mesMas(hasta.slice(0, 7), -1), MESES_ADELANTE);
      const faltan: string[] = [];
      for (let mes = desde.slice(0, 7); mes <= ultimo; mes = mesMas(mes, 1)) {
        if (!noches.current.has(mes) && !pendientes.current.has(mes)) faltan.push(mes);
      }
      if (faltan.length === 0) return;
      const meses: string[] = [];
      for (let mes = faltan[0]!; mes <= faltan[faltan.length - 1]!; mes = mesMas(mes, 1)) meses.push(mes);
      for (const mes of meses) pendientes.current.add(mes);
      if (enCurso.current === 0) fallo.current = false;
      enCurso.current += 1;
      setEstado("cargando");

      const q = new URLSearchParams({ desde: `${meses[0]}-01`, hasta: `${mesMas(meses[meses.length - 1]!, 1)}-01` });
      if (propuesta) q.set("propuesta", propuesta);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), DISPONIBILIDAD_TIMEOUT_MS);
      fetch(`/api/disponibilidad?${q.toString()}`, { cache: "no-store", signal: controller.signal })
        .then(async (res) => {
          const body = res.ok ? ((await res.json()) as { ocupadas?: unknown } | null) : null;
          const lista = body?.ocupadas;
          if (!Array.isArray(lista) || !lista.every((n): n is string => typeof n === "string" && isCalendarDate(n))) {
            throw new Error("disponibilidad");
          }
          for (const mes of meses) noches.current.set(mes, new Set(lista.filter((n) => n.startsWith(`${mes}-`))));
        })
        .catch(() => {
          fallo.current = true;
        })
        .finally(() => {
          clearTimeout(timer);
          for (const mes of meses) pendientes.current.delete(mes);
          enCurso.current -= 1;
          if (enCurso.current === 0) setEstado(fallo.current ? "error" : "listo");
          setVersion((v) => v + 1);
        });
    },
    [propuesta],
  );

  return useMemo(
    () => ({
      // `version` changes after every answer, so the picker re-renders with the new nights.
      ocupada: (fecha: string) => (version >= 0 && noches.current.get(fecha.slice(0, 7))?.has(fecha)) ?? false,
      asegurar,
      estado,
    }),
    [asegurar, estado, version],
  );
}

/**
 * The inquiry forms (docs/ROUTE_MAP.md §8): Form H (home #reservar), Form R (reservar) and Form X
 * (experience pages: paquete select with stable keys, persona stepper). Ids, names, labels and
 * placeholders are the static ones; the dates use the site's own range picker (`RangoFechas`, design
 * D-1/D-2, occupied nights struck from `GET /api/disponibilidad?desde&hasta`) and `mensaje` the shared
 * auto-growing `AreaTexto` (D-11). Submission (R05, OQ-3/OQ-12): client constraints (`noValidate`;
 * dates by value: empty → required, not ISO → invalid), then the R09 availability pre-check
 * (`GET /api/disponibilidad`, 5 s; occupied nights → `no_disponible` on llegada and no POST), then JSON
 * `POST /api/solicitud` with `idioma` from the route, the Turnstile token and the honeypot `sitio_web`;
 * the button is disabled from the pre-check on (label unchanged); any non-200 resets Turnstile for the
 * retry; success navigates to `/[lang]/gracias?id=<id>` (no personal data in the URL). Errors go
 * through the shared mechanism (design D-7): field messages, one `role="alert"` summary with links
 * above the submit row (the generic failure as its warning), and the first invalid field in document
 * order scrolled to and focused after each failed submit. Every value is kept on failure.
 */
export function InquiryForm({
  lang,
  t,
  origen,
  packages,
  selectedPackage,
  onPackageChange,
  departure,
  onSending,
  prefill,
}: {
  lang: Locale;
  t: FormText;
  origen: Origen;
  /** Reservar only: the proposal being confirmed. */
  prefill?: PropuestaPrefill | null;
  /** Form X only: the paquete options (stable key + localized label), in card order. */
  packages?: Array<{ key: string; label: string }>;
  selectedPackage?: string;
  onPackageChange?: (key: string) => void;
  onSending?: (sending: boolean) => void;
  departure?: {
    id: number;
    plazas: number | null;
    limitText: string;
    stale: boolean;
    summary: ReactNode;
    unavailable: (issue: "capacity" | "unknown") => void;
  };
}) {
  const variant = origen === "inicio" ? "H" : origen === "reservar" ? "R" : "X";
  const ids = IDS[variant];
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState(false);
  const [intento, setIntento] = useState(0);
  const [sending, setSending] = useState(false);
  const inFlight = useRef(false);
  const router = useRouter();
  const { container, handle: turnstile } = useTurnstile(lang);
  const ocupacion = useOcupacion(prefill?.slug);
  const message = (code: string) => t.errors[(code in t.errors ? code : "invalid") as ErrorCode];
  const error = (id: string) => {
    const code = errors[id];
    return code ? message(code) : undefined;
  };

  /** Field name → its label (the summary link text). */
  const labels: Record<string, string> = {
    nombre: t.nombre,
    correo: t.correo,
    telefono: t.telefono,
    huespedes: t.huespedes,
    llegada: t.llegada,
    salida: t.salida,
    mensaje: t.mensaje,
    paquete: t.paquete,
  };
  const campos: CampoError[] = Object.entries(ids).flatMap(([name, id]) => {
    const codigo = errors[id];
    if (departure && (name === "llegada" || name === "salida")) return [];
    return codigo ? [{ id, etiqueta: labels[name] ?? name, codigo }] : [];
  });
  useEnfocarPrimerError(campos, intento);

  /** A failed submit: show these field errors (and the generic warning), then focus the first. */
  const fallar = (found: Errors, generic: boolean) => {
    setErrors(found);
    setFormError(generic);
    setIntento((n) => n + 1);
  };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current || departure?.stale) return;
    const form = event.currentTarget;
    turnstile.activate();

    const value = (name: string) => {
      const el = form.elements.namedItem(name);
      return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement
        ? el.value.trim()
        : "";
    };

    // 1. Client constraints of the static markup (dates checked by value), in the page language.
    const found: Errors = {};
    for (const [name, id] of Object.entries(ids)) {
      if (name === "llegada" || name === "salida") {
        if (departure) continue;
        const code = dateCode(value(name));
        if (code) found[id] = code;
        continue;
      }
      const el = form.elements.namedItem(name);
      if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement)) continue;
      const code = constraintCode(el);
      if (code) found[id] = code;
    }
    const llegada = value("llegada");
    const salida = value("salida");
    const salidaId = ids["salida"];
    if (!departure && salidaId && !found[salidaId] && !found[ids["llegada"] ?? ""] && salida <= llegada) {
      found[salidaId] = "after_llegada";
    }
    if (Object.keys(found).length > 0) {
      fallar(found, false);
      return;
    }
    setErrors({});
    setFormError(false);

    // The double-submit guard is taken BEFORE the awaited pre-check (design D-8): a second click or
    // Enter during the wait starts neither a second check nor a second inquiry.
    inFlight.current = true;
    setSending(true);
    onSending?.(true);

    // 2. Availability pre-check (R09): occupied nights → the field error on llegada, no POST, every
    // typed value kept and the guard released. Any failure → continue (the server decides).
    const llegadaId = ids["llegada"];
    if (!departure && llegadaId && (await consultarDisponibilidad(llegada, salida, prefill?.slug)) === false) {
      inFlight.current = false;
      setSending(false);
      onSending?.(false);
      fallar({ [llegadaId]: "no_disponible" }, false);
      return;
    }

    // 3. JSON POST to the single inquiry endpoint.
    const huespedes = value("huespedes");
    const payload = {
      nombre: value("nombre"),
      correo: value("correo"),
      telefono: value("telefono") || null,
      ...(departure ? { salida_id: departure.id } : { llegada, salida }),
      huespedes: huespedes === "" ? null : Number(huespedes),
      origen: prefill ? "propuesta" : origen,
      idioma: lang,
      ...(prefill ? { propuesta_slug: prefill.slug } : {}),
      ...(variant === "X" ? { paquete: value("paquete") || null } : {}),
      mensaje: value("mensaje") || null,
      turnstileToken: await turnstile.getToken(),
      sitio_web: (form.elements.namedItem("sitio_web") as HTMLInputElement | null)?.value ?? "",
    };
    try {
      const res = await fetch("/api/solicitud", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = (await res.json().catch(() => null)) as { id?: string; fields?: Record<string, string> } | null;
      if (res.ok && body?.id) {
        router.push(`/${lang}/gracias?id=${encodeURIComponent(body.id)}`);
        return; // stays disabled while the page navigates
      }
      // The token was spent by the Worker (design D-8, INTEGRATION_MAP 0.9): a retry needs a fresh one
      // after ANY non-200 answer, not only after a Turnstile 403.
      turnstile.reset();
      const apiErrors: Errors = {};
      let unplaced = res.status !== 400 || !body?.fields;
      for (const [field, code] of Object.entries(body?.fields ?? {})) {
        if (departure && field === "salida_id") {
          departure.unavailable(code === "capacity" ? "capacity" : "unknown");
          continue;
        }
        const id = ids[field];
        if (id) apiErrors[id] = code;
        else unplaced = true;
      }
      fallar(apiErrors, unplaced);
    } catch {
      turnstile.reset();
      fallar({}, true);
    }
    inFlight.current = false;
    setSending(false);
    onSending?.(false);
  }

  // Without JavaScript the browser POSTs to the API (no personal data ever goes into a URL).
  const action = "/api/solicitud";
  // Shared by every variant: the errors just above the submit row, the honeypot (off-screen, out of
  // the grid flow, unreachable by keyboard and screen readers) and the zero-size Turnstile.
  // RD-50: without JavaScript the form cannot send; say so in the mono note style, above the submit row.
  const noscript = (
    <noscript>
      <p className="full mono">{t.noscript}</p>
    </noscript>
  );
  // The form's single role="alert" (design D-7): the summary with links, the generic failure as its
  // warning (`[data-form-error]`, same text). Rendered only when there is something to say, so the
  // page at rest keeps the static layout; `.full` spans the grid row.
  const errorsBlock = (campos.length > 0 || formError) && (
    <div className="full">
      {campos.length > 0 ? (
        <ResumenErrores campos={campos} aviso={formError ? t.errors.generic : null} textos={t.resumen} />
      ) : (
        <AvisoFormulario texto={t.errors.generic} />
      )}
    </div>
  );
  const hidden = (
    <>
      <div aria-hidden="true" style={{ position: "absolute", left: -10000, top: 0, width: 1, height: 1, overflow: "hidden" }}>
        <input name="sitio_web" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
      </div>
      <TurnstileSlot container={container} />
    </>
  );
  const formProps = {
    className: "fgrid",
    action,
    method: "post" as const,
    noValidate: true,
    onSubmit: submit,
    onFocus: turnstile.activate,
    onPointerDown: turnstile.activate,
  };
  /** The arrival / departure pair and its calendar row; R starts from the proposal being confirmed. */
  const fechas = (lle: string, sal: string) => (
    <RangoFechas
      locale={lang}
      textos={t.fechas}
      llegada={{ id: lle, name: "llegada", label: t.llegada, error: error(lle), requerido: true, valorInicial: prefill?.llegada }}
      salida={{ id: sal, name: "salida", label: t.salida, error: error(sal), requerido: true, valorInicial: prefill?.salida }}
      ocupacion={ocupacion}
      desdeHoy
    />
  );
  const mensaje = (id: string, placeholder: string) => (
    <Celda id={id} label={t.mensaje} mensaje={error(id)} full>
      <AreaTexto id={id} name="mensaje" placeholder={placeholder} error={error(id)} />
    </Celda>
  );

  if (variant === "H") {
    return (
      <form {...formProps} id="solicitud-estancia" aria-label={t.labelReserva} style={{ scrollMarginTop: 120 }}>
        <p className="full small">{t.obligatorios}</p>
        <Celda id="h-nombre" label={t.nombre} mensaje={error("h-nombre")}>
          <Input id="h-nombre" name="nombre" required type="text" placeholder={t.placeholderNombre} error={error("h-nombre")} />
        </Celda>
        <Celda id="h-correo" label={t.correo} mensaje={error("h-correo")}>
          <Input id="h-correo" name="correo" required type="email" placeholder={t.placeholderCorreo} error={error("h-correo")} />
        </Celda>
        <Celda id="h-tel" label={t.telefono} mensaje={error("h-tel")}>
          <Input id="h-tel" name="telefono" type="tel" placeholder={t.placeholderTelefono} error={error("h-tel")} />
        </Celda>
        <Celda id="h-hue" label={t.huespedes} mensaje={error("h-hue")}>
          <Input id="h-hue" name="huespedes" type="number" min="1" max={String(LIMITS.huespedesMaxEstancia)} placeholder={t.placeholderHuespedes} error={error("h-hue")} />
        </Celda>
        {fechas("h-lle", "h-sal")}
        {mensaje("h-msg", t.placeholderMensajeInicio)}
        {noscript}
        {errorsBlock}
        <div className="full" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 20 }}>
          <button className="btn btn-ink" type="submit" disabled={sending}>
            {t.enviar}
          </button>
          <p className="mono" role="status" style={{ color: "#5D4A50" }}>
            {sending ? t.enviando : t.notaSolicitud}
          </p>
          <Consent lang={lang} text={t.consent} style={{ color: "#5D4A50" }} />
        </div>
        {hidden}
      </form>
    );
  }
  if (variant === "R") {
    return (
      <form {...formProps} id="solicitud-estancia" aria-label={t.labelReserva} style={{ scrollMarginTop: 120 }}>
        <p className="full small">{t.obligatorios}</p>
        <Celda id="r-nom" label={t.nombre} mensaje={error("r-nom")}>
          <Input id="r-nom" name="nombre" required type="text" placeholder={t.placeholderNombre} error={error("r-nom")} />
        </Celda>
        <Celda id="r-cor" label={t.correo} mensaje={error("r-cor")}>
          <Input id="r-cor" name="correo" required type="email" placeholder={t.placeholderCorreo} error={error("r-cor")} />
        </Celda>
        <Celda id="r-tel" label={t.telefono} mensaje={error("r-tel")}>
          <Input id="r-tel" name="telefono" type="tel" placeholder={t.placeholderTelefono} error={error("r-tel")} />
        </Celda>
        <div className="fld">
          <span className="mono">{t.huespedes}</span>
          <Stepper
            max={LIMITS.huespedesMaxEstancia}
            initial={prefill?.huespedes ? Math.min(LIMITS.huespedesMaxEstancia, Math.max(1, prefill.huespedes)) : 2}
            lessLabel={t.huespedMenos}
            moreLabel={t.huespedMas}
            fontSize={30}
          />
        </div>
        {fechas("r-lle", "r-sal")}
        {mensaje("r-msg", t.placeholderMensajeReservar)}
        {noscript}
        {errorsBlock}
        <div className="full" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 14 }}>
          <button className="btn btn-ink" type="submit" disabled={sending}>
            {t.enviar}
          </button>
          <p className="mono" role="status" style={{ color: "#5D4A50" }}>
            {sending ? t.enviando : t.notaSolicitud}
          </p>
          <Consent lang={lang} text={t.consent} style={{ color: "#5D4A50" }} />
        </div>
        {hidden}
      </form>
    );
  }
  return (
    <form {...formProps} aria-label={t.labelInfo}>
      <input type="hidden" name="origen" value={origen} />
      {departure?.summary}
      <Celda id="x-pkg" label={t.paquete} mensaje={error("x-pkg")} full>
        <select id="x-pkg" name="paquete" value={selectedPackage} disabled={sending} onChange={e => onPackageChange?.(e.target.value)} {...propsCampo("x-pkg", error("x-pkg"))}>
          {[...(packages ?? []), { key: "aun-no-se", label: t.aunNoSe }].map((option) => (
            <option key={option.key} value={option.key}>
              {option.label}
            </option>
          ))}
        </select>
      </Celda>
      <div className="fld full">
        <span className="mono" id="x-pp">
          {t.personas}
        </span>
        <Stepper
          key={departure && !departure.stale ? departure.id : undefined}
          max={Math.min(LIMITS.huespedesMax, departure?.plazas ?? LIMITS.huespedesMax)}
          initial={Math.min(2, departure?.plazas ?? 2)}
          limitText={departure?.plazas != null && departure.plazas <= LIMITS.huespedesMax ? departure.limitText : undefined}
          disabled={sending || departure?.stale}
          lessLabel={t.personaMenos}
          moreLabel={t.personaMas}
          fontSize={34}
          labelledBy="x-pp"
        />
      </div>
      {!departure && fechas("x-lle", "x-sal")}
      <Celda id="x-nom" label={t.nombre} mensaje={error("x-nom")}>
        <Input id="x-nom" name="nombre" required type="text" placeholder={t.placeholderNombre} error={error("x-nom")} />
      </Celda>
      <Celda id="x-cor" label={t.correo} mensaje={error("x-cor")}>
        <Input id="x-cor" name="correo" required type="email" placeholder={t.placeholderCorreo} error={error("x-cor")} />
      </Celda>
      {mensaje("x-msg", t.placeholderMensajeExperiencia)}
      {noscript}
      {errorsBlock}
      <div className="full" style={{ display: "flex", flexWrap: "wrap", gap: 14 }}>
        <button className="btn btn-sand" type="submit" disabled={sending || departure?.stale}>
          {t.solicitar}
        </button>
        {sending && <span className="mono" role="status">{t.enviando}</span>}
        <Consent lang={lang} text={t.consent} style={{ alignSelf: "center", opacity: 0.8 }} />
      </div>
      {hidden}
    </form>
  );
}
