import { and, desc, eq, or } from "drizzle-orm";
import { z } from "zod";
import { isAuthError, requireApiAuth } from "@/lib/api-auth";
import { createContratoForReserva } from "@/lib/cuenta-corriente";
import { db } from "@/lib/db";
import { paymentFieldsFromPlan, paymentPlans } from "@/lib/payment-plan";
import { validateReservationProjectScope } from "@/lib/reservation-service";
import { departamentos, leads, reservas } from "@/lib/schema";

const numericStringSchema = z
  .union([z.string().trim().regex(/^\d+(\.\d+)?$/), z.number().finite().nonnegative()])
  .transform(String)
  .nullable()
  .optional();

const departmentPatchSchema = z.object({
  estado: z.enum(["disponible", "reservado", "vendido", "bloqueado", "no_disponible"]).optional(),
  tipoUnidad: z.enum(["departamento", "cochera", "baulera"]).optional(),
  tipologia: z.string().trim().max(120).nullable().optional(),
  ambientes: numericStringSchema,
  superficieCubiertaM2: numericStringSchema,
  superficieSemicubiertaM2: numericStringSchema,
  superficieTotalM2: numericStringSchema,
  orientacion: z.string().trim().max(120).nullable().optional(),
  precioLista: numericStringSchema,
});

const reservationPatchSchema = z.object({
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
  notas: z.string().trim().max(2000).nullable().optional(),
});

const updateDepartmentSchema = z.preprocess(
  (body) => {
    if (!body || typeof body !== "object" || Array.isArray(body)) return body;
    if ("departamento" in body || "reserva" in body || "confirmarEdicionVendida" in body) return body;
    return { departamento: body };
  },
  z
    .object({
      departamento: departmentPatchSchema.optional(),
      reserva: reservationPatchSchema.optional(),
      confirmarEdicionVendida: z.boolean().optional(),
    })
    .strict()
    .refine(
      (data) =>
        Boolean(data.reserva) ||
        Boolean(data.departamento && Object.keys(data.departamento).length > 0),
      { message: "No hay datos para actualizar." }
    )
);

function calculateValorM2(
  precioLista: string | number | null | undefined,
  superficieTotalM2: string | number | null | undefined
) {
  const price = toNumber(precioLista);
  const surface = toNumber(superficieTotalM2);
  if (price <= 0 || surface <= 0) return null;
  return String(Math.round((price / surface) * 100) / 100);
}

