// Field limits of the inquiry (OQ-22, OQ-11), free of zod so the public InquiryForm can import them
// without shipping the validation library (src/lib/validation/solicitud.ts re-exports them).
// huespedesMax bounds every form (experience groups up to 24, OQ-11); a stay (inicio, reservar,
// propuesta) is for at most huespedesMaxEstancia guests: the house sleeps 10 (owner's listing,
// change medios-la-casa D-9). Excursion counts keep their 24.
export const LIMITS = { nombre: 120, correo: 254, telefono: 40, mensaje: 2000, huespedesMin: 1, huespedesMax: 24, huespedesMaxEstancia: 10 } as const;
