import { desc, eq } from "drizzle-orm";
import { isAuthError, requireApiAuth } from "@/lib/api-auth";
import { db } from "@/lib/db";
import { leads, proyectos } from "@/lib/schema";

export async function GET() {
  const authResult = await requireApiAuth();
  if (isAuthError(authResult)) return authResult;

  const whereClause =
    authResult.user.role === "admin"
      ? undefined
      : eq(leads.assignedToUserId, authResult.user.id);

  const query = db
    .select({
      id: leads.id,
      proyectoId: leads.proyectoId,
      proyectoNombre: proyectos.nombre,
      proyectoSlug: proyectos.slug,
      nombre: leads.nombre,
      apellido: leads.apellido,
      telefono: leads.telefono,
      email: leads.email,
      dni: leads.dni,
      fechaNacimiento: leads.fechaNacimiento,
      cuit: leads.cuit,
      domicilio: leads.domicilio,
      estado: leads.estado,
      createdAt: leads.createdAt,
    })
    .from(leads)
    .innerJoin(proyectos, eq(proyectos.id, leads.proyectoId));

  const rows = await (whereClause ? query.where(whereClause) : query)
    .orderBy(desc(leads.createdAt));

  return Response.json({ leads: rows });
}
