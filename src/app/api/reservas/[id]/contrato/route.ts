import { eq } from "drizzle-orm";
import { z } from "zod";
import { requireApiAdmin, isAuthError } from "@/lib/api-auth";
import { createContratoForReserva } from "@/lib/cuenta-corriente";
import { db } from "@/lib/db";
import { reservas } from "@/lib/schema";

const createSchema = z.object({
  modalidad: z.enum(["usd_fijo", "pesos_cac", "requiere_revision"]),
  fechaInicio: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  cantidadCuotas: z.number().int().positive().nullable().optional(),
  cuotaBase: z.number().positive().nullable().optional(),
  saldoInicial: z.number().positive().nullable().optional(),
  tipoCambioBna: z.number().positive().nullable().optional(),
  periodoBaseCac: z.string().regex(/^\d{4}-\d{2}$/).nullable().optional(),
  observaciones: z.string().nullable().optional(),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const authResult = await requireApiAdmin();
  if (isAuthError(authResult)) return authResult;

  const { id } = await params;
  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { error: "Datos invalidos.", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const [reserva] = await db.select().from(reservas).where(eq(reservas.id, id)).limit(1);
  if (!reserva) return Response.json({ error: "Reserva no encontrada." }, { status: 404 });
  if (reserva.formaPago === "contado") {
    return Response.json(
      { error: "Las reservas de contado no generan cuenta corriente." },
      { status: 409 }
    );
  }

  const result = await createContratoForReserva(id, parsed.data, authResult.user);
  return responseForContratoResult(result);
}

function responseForContratoResult(result: Awaited<ReturnType<typeof createContratoForReserva>>) {
  if (result.kind === "ok") return Response.json({ contratoId: result.contratoId }, { status: 201 });
  if (result.kind === "exists") {
    return Response.json(
      { error: "La reserva ya tiene cuenta corriente.", contratoId: result.contratoId },
      { status: 409 }
    );
  }
  if (result.kind === "not-realizada") {
    return Response.json(
      { error: "La cuenta corriente nace desde una reserva realizada." },
      { status: 409 }
    );
  }
  if (result.kind === "contado") {
    return Response.json(
      { error: "Las reservas de contado no generan cuenta corriente." },
      { status: 409 }
    );
  }
  if (result.kind === "missing-data") {
    return Response.json({ error: "Faltan datos para generar el plan de cuotas." }, { status: 400 });
  }
  if (result.kind === "missing-exchange-rate") {
    return Response.json(
      { error: "Ingresa el tipo de cambio vendedor BNA para generar cuotas en pesos + CAC." },
      { status: 400 }
    );
  }
  if (result.kind === "missing-base-cac") {
    return Response.json(
      { error: "Carga el indice CAC del periodo base antes de crear la cuenta corriente." },
      { status: 400 }
    );
  }
  return Response.json({ error: "Reserva no encontrada." }, { status: 404 });
}