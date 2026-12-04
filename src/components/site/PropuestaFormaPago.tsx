import type { Propuesta } from "@/db/schema";
import type { Monto } from "@/lib/validation/propuesta";

export type PropuestaFormaPagoProps = {
  /** The stored proposal the document renders. */
  propuesta: Propuesta;
  /** The anticipo to pay now (`montosAnticipo` of the total), or null when the proposal has no total. */
  anticipo: Monto | null;
};

/**
 * Reserved "forma de pago" slot of the proposal document, placed after the anticipo section
 * (change propuesta-documento-anticipo, design D-7, RD-P12). It renders nothing — no element,
 * heading, text or placeholder — until Run 4 (requirements-ajustes item 8: Stripe payment link and
 * bank transfer) fills it with the payment data for `anticipo`.
 */
export function PropuestaFormaPago(props: PropuestaFormaPagoProps): null {
  void props;
  return null;
}
