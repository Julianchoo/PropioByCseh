export const paymentPlans = [
  "contado",
  "financiado_usd",
  "financiado_pesos_cac",
  "requiere_revision",
] as const;

export type PaymentPlan = (typeof paymentPlans)[number];

export type ModalidadContrato = "usd_fijo" | "pesos_cac" | "requiere_revision";

export function paymentFieldsFromPlan(plan: PaymentPlan) {
  if (plan === "contado") {
    return { formaPago: "contado", modalidadContrato: null };
  }

  if (plan === "financiado_usd") {
    return { formaPago: "financiado", modalidadContrato: "usd_fijo" as const };
  }

  if (plan === "financiado_pesos_cac") {
    return { formaPago: "financiado", modalidadContrato: "pesos_cac" as const };
  }

  return { formaPago: "financiado", modalidadContrato: "requiere_revision" as const };
}

export function paymentPlanFromFields(
  formaPago: string | null | undefined,
  modalidadContrato: ModalidadContrato | null | undefined
): PaymentPlan | "" {
  if (formaPago === "contado") return "contado";
  if (modalidadContrato === "usd_fijo") return "financiado_usd";
  if (modalidadContrato === "pesos_cac") return "financiado_pesos_cac";
  if (modalidadContrato === "requiere_revision") return "requiere_revision";
  return "";
}
