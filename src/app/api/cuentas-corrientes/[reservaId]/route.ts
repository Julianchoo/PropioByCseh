import { requireApiAdmin, isAuthError } from "@/lib/api-auth";
import { getCuentaCorrienteDetailByReserva } from "@/lib/cuenta-corriente";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ reservaId: string }> }
) {
  const authResult = await requireApiAdmin();
  if (isAuthError(authResult)) return authResult;

  const { reservaId } = await params;
  const cuenta = await getCuentaCorrienteDetailByReserva(reservaId);
  if (!cuenta) {
    return Response.json({ error: "Cuenta corriente no encontrada." }, { status: 404 });
  }

  return Response.json(cuenta);
}