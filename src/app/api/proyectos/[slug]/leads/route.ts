import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getAuthenticatedUser, isAuthError, requireApiAuth } from "@/lib/api-auth";
import { db } from "@/lib/db";
import { leads, proyectos } from "@/lib/schema";

const publicLeadSchema = z.object({
  nombre: z.string().trim().min(1).max(160),
  apellido: z.string().trim().min(1).max(160),
  email: z.string().trim().email().max(180),
  telefono: z.string().trim().max(80).optional(),
  dni: z.string().trim().max(40).optional(),
  fechaNacimiento: z.string().trim().date().optional(),
  cuit: z.string().trim().max(40).optional(),
  domicilio: z.string().trim().max(240).optional(),
  mensaje: z.string().trim().max(2000).optional(),
});

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const authResult = await requireApiAuth();
  if (isAuthError(authResult)) return authResult;

  const { slug } = await params;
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
      ? eq(leads.proyectoId, project.id)
      : and(
          eq(leads.proyectoId, project.id),
          eq(leads.assignedToUserId, authResult.user.id)
        );

  const rows = await db
    .select()
    .from(leads)
    .where(whereClause)
    .orderBy(leads.nombre);

  return Response.json({ leads: rows });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const currentUser = await getAuthenticatedUser();

  const { slug } = await params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "JSON invalido." }, { status: 400 });
  }

  const parsed = publicLeadSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "Datos invalidos.", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const [project] = await db
    .select({ id: proyectos.id, estado: proyectos.estado })
    .from(proyectos)
    .where(eq(proyectos.slug, slug))
    .limit(1);

  if (!project || project.estado !== "activo") {
    return Response.json({ error: "Proyecto no disponible." }, { status: 404 });
  }

  const [lead] = await db
    .insert(leads)
    .values({
      proyectoId: project.id,
      nombre: parsed.data.nombre,
      apellido: parsed.data.apellido,
      email: parsed.data.email,
      telefono: parsed.data.telefono,
      dni: parsed.data.dni,
      fechaNacimiento: parsed.data.fechaNacimiento,
      cuit: parsed.data.cuit,
      domicilio: parsed.data.domicilio,
      mensaje: parsed.data.mensaje,
      estado: "nuevo",
      assignedToUserId: currentUser?.id,
      compradorDatos: {},
    })
    .returning({ id: leads.id });

  if (!lead) {
    return Response.json({ error: "No se pudo crear el lead." }, { status: 500 });
  }

  return Response.json({ leadId: lead.id }, { status: 201 });
}
