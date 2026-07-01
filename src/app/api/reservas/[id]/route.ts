import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { isAuthError, requireApiAuth } from "@/lib/api-auth";
import { createContratoForReserva } from "@/lib/cuenta-corriente";
import { db } from "@/lib/db";
import { departamentos, reservas } from "@/lib/schema";

const updateReservationSchema = z.object({
  estado: z.enum(["activa", "realizada", "cancelada", "vencida"]),
  confirmarEdicionVendida: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const authResult = await requireApiAuth();
  if (isAuthError(authResult)) return authResult;

  const { id } = await params;
  const parsed = updateReservationSchema.safeParse(await request.json());

  if (!parsed.success) {
    return Response.json({ error: "Estado invalido." }, { status: 400 });
  }

  if (authResult.user.role !== "admin" && parsed.data.estado === "realizada") {
    return Response.json(
      { error: "Solo un admin puede marcar una reserva como realizada." },
      { status: 403 }
    );
  }

  const [currentReservation] = await db
    .select({ comercialId: reservas.comercialId, estado: reservas.estado })
    .from(reservas)
    .where(eq(reservas.id, id))
    .limit(1);

  if (!currentReservation) {
    return Response.json({ error: "Reserva no encontrada." }, { status: 404 });
  }

  if (
    authResult.user.role !== "admin" &&
    currentReservation.comercialId !== authResult.user.id
  ) {
    return Response.json(
      { error: "No podes modificar reservas de otro comercial." },
      { status: 403 }
    );
  }

  if (
    currentReservation.estado === "realizada" &&
    !parsed.data.confirmarEdicionVendida
  ) {
    return Response.json(
      { error: "Confirma la edicion de una reserva realizada." },
      { status: 409 }
    );
  }

  const result = await db.transaction(async (tx) => {
    const [reservation] = await tx
      .select()
      .from(reservas)
      .where(eq(reservas.id, id))
      .limit(1);

    if (!reservation) return null;

    const now = new Date();
    const [updatedReservation] = await tx
      .update(reservas)
      .set({
        estado: parsed.data.estado,
        realizadaAt: parsed.data.estado === "realizada" ? now : reservation.realizadaAt,
        canceladaAt:
          parsed.data.estado === "cancelada" || parsed.data.estado === "vencida"
            ? now
            : reservation.canceladaAt,
      })
      .where(eq(reservas.id, id))
      .returning();

    const departmentStatus =
      parsed.data.estado === "activa"
        ? "reservado"
        : parsed.data.estado === "realizada"
          ? "vendido"
          : "disponible";

    await tx
      .update(departamentos)
      .set({ estado: departmentStatus })
      .where(
        and(
          eq(departamentos.id, reservation.departamentoId),
          eq(departamentos.proyectoId, reservation.proyectoId)
        )
      );

    return updatedReservation;
  });

  if (!result) {
    return Response.json({ error: "Reserva no encontrada." }, { status: 404 });
  }

  if (
    parsed.data.estado === "realizada" &&
    result.formaPago !== "contado" &&
    (result.modalidadContrato === "usd_fijo" || result.modalidadContrato === "pesos_cac")
  ) {
    const cuentaResult = await createContratoForReserva(
      result.id,
      {
        modalidad: result.modalidadContrato,
        tipoCambioBna: result.tipoCambioBna ? Number(result.tipoCambioBna) : null,
      },
      authResult.user
    );
    return Response.json({ reserva: result, cuentaCorriente: cuentaResult });
  }

  return Response.json({ reserva: result });
}