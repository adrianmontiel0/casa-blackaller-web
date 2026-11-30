"use client";

import { useCallback, useEffect, useRef, type RefObject } from "react";
import type { Locale } from "@/i18n/config";

// Cloudflare Turnstile, explicit render (RD-7, extends T/src/components/site/reservar/Turnstile.tsx).
// Differences from T: invisible (`appearance: "interaction-only"` in a zero-size container, so pixel
// parity holds), the 4 route languages (OQ-25), and the script is loaded only when the user first
// interacts with a form (R01-9 budget: nothing at page load). The token is awaited at submit.

type TurnstileApi = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
};
declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
/** Cloudflare's documented always-pass TEST site key; used only on localhost (dev and tests). */
export const TURNSTILE_TEST_SITE_KEY = "1x00000000000000000000AA";
/** How long a submit waits for the token before sending without one (the server then fails closed). */
const TOKEN_TIMEOUT_MS = 15_000;

let loading: Promise<void> | null = null;
function loadScript(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SCRIPT;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      loading = null;
      reject(new Error("turnstile script failed"));
    };
    document.head.appendChild(s);
  });
  return loading;
}

/**
 * The site key for this host: Cloudflare's test key on localhost, otherwise the key inlined at build
 * (NEXT_PUBLIC_TURNSTILE_SITE_KEY, OQ-8). No key → no widget → empty token → the API answers 403.
 */
export function siteKeyForHost(hostname: string, configured: string | undefined): string | null {
  if (hostname === "localhost" || hostname === "127.0.0.1") return TURNSTILE_TEST_SITE_KEY;
  return configured || null;
}

export type TurnstileHandle = {
  /** Load the script and render the widget (idempotent); call on the first form interaction. */
  activate: () => void;
  /** Resolve with the current token, waiting for it if the widget is still working. */
  getToken: () => Promise<string>;
  /** Discard the token and ask the widget for a new one (after a 403). */
  reset: () => void;
};

/** Invisible Turnstile bound to `container`, in the route language. */
export function useTurnstile(lang: Locale): { container: RefObject<HTMLDivElement | null>; handle: TurnstileHandle } {
  const container = useRef<HTMLDivElement | null>(null);
  const widget = useRef<string | null>(null);
  const started = useRef(false);
  const token = useRef("");
  const waiters = useRef<Array<(t: string) => void>>([]);

  const settle = useCallback((value: string) => {
    token.current = value;
    if (!value) return;
    for (const resolve of waiters.current.splice(0)) resolve(value);
  }, []);

  const activate = useCallback(() => {
    if (started.current) return;
    started.current = true;
    const siteKey = siteKeyForHost(window.location.hostname, process.env["NEXT_PUBLIC_TURNSTILE_SITE_KEY"]);
    if (!siteKey) return;
    loadScript()
      .then(() => {
        if (!container.current || !window.turnstile) return;
        widget.current = window.turnstile.render(container.current, {
          sitekey: siteKey,
          language: lang,
          appearance: "interaction-only",
          callback: (t: string) => settle(t),
          "expired-callback": () => settle(""),
          "error-callback": () => settle(""),
        });
      })
      .catch(() => settle(""));
  }, [lang, settle]);

  const getToken = useCallback(() => {
    activate();
    if (token.current) return Promise.resolve(token.current);
    return new Promise<string>((resolve) => {
      waiters.current.push(resolve);
      setTimeout(() => {
        waiters.current = waiters.current.filter((w) => w !== resolve);
        resolve(token.current);
      }, TOKEN_TIMEOUT_MS);
    });
  }, [activate]);

  const reset = useCallback(() => {
    token.current = "";
    if (widget.current && window.turnstile) window.turnstile.reset(widget.current);
  }, []);

  useEffect(
    () => () => {
      if (widget.current && window.turnstile) window.turnstile.remove(widget.current);
      widget.current = null;
    },
    [],
  );

  return { container, handle: { activate, getToken, reset } };
}

/** Zero-size, out-of-flow mount point: the widget never takes space or shows a box (parity). */
export function TurnstileSlot({ container }: { container: RefObject<HTMLDivElement | null> }) {
  return (
    <div
      ref={container}
      data-turnstile=""
      aria-hidden="true"
      style={{ position: "absolute", width: 0, height: 0, overflow: "hidden" }}
    />
  );
}
