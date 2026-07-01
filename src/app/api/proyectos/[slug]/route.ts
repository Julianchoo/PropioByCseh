import { and, desc, eq, sql } from "drizzle-orm";
import { isAuthError, requireApiAuth } from "@/lib/api-auth";
import { db } from "@/lib/db";
import { departamentos, leads, proyectos, reservas } from "@/lib/schema";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const authResult = await requireApiAuth();
  if (isAuthError(authResult)) return authResult;

  const { slug } = await params;
  const [project] = await db
    .select()
    .from(proyectos)
    .where(eq(proyectos.slug, slug))
    .limit(1);

  if (!project) {
    return Response.json({ error: "Proyecto no encontrado." }, { status: 404 });
  }

  const [stats] = await db
    .select({
      unidades: sql<number>`count(*)::int`,
      disponibles: sql<number>`count(*) filter (where ${departamentos.estado} = 'disponible')::int`,
      noDisponibles: sql<number>`count(*) filter (where ${departamentos.estado} in ('bloqueado', 'no_disponible'))::int`,
      reservadas: sql<number>`count(*) filter (where ${departamentos.estado} = 'reservado')::int`,
      vendidas: sql<number>`count(*) filter (where ${departamentos.estado} = 'vendido')::int`,
    })
    .from(departamentos)
    .where(eq(departamentos.proyectoId, project.id));

  const projectDepartments = await db
    .select()
    .from(departamentos)
    .where(eq(departamentos.proyectoId, project.id))
    .orderBy(departamentos.piso, departamentos.unidad);

  const leadsWhere =
    authResult.user.role === "admin"
      ? eq(leads.proyectoId, project.id)
      : and(
          eq(leads.proyectoId, project.id),
          eq(leads.assignedToUserId, authResult.user.id)
        );

  const projectLeads = await db
    .select()
    .from(leads)
    .where(leadsWhere)
    .orderBy(desc(leads.createdAt));

  const reservationsWhere =
    authResult.user.role === "admin"
      ? eq(reservas.proyectoId, project.id)
      : and(
          eq(reservas.proyectoId, project.id),
          eq(reservas.comercialId, authResult.user.id)
        );

  const projectReservations = await db
    .select({
      id: reservas.id,
      proyectoId: reservas.proyectoId,
      departamentoId: reservas.departamentoId,
      leadId: reservas.leadId,
      comercialId: reservas.comercialId,
      estado: reservas.estado,
      formaPago: reservas.formaPago,
      montoReserva: reservas.montoReserva,
      precioAcordado: reservas.precioAcordado,
      modalidadContrato: reservas.modalidadContrato,
      cantidadCuotas: reservas.cantidadCuotas,
      cuotaMensual: reservas.cuotaMensual,
      saldoFinanciado: reservas.saldoFinanciado,
      fechaReserva: reservas.fechaReserva,
      fechaFirma: reservas.fechaFirma,
      tipoCambioBna: reservas.tipoCambioBna,
      expiresAt: reservas.expiresAt,
      realizadaAt: reservas.realizadaAt,
      canceladaAt: reservas.canceladaAt,
      notas: reservas.notas,
      createdAt: reservas.createdAt,
      leadNombre: leads.nombre,
      leadEmail: leads.email,
      leadTelefono: leads.telefono,
    })
    .from(reservas)
    .leftJoin(leads, and(eq(leads.id, reservas.leadId), eq(leads.proyectoId, project.id)))
    .where(reservationsWhere)
    .orderBy(desc(reservas.createdAt));

  return Response.json({
    proyecto: project,
    stats: stats ?? {
      unidades: 0,
      disponibles: 0,
      noDisponibles: 0,
      reservadas: 0,
      vendidas: 0,
    },
    departamentos: projectDepartments,
    leads: projectLeads,
    reservas: projectReservations,
  });
}
