import { eq } from "drizzle-orm";
import { z } from "zod";
import { requireApiAdmin, isAuthError } from "@/lib/api-auth";
import { recomputeContratoCuotas } from "@/lib/cuenta-corriente";
import { db } from "@/lib/db";
import { contratos, cuotas, pagos } from "@/lib/schema";

const pagoSchema = z.object({
  fechaPago: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  monto: z.number().positive(),
  moneda: z.enum(["usd", "ars"]),
  medio: z.string().trim().max(120).nullable().optional(),
  observacion: z.string().trim().max(1000).nullable().optional(),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const authResult = await requireApiAdmin();
  if (isAuthError(authResult)) return authResult;

  const { id } = await params;
  const parsed = pagoSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { error: "Datos invalidos.", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const [row] = await db
    .select({ cuota: cuotas, contrato: contratos })
    .from(cuotas)
    .innerJoin(contratos, eq(cuotas.contratoId, contratos.id))
    .where(eq(cuotas.id, id))
    .limit(1);

  if (!row) return Response.json({ error: "Cuota no encontrada." }, { status: 404 });
  if (row.cuota.estado === "cancelada") {
    return Response.json({ error: "No se puede registrar pago en una cuota cancelada." }, { status: 409 });
  }
  if (row.cuota.estado === "pendiente_indice") {
    return Response.json(
      { error: "No se puede registrar pago: falta cargar el CAC aplicable a la cuota." },
      { status: 409 }
    );
  }

  const [pago] = await db
    .insert(pagos)
    .values({
      proyectoId: row.cuota.proyectoId,
      contratoId: row.contrato.id,
      cuotaId: row.cuota.id,
      fechaPago: parsed.data.fechaPago,
      monto: String(parsed.data.monto),
      moneda: parsed.data.moneda,
      medio: parsed.data.medio ?? null,
      observacion: parsed.data.observacion ?? null,
      creadoPorUserId: authResult.user.id,
      creadoPorEmail: authResult.user.email,
    })
    .returning();

  await recomputeContratoCuotas(row.contrato.id);
  return Response.json({ pago }, { status: 201 });
}