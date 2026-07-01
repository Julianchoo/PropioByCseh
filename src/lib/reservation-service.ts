import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { departamentos, leads, reservas } from "@/lib/schema";

export type CreateReservationInput = {
  proyectoId: string;
  departamentoId: string;
  leadId: string;
  comercialId: string;
  formaPago?: string | undefined;
  montoReserva?: string | undefined;
  precioAcordado?: string | undefined;
  modalidadContrato?: "usd_fijo" | "pesos_cac" | "requiere_revision" | null | undefined;
  cantidadCuotas?: number | null | undefined;
  cuotaMensual?: string | null | undefined;
  saldoFinanciado?: string | null | undefined;
  fechaReserva?: string | null | undefined;
  fechaFirma?: string | null | undefined;
  tipoCambioBna?: string | null | undefined;
  expiresAt?: Date;
  notas?: string | undefined;
  metadata?: Record<string, unknown>;
};

export type ReservationProjectScope = {
  proyectoId: string;
  departamentoProyectoId: string;
  leadProyectoId: string;
};

export function validateReservationProjectScope(scope: ReservationProjectScope) {
  if (scope.departamentoProyectoId !== scope.proyectoId) {
    throw new Error("El departamento no pertenece al proyecto de la reserva.");
  }

  if (scope.leadProyectoId !== scope.proyectoId) {
    throw new Error("El lead no pertenece al proyecto de la reserva.");
  }
}

export async function createReservation(input: CreateReservationInput) {
  return db.transaction(async (tx) => {
    const [departamento] = await tx
      .select({
        id: departamentos.id,
        proyectoId: departamentos.proyectoId,
      })
      .from(departamentos)
      .where(eq(departamentos.id, input.departamentoId))
      .limit(1);

    if (!departamento) {
      throw new Error("Departamento no encontrado.");
    }

    const [lead] = await tx
      .select({
        id: leads.id,
        proyectoId: leads.proyectoId,
      })
      .from(leads)
      .where(eq(leads.id, input.leadId))
      .limit(1);

    if (!lead) {
      throw new Error("Lead no encontrado.");
    }

    validateReservationProjectScope({
      proyectoId: input.proyectoId,
      departamentoProyectoId: departamento.proyectoId,
      leadProyectoId: lead.proyectoId,
    });

    const [activeReservation] = await tx
      .select({ id: reservas.id })
      .from(reservas)
      .where(and(eq(reservas.departamentoId, input.departamentoId), eq(reservas.estado, "activa")))
      .limit(1);

    if (activeReservation) {
      throw new Error("El departamento ya tiene una reserva activa.");
    }

    const [reservation] = await tx
      .insert(reservas)
      .values({
        proyectoId: input.proyectoId,
        departamentoId: input.departamentoId,
        leadId: input.leadId,
        comercialId: input.comercialId,
        formaPago: input.formaPago,
        montoReserva: input.montoReserva,
        precioAcordado: input.precioAcordado,
        modalidadContrato: input.modalidadContrato,
        cantidadCuotas: input.cantidadCuotas,
        cuotaMensual: input.cuotaMensual,
        saldoFinanciado: input.saldoFinanciado,
        fechaReserva: input.fechaReserva,
        fechaFirma: input.fechaFirma,
        tipoCambioBna: input.tipoCambioBna,
        expiresAt: input.expiresAt,
        notas: input.notas,
        metadata: input.metadata ?? {},
      })
      .returning();

    await tx
      .update(departamentos)
      .set({ estado: "reservado" })
      .where(
        and(
          eq(departamentos.id, input.departamentoId),
          eq(departamentos.proyectoId, input.proyectoId)
        )
      );

    return reservation;
  });
}
