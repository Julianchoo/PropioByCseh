import { eq } from "drizzle-orm";
import { z } from "zod";
import { isAuthError, requireApiAuth } from "@/lib/api-auth";
import { db } from "@/lib/db";
import { paymentFieldsFromPlan, paymentPlans } from "@/lib/payment-plan";
import { createReservation } from "@/lib/reservation-service";
import { leads } from "@/lib/schema";

const numericStringSchema = z
  .union([z.string().trim().regex(/^\d+(\.\d+)?$/), z.number().finite().nonnegative()])
  .transform(String)
  .nullable()
  .optional();

const createReservationSchema = z.object({
  proyectoId: z.string().uuid(),
  departamentoId: z.string().uuid(),
  leadId: z.string().uuid(),
  planPago: z.enum(paymentPlans),
  montoReserva: numericStringSchema,
  precioAcordado: numericStringSchema,
  cantidadCuotas: z.number().int().positive().nullable().optional(),
  cuotaMensual: numericStringSchema,
  saldoFinanciado: numericStringSchema,
  fechaReserva: z.string().date().nullable().optional(),
  fechaFirma: z.string().date().nullable().optional(),
  tipoCambioBna: numericStringSchema,
  notas: z.string().trim().max(2000).optional(),
});

export async function POST(request: Request) {
  const authResult = await requireApiAuth();
  if (isAuthError(authResult)) return authResult;

  const parsed = createReservationSchema.safeParse(await request.json());

  if (!parsed.success) {
    return Response.json(
      { error: "Datos invalidos.", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  try {
    if (authResult.user.role !== "admin") {
      const [lead] = await db
        .select({ assignedToUserId: leads.assignedToUserId })
        .from(leads)
        .where(eq(leads.id, parsed.data.leadId))
        .limit(1);

      if (!lead || lead.assignedToUserId !== authResult.user.id) {
        return Response.json(
          { error: "Solo podes reservar con leads asignados a tu usuario." },
          { status: 403 }
        );
      }
    }

    const paymentFields = paymentFieldsFromPlan(parsed.data.planPago);
    const reserva = await createReservation({
      proyectoId: parsed.data.proyectoId,
      departamentoId: parsed.data.departamentoId,
      leadId: parsed.data.leadId,
      comercialId: authResult.user.id,
      ...(parsed.data.montoReserva !== undefined && { montoReserva: parsed.data.montoReserva ?? undefined }),
      ...(parsed.data.precioAcordado !== undefined && { precioAcordado: parsed.data.precioAcordado ?? undefined }),
      formaPago: paymentFields.formaPago,
      modalidadContrato: paymentFields.modalidadContrato,
      ...(parsed.data.cantidadCuotas !== undefined && { cantidadCuotas: parsed.data.cantidadCuotas }),
      ...(parsed.data.cuotaMensual !== undefined && { cuotaMensual: parsed.data.cuotaMensual }),
      ...(parsed.data.saldoFinanciado !== undefined && { saldoFinanciado: parsed.data.saldoFinanciado }),
      ...(parsed.data.fechaReserva !== undefined && { fechaReserva: parsed.data.fechaReserva }),
      ...(parsed.data.fechaFirma !== undefined && { fechaFirma: parsed.data.fechaFirma }),
      ...(parsed.data.tipoCambioBna !== undefined && { tipoCambioBna: parsed.data.tipoCambioBna }),
      ...(parsed.data.notas !== undefined && { notas: parsed.data.notas }),
    });

    return Response.json({ reserva }, { status: 201 });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "No se pudo crear la reserva." },
      { status: 400 }
    );
  }
}