function toNumber(value: string | number | null | undefined) {
  if (value === null || value === undefined || value === "") return 0;
  const numericValue = Number(value);
  return Number.isFinite(numericValue) ? numericValue : 0;
}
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

      if (!currentDepartment) return null;

      const [currentReservation] = await tx
        .select()
        .from(reservas)
        .where(
          and(
            eq(reservas.departamentoId, id),
            or(eq(reservas.estado, "activa"), eq(reservas.estado, "realizada"))
          )
        )
        .orderBy(desc(reservas.createdAt))
        .limit(1);

      const isLocked =
        currentDepartment.estado === "vendido" || currentReservation?.estado === "realizada";
      if (isLocked && !parsed.data.confirmarEdicionVendida) {
        throw new Error("Confirma la edicion de una unidad vendida o reserva realizada.");
      }

      const activeReservation = currentReservation?.estado === "activa" ? currentReservation : null;
      const editableReservation =
        currentReservation &&
        (currentReservation.estado === "activa" || currentReservation.estado === "realizada")
          ? currentReservation
          : null;
      const departmentUpdates = Object.fromEntries(
        Object.entries(parsed.data.departamento ?? {}).filter(([, value]) => value !== undefined)
      );
      if (
        parsed.data.departamento &&
        (parsed.data.departamento.precioLista !== undefined ||
          parsed.data.departamento.superficieTotalM2 !== undefined)
      ) {
        const nextPrecioLista =
          parsed.data.departamento.precioLista !== undefined
            ? parsed.data.departamento.precioLista
            : currentDepartment.precioLista;
        const nextSuperficieTotalM2 =
          parsed.data.departamento.superficieTotalM2 !== undefined
            ? parsed.data.departamento.superficieTotalM2
            : currentDepartment.superficieTotalM2;

        departmentUpdates.valorM2 = calculateValorM2(nextPrecioLista, nextSuperficieTotalM2);
      }

      if (!parsed.data.reserva && parsed.data.departamento?.estado === "reservado" && !activeReservation) {
        throw new Error("Selecciona un lead antes de reservar la unidad.");
      }

      let savedReservation = null;
      let realizedReservationId: string | null = null;

      if (parsed.data.reserva) {
        const [lead] = await tx
          .select({ id: leads.id, proyectoId: leads.proyectoId, assignedToUserId: leads.assignedToUserId })
          .from(leads)
          .where(eq(leads.id, parsed.data.reserva.leadId))
          .limit(1);

        if (!lead) throw new Error("Lead no encontrado.");
        if (authResult.user.role !== "admin" && lead.assignedToUserId !== authResult.user.id) {
          throw new Error("Solo podes reservar con leads asignados a tu usuario.");
        }

        validateReservationProjectScope({
          proyectoId: currentDepartment.proyectoId,
          departamentoProyectoId: currentDepartment.proyectoId,
          leadProyectoId: lead.proyectoId,
        });

        const paymentFields = paymentFieldsFromPlan(parsed.data.reserva.planPago);
        const reservationUpdates = Object.fromEntries(
          Object.entries({
            leadId: parsed.data.reserva.leadId,
            formaPago: paymentFields.formaPago,
            montoReserva: parsed.data.reserva.montoReserva,
            precioAcordado: parsed.data.reserva.precioAcordado,
            modalidadContrato: paymentFields.modalidadContrato,
            cantidadCuotas: parsed.data.reserva.cantidadCuotas,
            cuotaMensual: parsed.data.reserva.cuotaMensual,
            saldoFinanciado: parsed.data.reserva.saldoFinanciado,
            fechaReserva: parsed.data.reserva.fechaReserva,
            fechaFirma: parsed.data.reserva.fechaFirma,
            tipoCambioBna: parsed.data.reserva.tipoCambioBna,
            notas: parsed.data.reserva.notas,
          }).filter(([, value]) => value !== undefined)
        );

        if (editableReservation) {
          if (authResult.user.role !== "admin" && editableReservation.comercialId !== authResult.user.id) {
            throw new Error("No podes modificar reservas de otro comercial.");
          }

          const [reservation] = await tx
            .update(reservas)
            .set(reservationUpdates)
            .where(eq(reservas.id, editableReservation.id))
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
              formaPago: paymentFields.formaPago,
              montoReserva: parsed.data.reserva.montoReserva,
              precioAcordado: parsed.data.reserva.precioAcordado,
              modalidadContrato: paymentFields.modalidadContrato,
              cantidadCuotas: parsed.data.reserva.cantidadCuotas,
              cuotaMensual: parsed.data.reserva.cuotaMensual,
              saldoFinanciado: parsed.data.reserva.saldoFinanciado,
              fechaReserva: parsed.data.reserva.fechaReserva,
              fechaFirma: parsed.data.reserva.fechaFirma,
              tipoCambioBna: parsed.data.reserva.tipoCambioBna,
              notas: parsed.data.reserva.notas,
              metadata: {},
            })
            .returning();
          savedReservation = reservation;
        }

        if (savedReservation?.estado !== "realizada") {
          departmentUpdates.estado = "reservado";
        }
      }

      const nextStatus = parsed.data.departamento?.estado;
      const shouldCloseActiveReservation =
        !parsed.data.reserva && activeReservation && nextStatus && nextStatus !== "reservado";

      if (shouldCloseActiveReservation) {
        const [reservation] = await tx
          .update(reservas)
          .set(
            nextStatus === "vendido"
              ? { estado: "realizada", realizadaAt: new Date() }
              : { estado: "cancelada", canceladaAt: new Date() }
          )
          .where(eq(reservas.id, activeReservation.id))
          .returning();
        if (!reservation) throw new Error("No se pudo actualizar la reserva.");
        savedReservation = reservation;
        if (nextStatus === "vendido") realizedReservationId = reservation.id;
      }

      const [department] =
        Object.keys(departmentUpdates).length > 0
          ? await tx
              .update(departamentos)
              .set(departmentUpdates)
              .where(eq(departamentos.id, id))
              .returning()
          : [currentDepartment];

      return { department, reservation: savedReservation, realizedReservationId };
    });

    if (!result) return Response.json({ error: "Unidad no encontrada." }, { status: 404 });

    let cuentaCorriente = null;
    if (result.realizedReservationId) {
      const reserva = result.reservation;
      if (
        reserva &&
        reserva.formaPago !== "contado" &&
        (reserva.modalidadContrato === "usd_fijo" || reserva.modalidadContrato === "pesos_cac")
      ) {
        cuentaCorriente = await createContratoForReserva(
          result.realizedReservationId,
          {
            modalidad: reserva.modalidadContrato,
            tipoCambioBna: reserva.tipoCambioBna ? Number(reserva.tipoCambioBna) : null,
          },
          authResult.user
        );
      }
    }

    return Response.json({
      departamento: result.department,
      ...(result.reservation ? { reserva: result.reservation } : {}),
      ...(cuentaCorriente ? { cuentaCorriente } : {}),
    });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "No se pudo actualizar la unidad." },
      { status: 400 }
    );
  }
}
