"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Copy, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useSession } from "@/lib/auth-client";
import { AuthRequiredCard, PageSkeleton } from "../../_components/crm-shared";

type Detail = {
  reservaId: string;
  proyectoNombre: string;
  unidad: string;
  piso: string;
  comprador: string | null;
  modalidad: "usd_fijo" | "pesos_cac" | "requiere_revision";
  moneda: "usd" | "ars";
  saldoPendiente: number;
  totalVencido: number;
  mensajeCuotas: string;
  contrato: {
    id: string;
    periodoBaseCac: string | null;
    indiceBaseCac: string | null;
    cuotaBase: string;
    saldoInicial: string;
  };
  cuotas: Cuota[];
  pagos: Pago[];
};

type Cuota = {
  id: string;
  numero: number;
  fechaVencimiento: string;
  periodoCac: string | null;
  indiceCac: string | null;
  importeBase: string;
  importeAjustado: string | null;
  moneda: "usd" | "ars";
  saldo: string;
  estado: string;
};

type Pago = {
  id: string;
  cuotaId: string;
  fechaPago: string;
  monto: string;
  moneda: "usd" | "ars";
  medio: string | null;
};

const emptySubscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

export default function CuotaDetailPage() {
  const mounted = useSyncExternalStore(emptySubscribe, clientSnapshot, serverSnapshot);
  if (!mounted) return <PageSkeleton />;
  return <CuotaDetailContent />;
}

