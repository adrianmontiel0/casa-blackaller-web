# Project principles

> Rendered by `scripts/principles/principles.py` from `.architect-team/principles.json`.
> Do not hand-edit this file: every change goes through the engine CLI
> (`/architect-team:principles` or `python scripts/principles/cli.py`), which re-renders it.
> An agent changes it ONLY through that CLI.

**Precedence:** the user's explicit instruction in this run > confirmed principles > CT6 defaults.

**Soft cap:** 15 confirmed principles (currently 11).

## Confirmed (11)

- **P-R1** `reuse` - Extend an existing module before composing, reusing, or building new. _(source: document `skills/reuse-first-design/SKILL.md` - "**Extend** an existing module — add a method, branch, or component to something that already exists.")_
- **P-R2** `reuse` - Compose with existing modules via their public interface before reusing as-is or building new. _(source: document `skills/reuse-first-design/SKILL.md` - "**Compose** with existing modules via their public interface.")_
- **P-R3** `reuse` - Reuse an existing module as-is before building new. _(source: document `skills/reuse-first-design/SKILL.md` - "**Reuse** an existing module as-is.")_
- **P-R4** `reuse` - Build new only when extend, compose, and reuse are demonstrably insufficient, and only with a documented Reuse Decision. _(source: document `skills/reuse-first-design/SKILL.md` - "**Build new** — only when 1-3 are demonstrably insufficient, AND only with a documented Reuse Decision.")_
- **P-01** `process` - No public prices anywhere on the site; prices appear only on private proposals. _(source: extracted `/Users/adrianmontiel/codigo200ai/.casa-blackaller-web-worktrees/casa-blackaller-v2-nextjs/requirements/00-contexto.md` - "Sin precios públicos; solo aparecen en propuestas privadas.")_
- **P-02** `process` - Never invent reviews, ratings, schedules, prices or contact data; anything missing stays as a [placeholder] in brackets. _(source: extracted `/Users/adrianmontiel/codigo200ai/.casa-blackaller-web-worktrees/casa-blackaller-v2-nextjs/requirements/00-contexto.md` - "No inventar reseñas, calificaciones, horarios, precios ni datos de contacto. Lo que falte se queda como `[placeholder]` entre corchetes.")_
- **P-03** `ui` - No 'Press and awards' section. _(source: extracted `/Users/adrianmontiel/codigo200ai/.casa-blackaller-web-worktrees/casa-blackaller-v2-nextjs/requirements/00-contexto.md` - "Sin sección de "Prensa y premios".")_
- **P-04** `ui` - No glassmorphism, flashy gradients, emojis or generic iconography. _(source: extracted `/Users/adrianmontiel/codigo200ai/.casa-blackaller-web-worktrees/casa-blackaller-v2-nextjs/requirements/00-contexto.md` - "Nada de glassmorphism, degradados llamativos, emojis ni iconografía genérica.")_
- **P-05** `ui` - Motion stays subtle (fades, colour transitions); never capture or hijack the scroll. _(source: extracted `/Users/adrianmontiel/codigo200ai/.casa-blackaller-web-worktrees/casa-blackaller-v2-nextjs/requirements/00-contexto.md` - "Movimiento sutil (fundidos, transiciones de color). Nunca capturar el scroll.")_
- **P-06** `ui` - The logo is never modified. _(source: extracted `/Users/adrianmontiel/codigo200ai/.casa-blackaller-web-worktrees/casa-blackaller-v2-nextjs/requirements/00-contexto.md` - "El logo no se modifica.")_
- **P-07** `testing` - Tests run against the real backend (local D1, Turnstile test keys, real server); only email sending may be mocked (mock_testing_authorized) when no Resend API key is available. _(source: extracted `/Users/adrianmontiel/codigo200ai/.casa-blackaller-web-worktrees/casa-blackaller-v2-nextjs/requirements/00-contexto.md` - "Si no hay API key en el entorno de pruebas, la integración de correo puede saltarse y registrarse como `mock_testing_authorized` **solo para el envío de correo**; todo lo demás corre contra el backend real.")_

## Proposed - awaiting confirmation (0)

_(none)_

## Retired

_(none)_
