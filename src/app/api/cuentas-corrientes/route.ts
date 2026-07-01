import { requireApiAdmin, isAuthError } from "@/lib/api-auth";
import { getCuentasCorrientesSummaries } from "@/lib/cuenta-corriente";

export async function GET() {
  const authResult = await requireApiAdmin();
  if (isAuthError(authResult)) return authResult;

  const cuentas = await getCuentasCorrientesSummaries();
  return Response.json({ cuentas });
}