"use client";

import {
  createContext,
  useContext,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
} from "react";
import { useRouter } from "next/navigation";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionary";
import { Stepper } from "./Stepper";
import { TurnstileSlot, useTurnstile } from "./Turnstile";

type Origen = "inicio" | "reservar" | "experiencias-agua" | "experiencias-tierra";

/** Confirmar propuesta (R07-2, OQ-4): reservar prefilled from the proposal, sent as origen=propuesta. */
export type PropuestaPrefill = { slug: string; llegada?: string; salida?: string; huespedes: number | null };
type FormText = Dictionary["form"];
type ErrorCode = keyof FormText["errors"];
type Errors = Partial<Record<string, string>>;

/** Inline field errors of the current form, keyed by input id. */
const ErrorsContext = createContext<Errors>({});

/** R03-2: "Al enviar aceptas el aviso de privacidad", beside the submit (same row, same mono note style). */
function Consent({ lang, text, style }: { lang: Locale; text: string; style: CSSProperties }) {
  return (
    <a className="mono" href={`/${lang}/aviso-de-privacidad`} style={style}>
      {text}
    </a>
  );
}

/** `.fld` with its label; the inline error (if any) appears under the control, in the mono note style. */
function Field({ id, label, full, children }: { id: string; label: string; full?: boolean; children: ReactNode }) {
  const error = useContext(ErrorsContext)[id];
  return (
    <div className={full ? "fld full" : "fld"}>
      <label htmlFor={id}>{label}</label>
      {children}
      {error && (
        <p id={`${id}-error`} className="mono" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** aria-invalid / aria-describedby for a control from the current errors. */
function useInvalid(id: string) {
  const error = useContext(ErrorsContext)[id];
  return error ? { "aria-invalid": true as const, "aria-describedby": `${id}-error` } : {};
}

function Input(props: InputHTMLAttributes<HTMLInputElement> & { id: string }) {
  return <input {...props} {...useInvalid(props.id)} />;
}

function TextArea(props: TextareaHTMLAttributes<HTMLTextAreaElement> & { id: string }) {
  return <textarea {...props} {...useInvalid(props.id)}></textarea>;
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

/**
 * The inquiry forms (docs/ROUTE_MAP.md §8): Form H (home #reservar), Form R (reservar) and Form X
 * (experience pages: paquete select with stable keys, persona stepper). Markup, ids, labels and
 * placeholders are the static ones. Submission (R05, OQ-3/OQ-12): browser constraints with inline
 * errors (`noValidate`), then the R09 availability pre-check (`GET /api/disponibilidad`, 5 s; occupied
 * nights → `no_disponible` on llegada and no POST), then JSON `POST /api/solicitud` with `idioma` from
 * the route, the Turnstile token and the honeypot `sitio_web`; the button is disabled from the
 * pre-check on (label unchanged); a failure shows one generic .mono message above the submit row and
 * keeps every value, and any non-200 resets Turnstile for the retry; success navigates to
 * `/[lang]/gracias?id=<id>` (no personal data in the URL).
 */
export function InquiryForm({
  lang,
  t,
  origen,
  packages,
  selectedPackage,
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
}) {
  const variant = origen === "inicio" ? "H" : origen === "reservar" ? "R" : "X";
  const ids = IDS[variant];
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState(false);
  const [sending, setSending] = useState(false);
  const inFlight = useRef(false);
  const router = useRouter();
  const { container, handle: turnstile } = useTurnstile(lang);
  const message = (code: string) => t.errors[(code in t.errors ? code : "invalid") as ErrorCode];

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    const form = event.currentTarget;
    turnstile.activate();

    // 1. Browser constraints of the static markup, shown inline in the page language.
    const found: Errors = {};
    for (const [name, id] of Object.entries(ids)) {
      const el = form.elements.namedItem(name);
      if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement)) continue;
      const code = constraintCode(el);
      if (code) found[id] = message(code);
    }
    const value = (name: string) => {
      const el = form.elements.namedItem(name);
      return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement
        ? el.value.trim()
        : "";
    };
    const llegada = value("llegada");
    const salida = value("salida");
    if (llegada && salida && salida <= llegada && ids["salida"] && !found[ids["salida"]]) {
      found[ids["salida"]] = message("after_llegada");
    }
    setFormError(false);
    setErrors(found);
    const firstInvalid = Object.keys(found)[0];
    if (firstInvalid) {
      document.getElementById(firstInvalid)?.focus();
      return;
    }

    // The double-submit guard is taken BEFORE the awaited pre-check (design D-8): a second click or
    // Enter during the wait starts neither a second check nor a second inquiry.
    inFlight.current = true;
    setSending(true);

    // 2. Availability pre-check (R09): occupied nights → the field error on llegada, no POST, every
    // typed value kept and the guard released. Any failure → continue (the server decides).
    const llegadaId = ids["llegada"];
    if (llegadaId && (await consultarDisponibilidad(llegada, salida, prefill?.slug)) === false) {
      setErrors({ [llegadaId]: message("no_disponible") });
      inFlight.current = false;
      setSending(false);
      document.getElementById(llegadaId)?.focus();
      return;
    }

    // 3. JSON POST to the single inquiry endpoint.
    const huespedes = value("huespedes");
    const payload = {
      nombre: value("nombre"),
      correo: value("correo"),
      telefono: value("telefono") || null,
      llegada,
      salida,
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
        const id = ids[field];
        if (id) apiErrors[id] = message(code);
        else unplaced = true;
      }
      setErrors(apiErrors);
      setFormError(unplaced);
    } catch {
      turnstile.reset();
      setFormError(true);
    }
    inFlight.current = false;
    setSending(false);
  }

  // Without JavaScript the browser POSTs to the API (no personal data ever goes into a URL).
  const action = "/api/solicitud";
  // Shared by every variant: the generic error just above the submit row, the honeypot (off-screen,
  // out of the grid flow, unreachable by keyboard and screen readers) and the zero-size Turnstile.
  // RD-50: without JavaScript the form cannot send; say so in the mono note style, above the submit row.
  const noscript = (
    <noscript>
      <p className="full mono">{t.noscript}</p>
    </noscript>
  );
  const genericError = formError && (
    <p className="full mono" role="alert" data-form-error="">
      {t.errors.generic}
    </p>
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

  let body: ReactNode;
  if (variant === "H") {
    body = (
      <form {...formProps} aria-label={t.labelReserva}>
        <Field id="h-nombre" label={t.nombre}>
          <Input id="h-nombre" name="nombre" required type="text" placeholder={t.placeholderNombre} />
        </Field>
        <Field id="h-correo" label={t.correo}>
          <Input id="h-correo" name="correo" required type="email" placeholder={t.placeholderCorreo} />
        </Field>
        <Field id="h-tel" label={t.telefono}>
          <Input id="h-tel" name="telefono" type="tel" placeholder={t.placeholderTelefono} />
        </Field>
        <Field id="h-hue" label={t.huespedes}>
          <Input id="h-hue" name="huespedes" type="number" min="1" max="24" placeholder={t.placeholderHuespedes} />
        </Field>
        <Field id="h-lle" label={t.llegada}>
          <Input id="h-lle" name="llegada" required type="date" />
        </Field>
        <Field id="h-sal" label={t.salida}>
          <Input id="h-sal" name="salida" required type="date" />
        </Field>
        <Field id="h-msg" label={t.mensaje} full>
          <TextArea id="h-msg" name="mensaje" placeholder={t.placeholderMensajeInicio} />
        </Field>
        {noscript}
        {genericError}
        <div className="full" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 20 }}>
          <button className="btn btn-ink" type="submit" disabled={sending}>
            {t.enviar}
          </button>
          <p className="mono" style={{ color: "#5D4A50" }}>
            {t.notaInicio}
          </p>
          <Consent lang={lang} text={t.consent} style={{ color: "#5D4A50" }} />
        </div>
        {hidden}
      </form>
    );
  } else if (variant === "R") {
    body = (
      <form {...formProps} aria-label={t.labelReserva}>
        <Field id="r-nom" label={t.nombre}>
          <Input id="r-nom" name="nombre" required type="text" placeholder={t.placeholderNombre} />
        </Field>
        <Field id="r-cor" label={t.correo}>
          <Input id="r-cor" name="correo" required type="email" placeholder={t.placeholderCorreo} />
        </Field>
        <Field id="r-tel" label={t.telefono}>
          <Input id="r-tel" name="telefono" type="tel" placeholder={t.placeholderTelefono} />
        </Field>
        <div className="fld">
          <span className="mono">{t.huespedes}</span>
          <Stepper
            max={prefill ? 24 : 16}
            initial={prefill?.huespedes ? Math.min(24, Math.max(1, prefill.huespedes)) : 2}
            lessLabel={t.huespedMenos}
            moreLabel={t.huespedMas}
            fontSize={30}
          />
        </div>
        <Field id="r-lle" label={t.llegada}>
          <Input id="r-lle" name="llegada" required type="date" defaultValue={prefill?.llegada} />
        </Field>
        <Field id="r-sal" label={t.salida}>
          <Input id="r-sal" name="salida" required type="date" defaultValue={prefill?.salida} />
        </Field>
        <Field id="r-msg" label={t.mensaje} full>
          <TextArea id="r-msg" name="mensaje" placeholder={t.placeholderMensajeReservar} />
        </Field>
        {noscript}
        {genericError}
        <div className="full" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 14 }}>
          <button className="btn btn-ink" type="submit" disabled={sending}>
            {t.enviar}
          </button>
          <p className="mono" style={{ color: "#5D4A50" }}>
            {t.notaReservar}
          </p>
          <Consent lang={lang} text={t.consent} style={{ color: "#5D4A50" }} />
        </div>
        {hidden}
      </form>
    );
  } else {
    body = (
      <form {...formProps} aria-label={t.labelInfo}>
        <input type="hidden" name="origen" value={origen} />
        <Field id="x-pkg" label={t.paquete} full>
          <select id="x-pkg" name="paquete" defaultValue={selectedPackage}>
            {[...(packages ?? []), { key: "aun-no-se", label: t.aunNoSe }].map((option) => (
              <option key={option.key} value={option.key}>
                {option.label}
              </option>
            ))}
          </select>
        </Field>
        <div className="fld full">
          <span className="mono" id="x-pp">
            {t.personas}
          </span>
          <Stepper max={24} lessLabel={t.personaMenos} moreLabel={t.personaMas} fontSize={34} labelledBy="x-pp" />
        </div>
        <Field id="x-lle" label={t.llegada}>
          <Input id="x-lle" name="llegada" required type="date" />
        </Field>
        <Field id="x-sal" label={t.salida}>
          <Input id="x-sal" name="salida" required type="date" />
        </Field>
        <Field id="x-nom" label={t.nombre}>
          <Input id="x-nom" name="nombre" required type="text" placeholder={t.placeholderNombre} />
        </Field>
        <Field id="x-cor" label={t.correo}>
          <Input id="x-cor" name="correo" required type="email" placeholder={t.placeholderCorreo} />
        </Field>
        <Field id="x-msg" label={t.mensaje} full>
          <TextArea id="x-msg" name="mensaje" placeholder={t.placeholderMensajeExperiencia} />
        </Field>
        {noscript}
        {genericError}
        <div className="full" style={{ display: "flex", flexWrap: "wrap", gap: 14 }}>
          <button className="btn btn-sand" type="submit" disabled={sending}>
            {t.solicitar}
          </button>
          <a className="btn btn-line" href="#whatsapp" style={{ color: "#F6F1EB" }}>
            {t.whatsapp}
          </a>
          <Consent lang={lang} text={t.consent} style={{ alignSelf: "center", opacity: 0.8 }} />
        </div>
        {hidden}
      </form>
    );
  }
  return <ErrorsContext.Provider value={errors}>{body}</ErrorsContext.Provider>;
}
