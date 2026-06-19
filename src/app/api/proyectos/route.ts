import { sql } from "drizzle-orm";
import { isAuthError, requireApiAuth } from "@/lib/api-auth";
import { db } from "@/lib/db";
import { departamentos, leads, proyectos, reservas } from "@/lib/schema";

export async function GET() {
  const authResult = await requireApiAuth();
  if (isAuthError(authResult)) return authResult;

  const leadScope =
    authResult.user.role === "admin"
      ? sql``
      : sql` and ${leads.assignedToUserId} = ${authResult.user.id}`;
  const reservationScope =
    authResult.user.role === "admin"
      ? sql``
      : sql` and ${reservas.comercialId} = ${authResult.user.id}`;

  const rows = await db
    .select({
      id: proyectos.id,
      nombre: proyectos.nombre,
      slug: proyectos.slug,
      ubicacion: proyectos.ubicacion,
      estado: proyectos.estado,
      unidades: sql<number>`count(${departamentos.id})::int`,
      unidadesDisponibles: sql<number>`count(${departamentos.id}) filter (where ${departamentos.estado} = 'disponible')::int`,
      leads: sql<number>`(select count(*)::int from ${leads} where ${leads.proyectoId} = ${proyectos.id}${leadScope})`,
      reservasActivas: sql<number>`(select count(*)::int from ${reservas} where ${reservas.proyectoId} = ${proyectos.id} and ${reservas.estado} = 'activa'${reservationScope})`,
      precioDesde: sql<string | null>`min(${departamentos.precioLista}) filter (where ${departamentos.precioLista} is not null)`,
    })
    .from(proyectos)
    .leftJoin(departamentos, sql`${departamentos.proyectoId} = ${proyectos.id}`)
    .groupBy(
      proyectos.id,
      proyectos.nombre,
      proyectos.slug,
      proyectos.ubicacion,
      proyectos.estado
    )
    .orderBy(proyectos.nombre);

  return Response.json({ proyectos: rows });
}
