import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { isAuthError, requireApiAuth } from "@/lib/api-auth";
import { db } from "@/lib/db";
import { validateReservationProjectScope } from "@/lib/reservation-service";
import { departamentos, leads, reservas } from "@/lib/schema";

const numericStringSchema = z
  .union([z.string().trim().regex(/^-?\d+(\.\d+)?$/), z.number().finite()])
  .transform(String)
  .nullable()
  .optional();

const departmentPatchSchema = z.object({
  estado: z
    .enum(["disponible", "reservado", "vendido", "bloqueado", "no_disponible"])
    .optional(),
  tipoUnidad: z.enum(["departamento", "cochera", "baulera"]).optional(),
  tipologia: z.string().trim().max(120).nullable().optional(),
  ambientes: numericStringSchema,
  superficieCubiertaM2: numericStringSchema,
  superficieSemicubiertaM2: numericStringSchema,
  superficieTotalM2: numericStringSchema,
  orientacion: z.string().trim().max(120).nullable().optional(),
  precioLista: numericStringSchema,
  valorM2: numericStringSchema,
});

const reservationPatchSchema = z.object({
  leadId: z.string().uuid(),
  formaPago: z.string().trim().max(120).nullable().optional(),
  montoReserva: numericStringSchema,
  precioAcordado: numericStringSchema,
  notas: z.string().trim().max(2000).nullable().optional(),
});

const updateDepartmentSchema = z.preprocess((body) => {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return body;
  }

  if ("departamento" in body || "reserva" in body) {
    return body;
  }

  return { departamento: body };
}, z.object({
  departamento: departmentPatchSchema.optional(),
  reserva: reservationPatchSchema.optional(),
}).strict().refine(
  (data) =>
    Boolean(data.reserva) ||
    Boolean(data.departamento && Object.keys(data.departamento).length > 0),
  { message: "No hay datos para actualizar." }
));

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const authResult = await requireApiAuth();
  if (isAuthError(authResult)) return authResult;

  const { id } = await params;
  const parsed = updateDepartmentSchema.safeParse(await request.json());

  if (!parsed.success) {
    return Response.json(
      { error: "Datos invalidos.", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  if (authResult.user.role !== "admin" && parsed.data.departamento) {
    return Response.json(
      { error: "Solo un admin puede editar parametros de la unidad." },
      { status: 403 }
    );
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [currentDepartment] = await tx
        .select()
        .from(departamentos)
        .where(eq(departamentos.id, id))
        .limit(1);

      if (!currentDepartment) {
        return null;
      }

      const [activeReservation] = await tx
        .select()
        .from(reservas)
        .where(and(eq(reservas.departamentoId, id), eq(reservas.estado, "activa")))
        .limit(1);

      const departmentUpdates = Object.fromEntries(
        Object.entries(parsed.data.departamento ?? {}).filter(
          ([, value]) => value !== undefined
        )
      );

      if (
        !parsed.data.reserva &&
        parsed.data.departamento?.estado === "reservado" &&
        !activeReservation
      ) {
        throw new Error("Selecciona un lead antes de reservar la unidad.");
      }

      let savedReservation = null;

      if (parsed.data.reserva) {
        const [lead] = await tx
          .select({
            id: leads.id,
            proyectoId: leads.proyectoId,
            assignedToUserId: leads.assignedToUserId,
          })
          .from(leads)
          .where(eq(leads.id, parsed.data.reserva.leadId))
          .limit(1);

        if (!lead) {
          throw new Error("Lead no encontrado.");
        }

        if (
          authResult.user.role !== "admin" &&
          lead.assignedToUserId !== authResult.user.id
        ) {
          throw new Error("Solo podes reservar con leads asignados a tu usuario.");
        }

        validateReservationProjectScope({
          proyectoId: currentDepartment.proyectoId,
          departamentoProyectoId: currentDepartment.proyectoId,
          leadProyectoId: lead.proyectoId,
        });

        if (activeReservation) {
          if (
            authResult.user.role !== "admin" &&
            activeReservation.comercialId !== authResult.user.id
          ) {
            throw new Error("No podes modificar reservas de otro comercial.");
          }

          const reservationUpdates = Object.fromEntries(
            Object.entries({
              leadId: parsed.data.reserva.leadId,
              formaPago: parsed.data.reserva.formaPago,
              montoReserva: parsed.data.reserva.montoReserva,
              precioAcordado: parsed.data.reserva.precioAcordado,
              notas: parsed.data.reserva.notas,
            }).filter(([, value]) => value !== undefined)
          );

          const [reservation] = await tx
            .update(reservas)
            .set(reservationUpdates)
            .where(eq(reservas.id, activeReservation.id))
            .returning();

          savedReservation = reservation;
        } else {
          const [reservation] = await tx
            .insert(reservas)
            .values({
              proyectoId: currentDepartment.proyectoId,
              departamentoId: id,
              leadId: parsed.data.reserva.leadId,
              comercialId: authResult.user.id,
              formaPago: parsed.data.reserva.formaPago,
              montoReserva: parsed.data.reserva.montoReserva,
              precioAcordado: parsed.data.reserva.precioAcordado,
              notas: parsed.data.reserva.notas,
              metadata: {},
            })
            .returning();

          savedReservation = reservation;
        }

        departmentUpdates.estado = "reservado";
      }

      const nextStatus = parsed.data.departamento?.estado;
      const shouldCloseActiveReservation =
        !parsed.data.reserva &&
        activeReservation &&
        nextStatus &&
        nextStatus !== "reservado";

      if (shouldCloseActiveReservation) {
        await tx
          .update(reservas)
          .set(
            nextStatus === "vendido"
              ? { estado: "realizada", realizadaAt: new Date() }
              : { estado: "cancelada", canceladaAt: new Date() }
          )
          .where(eq(reservas.id, activeReservation.id));
      }

      const [department] =
        Object.keys(departmentUpdates).length > 0
          ? await tx
              .update(departamentos)
              .set(departmentUpdates)
              .where(eq(departamentos.id, id))
              .returning()
          : [currentDepartment];

      return { department, reservation: savedReservation };
    });

    if (!result) {
      return Response.json({ error: "Unidad no encontrada." }, { status: 404 });
    }

    return Response.json({
      departamento: result.department,
      ...(result.reservation ? { reserva: result.reservation } : {}),
    });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error ? error.message : "No se pudo actualizar la unidad.",
      },
      { status: 400 }
    );
  }
}