function CuotaDetailContent() {
  const { data: session, isPending } = useSession();
  const params = useParams<{ reservaId: string }>();
  const reservaId = params.reservaId;
  const [detail, setDetail] = useState<Detail | null>(null);
  const [missing, setMissing] = useState(false);
  const [modalidad, setModalidad] = useState<"usd_fijo" | "pesos_cac" | "requiere_revision">("usd_fijo");
  const [tipoCambioBna, setTipoCambioBna] = useState("");
  const [periodoBaseCac, setPeriodoBaseCac] = useState("");
  const [payingCuota, setPayingCuota] = useState<Cuota | null>(null);
  const [fechaPago, setFechaPago] = useState(new Date().toISOString().slice(0, 10));
  const [monto, setMonto] = useState("");
  const [medio, setMedio] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/cuentas-corrientes/${reservaId}`, { cache: "no-store" });
      if (response.status === 404) {
        setMissing(true);
        setDetail(null);
        return;
      }
      if (!response.ok) throw new Error("No se pudo cargar la cuenta corriente.");
      setDetail((await response.json()) as Detail);
      setMissing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error cargando cuenta.");
    } finally {
      setLoading(false);
    }
  }, [reservaId]);

  useEffect(() => {
    if (!session) return;
    const timer = window.setTimeout(() => {
      void loadDetail();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadDetail, session]);

  const createCuenta = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const response = await fetch(`/api/reservas/${reservaId}/contrato`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          modalidad,
          tipoCambioBna: modalidad === "pesos_cac" ? Number(tipoCambioBna) : null,
          periodoBaseCac: modalidad === "pesos_cac" ? periodoBaseCac || null : null,
        }),
      });
      if (!response.ok) {
        const body = (await response.json()) as { error?: string };
        throw new Error(body.error ?? "No se pudo crear la cuenta.");
      }
      await loadDetail();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error creando cuenta.");
    } finally {
      setSaving(false);
    }
  };

  const registerPago = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!payingCuota) return;
    setSaving(true);
    setError(null);
    try {
      const response = await fetch(`/api/cuotas/${payingCuota.id}/pagos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fechaPago,
          monto: Number(monto),
          moneda: payingCuota.moneda,
          medio: medio || null,
        }),
      });
      if (!response.ok) {
        const body = (await response.json()) as { error?: string };
        throw new Error(body.error ?? "No se pudo registrar el pago.");
      }
      setPayingCuota(null);
      setMonto("");
      setMedio("");
      await loadDetail();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error registrando pago.");
    } finally {
      setSaving(false);
    }
  };

  if (isPending) return <PageSkeleton />;
  if (!session) return <AuthRequiredCard />;
  return (
    <div className="container mx-auto flex flex-col gap-6 px-4 py-8">
      <header>
        <Button variant="ghost" size="sm" asChild className="-ml-3 mb-2"><Link href="/dashboard/cuotas"><ArrowLeft data-icon="inline-start" /> Cuotas</Link></Button>
        <h1 className="text-3xl font-bold tracking-tight">Detalle de cuenta</h1>
      </header>

      {error ? <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</div> : null}
      {loading ? <Skeleton className="h-96" /> : null}

      {!loading && missing ? (
        <Card>
          <CardHeader><CardTitle>Cuenta pendiente</CardTitle><CardDescription>Crear cuenta para una reserva realizada financiada.</CardDescription></CardHeader>
          <CardContent>
            <form className="grid max-w-md gap-4" onSubmit={createCuenta}>
              <Field label="Modalidad"><select className="h-10 rounded-md border bg-background px-3 text-sm" value={modalidad} onChange={(event) => setModalidad(event.target.value as typeof modalidad)}><option value="usd_fijo">USD fijo</option><option value="pesos_cac">Pesos + CAC</option><option value="requiere_revision">Requiere revision</option></select></Field>
              {modalidad === "pesos_cac" ? <><Field label="Periodo CAC base"><Input value={periodoBaseCac} placeholder="2026-06" onChange={(event) => setPeriodoBaseCac(event.target.value)} /></Field><Field label="Tipo cambio BNA"><Input value={tipoCambioBna} onChange={(event) => setTipoCambioBna(event.target.value)} /></Field></> : null}
              <Button type="submit" disabled={saving}><Plus data-icon="inline-start" /> Crear cuenta</Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {detail ? (
        <>
          <div className="grid gap-4 md:grid-cols-3">
            <Metric label="Proyecto" value={detail.proyectoNombre} />
            <Metric label="Unidad" value={`Piso ${detail.piso} / ${detail.unidad}`} />
            <Metric label="Saldo" value={formatMoney(detail.saldoPendiente, detail.moneda)} />
          </div>

          <Card>
            <CardHeader className="gap-3 md:flex-row md:items-start md:justify-between">
              <div><CardTitle>Mensaje</CardTitle><CardDescription>Texto listo para copiar.</CardDescription></div>
              <Button variant="outline" onClick={() => void navigator.clipboard.writeText(detail.mensajeCuotas)}><Copy data-icon="inline-start" /> Copiar</Button>
            </CardHeader>
            <CardContent><pre className="whitespace-pre-wrap rounded-md bg-muted p-3 text-sm">{detail.mensajeCuotas}</pre></CardContent>
          </Card>

          {payingCuota ? (
            <Card>
              <CardHeader><CardTitle>Registrar pago cuota {payingCuota.numero}</CardTitle></CardHeader>
              <CardContent>
                <form className="grid gap-3 md:grid-cols-4" onSubmit={registerPago}>
                  <Field label="Fecha"><Input type="date" value={fechaPago} onChange={(event) => setFechaPago(event.target.value)} /></Field>
                  <Field label="Monto"><Input value={monto} onChange={(event) => setMonto(event.target.value)} /></Field>
                  <Field label="Medio"><Input value={medio} onChange={(event) => setMedio(event.target.value)} /></Field>
                  <div className="flex items-end gap-2"><Button type="submit" disabled={saving}>Guardar</Button><Button type="button" variant="outline" onClick={() => setPayingCuota(null)}>Cancelar</Button></div>
                </form>
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader><CardTitle>Cuotas</CardTitle><CardDescription>CAC base {detail.contrato.periodoBaseCac ?? "-"}: {detail.contrato.indiceBaseCac ?? "-"}</CardDescription></CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full min-w-[980px] border-collapse text-sm">
                <thead><tr className="border-b text-left"><th className="p-2">#</th><th className="p-2">Vencimiento</th><th className="p-2">Periodo CAC</th><th className="p-2">CAC</th><th className="p-2">Base</th><th className="p-2">Ajustado</th><th className="p-2">Saldo</th><th className="p-2">Estado</th><th className="p-2"></th></tr></thead>
                <tbody>{detail.cuotas.map((cuota) => <tr key={cuota.id} className="border-b"><td className="p-2">{cuota.numero}</td><td className="p-2">{cuota.fechaVencimiento}</td><td className="p-2">{cuota.periodoCac ?? "-"}</td><td className="p-2">{cuota.indiceCac ?? "-"}</td><td className="p-2">{formatMoney(Number(cuota.importeBase), cuota.moneda)}</td><td className="p-2">{cuota.importeAjustado ? formatMoney(Number(cuota.importeAjustado), cuota.moneda) : "-"}</td><td className="p-2">{formatMoney(Number(cuota.saldo), cuota.moneda)}</td><td className="p-2"><Badge variant="outline">{cuota.estado}</Badge></td><td className="p-2 text-right"><Button size="sm" variant="outline" disabled={["pagada", "cancelada", "pendiente_indice"].includes(cuota.estado)} onClick={() => setPayingCuota(cuota)}>Pago</Button></td></tr>)}</tbody>
              </table>
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return <Card><CardHeader className="pb-2"><CardDescription>{label}</CardDescription><CardTitle className="text-xl">{value}</CardTitle></CardHeader></Card>;
}

function formatMoney(value: number, moneda: "usd" | "ars") {
  return `${moneda === "usd" ? "USD" : "$"} ${value.toLocaleString("es-AR", { maximumFractionDigits: 2 })}`;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="grid gap-2"><Label>{label}</Label>{children}</div>;
}