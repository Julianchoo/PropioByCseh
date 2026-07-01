import { eq } from "drizzle-orm";
import { z } from "zod";
import { requireApiAdmin, isAuthError } from "@/lib/api-auth";
import { recomputeAllPesosCacCuotas } from "@/lib/cuenta-corriente";
import { db } from "@/lib/db";
import { indicesCac } from "@/lib/schema";

const periodoSchema = z.string().regex(/^\d{4}-\d{2}$/);
const saveSchema = z.object({
  periodo: periodoSchema,
  valor: z.number().positive(),
  fuente: z.string().trim().max(500).nullable().optional(),
});
const deleteSchema = z.object({ periodo: periodoSchema });

export async function GET() {
  const authResult = await requireApiAdmin();
  if (isAuthError(authResult)) return authResult;

  const indices = await db.select().from(indicesCac).orderBy(indicesCac.periodo);
  return Response.json({ indices });
}

export async function POST(request: Request) {
  const authResult = await requireApiAdmin();
  if (isAuthError(authResult)) return authResult;

  const parsed = saveSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { error: "Datos invalidos.", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const [indice] = await db
    .insert(indicesCac)
    .values({
      periodo: parsed.data.periodo,
      valor: String(parsed.data.valor),
      fuente: parsed.data.fuente ?? null,
    })
    .onConflictDoUpdate({
      target: indicesCac.periodo,
      set: {
        valor: String(parsed.data.valor),
        fuente: parsed.data.fuente ?? null,
        updatedAt: new Date(),
      },
    })
    .returning();

  await recomputeAllPesosCacCuotas();
  return Response.json({ indice });
}

export async function DELETE(request: Request) {
  const authResult = await requireApiAdmin();
  if (isAuthError(authResult)) return authResult;

  const parsed = deleteSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { error: "Datos invalidos.", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  await db.delete(indicesCac).where(eq(indicesCac.periodo, parsed.data.periodo));
  await recomputeAllPesosCacCuotas();
  return Response.json({ ok: true });
}