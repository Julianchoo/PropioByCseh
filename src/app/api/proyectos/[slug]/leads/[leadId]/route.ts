import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { isAuthError, requireApiAuth } from "@/lib/api-auth";
import { db } from "@/lib/db";
import { leads, proyectos } from "@/lib/schema";

const updateLeadSchema = z
  .object({
    nombre: z.string().trim().min(1).max(160).optional(),
    apellido: z.string().trim().min(1).max(160).optional(),
    email: z.string().trim().email().max(180).optional(),
    telefono: z.string().trim().max(80).optional(),
    dni: z.string().trim().max(40).optional(),
    fechaNacimiento: z.string().trim().date().optional(),
    cuit: z.string().trim().max(40).optional(),
    domicilio: z.string().trim().max(240).optional(),
    mensaje: z.string().trim().max(2000).optional(),
    notas: z.string().trim().max(2000).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Debe enviar al menos un campo.",
  });

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ slug: string; leadId: string }> }
) {
  const authResult = await requireApiAuth();
  if (isAuthError(authResult)) return authResult;

  const { slug, leadId } = await params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "JSON invalido." }, { status: 400 });
  }

  const parsed = updateLeadSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "Datos invalidos.", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const [project] = await db
    .select({ id: proyectos.id })
    .from(proyectos)
    .where(eq(proyectos.slug, slug))
    .limit(1);

  if (!project) {
    return Response.json({ error: "Proyecto no encontrado." }, { status: 404 });
  }

  const whereClause =
    authResult.user.role === "admin"
      ? and(eq(leads.id, leadId), eq(leads.proyectoId, project.id))
      : and(
          eq(leads.id, leadId),
          eq(leads.proyectoId, project.id),
          eq(leads.assignedToUserId, authResult.user.id)
        );

  const [lead] = await db
    .update(leads)
    .set(parsed.data)
    .where(whereClause)
    .returning();

  if (!lead) {
    return Response.json({ error: "Lead no encontrado." }, { status: 404 });
  }

  return Response.json({ lead });
}
