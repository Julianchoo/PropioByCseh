import { eq } from "drizzle-orm";
import { z } from "zod";
import { isAuthError, requireApiAuth } from "@/lib/api-auth";
import { db } from "@/lib/db";
import { createReservation } from "@/lib/reservation-service";
import { leads } from "@/lib/schema";

const createReservationSchema = z.object({
  proyectoId: z.string().uuid(),
  departamentoId: z.string().uuid(),
  leadId: z.string().uuid(),
  formaPago: z.string().trim().max(120).optional(),
  montoReserva: z.string().trim().max(40).optional(),
  precioAcordado: z.string().trim().max(40).optional(),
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

    const reserva = await createReservation({
      proyectoId: parsed.data.proyectoId,
      departamentoId: parsed.data.departamentoId,
      leadId: parsed.data.leadId,
      comercialId: authResult.user.id,
      ...(parsed.data.formaPago !== undefined && {
        formaPago: parsed.data.formaPago,
      }),
      ...(parsed.data.montoReserva !== undefined && {
        montoReserva: parsed.data.montoReserva,
      }),
      ...(parsed.data.precioAcordado !== undefined && {
        precioAcordado: parsed.data.precioAcordado,
      }),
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
