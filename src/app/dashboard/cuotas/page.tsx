"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { CreditCard, Download, Plus, RefreshCw, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useSession } from "@/lib/auth-client";
import { AuthRequiredCard, PageSkeleton } from "../_components/crm-shared";

type Cuenta = {
  contratoId: string | null;
  reservaId: string;
  proyectoNombre: string;
  unidad: string;
  piso: string;
  comprador: string | null;
  modalidad: "usd_fijo" | "pesos_cac" | "requiere_revision";
  totalVencido: number;
  saldoPendiente: number;
  cuotasPendientes: number;
  cuotasVencidas: number;
  cuotasPendienteIndice: number;
  cuotasProyectadas: number;
  proximoVencimiento: string | null;
  proximaCuotaMonto: number | null;
  moneda: "usd" | "ars";
  cuentaEstado: "creada" | "pendiente";
};

type Indice = { id: string; periodo: string; valor: string; fuente: string | null };

const emptySubscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

export default function CuotasPage() {
  const mounted = useSyncExternalStore(emptySubscribe, clientSnapshot, serverSnapshot);
  if (!mounted) return <PageSkeleton />;
  return <CuotasContent />;
}

function CuotasContent() {
  const { data: session, isPending } = useSession();
  const [cuentas, setCuentas] = useState<Cuenta[]>([]);
  const [indices, setIndices] = useState<Indice[]>([]);
  const [periodo, setPeriodo] = useState("");
  const [valor, setValor] = useState("");
  const [fuente, setFuente] = useState("");
  const [estado, setEstado] = useState("todos");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    if (estado === "pendiente") return cuentas.filter((cuenta) => cuenta.cuentaEstado === "pendiente");
    if (estado === "vencidas") return cuentas.filter((cuenta) => cuenta.cuotasVencidas > 0);
    if (estado === "falta_cac") return cuentas.filter((cuenta) => cuenta.cuotasPendienteIndice > 0);
    return cuentas;
  }, [cuentas, estado]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cuentasRes, indicesRes] = await Promise.all([
        fetch("/api/cuentas-corrientes", { cache: "no-store" }),
        fetch("/api/indices-cac", { cache: "no-store" }),
      ]);
      if (!cuentasRes.ok) throw new Error("No se pudieron cargar las cuentas.");
      if (!indicesRes.ok) throw new Error("No se pudieron cargar los CAC.");
      setCuentas(((await cuentasRes.json()) as { cuentas: Cuenta[] }).cuentas);
      setIndices(((await indicesRes.json()) as { indices: Indice[] }).indices);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error cargando cuotas.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!session) return;
    const timer = window.setTimeout(() => {
      void loadData();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadData, session]);

  const saveIndice = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/indices-cac", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ periodo, valor: Number(valor), fuente: fuente || null }),
      });
      if (!response.ok) {
        const body = (await response.json()) as { error?: string };
        throw new Error(body.error ?? "No se pudo guardar el CAC.");
      }
      setPeriodo("");
      setValor("");
      setFuente("");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error guardando CAC.");
    } finally {
      setSaving(false);
    }
  };

  const deleteIndice = async (item: Indice) => {
    if (!window.confirm(`Borrar CAC ${item.periodo}?`)) return;
    setSaving(true);
    try {
      const response = await fetch("/api/indices-cac", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ periodo: item.periodo }),
      });
      if (!response.ok) throw new Error("No se pudo borrar el CAC.");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error borrando CAC.");
    } finally {
      setSaving(false);
    }
  };

  if (isPending) return <PageSkeleton />;
  if (!session) return <AuthRequiredCard />;
  return (
    <div className="container mx-auto flex flex-col gap-6 px-4 py-8">
      <header className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <Badge className="w-fit" variant="secondary">Cuotas</Badge>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">Cuentas corrientes</h1>
          <p className="text-sm text-muted-foreground">Reservas realizadas, cuotas, CAC y pagos.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={exportXls} disabled={filtered.length === 0}>
            <Download data-icon="inline-start" /> Exportar XLS
          </Button>
          <Button variant="outline" onClick={() => void loadData()} disabled={loading}>
            <RefreshCw data-icon="inline-start" /> Actualizar
          </Button>
        </div>
      </header>

      {error ? <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</div> : null}

      <Card>
        <CardHeader>
          <CardTitle>Indice CAC mensual</CardTitle>
          <CardDescription>Cargar, editar o borrar un periodo recalcula las cuentas en pesos + CAC.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 lg:grid-cols-[minmax(0,420px)_1fr]">
          <form className="grid gap-3" onSubmit={saveIndice}>
            <Field label="Periodo"><Input required placeholder="2026-06" value={periodo} onChange={(event) => setPeriodo(event.target.value)} /></Field>
            <Field label="Valor"><Input required inputMode="decimal" value={valor} onChange={(event) => setValor(event.target.value)} /></Field>
            <Field label="Fuente"><Input value={fuente} onChange={(event) => setFuente(event.target.value)} /></Field>
            <Button type="submit" disabled={saving} className="w-fit"><Plus data-icon="inline-start" /> Guardar CAC</Button>
          </form>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] border-collapse text-sm">
              <thead><tr className="border-b text-left"><th className="p-2">Periodo</th><th className="p-2">Valor</th><th className="p-2">Fuente</th><th className="p-2"></th></tr></thead>
              <tbody>
                {indices.map((item) => (
                  <tr key={item.id} className="border-b">
                    <td className="p-2 font-medium">{item.periodo}</td>
                    <td className="p-2">{Number(item.valor).toLocaleString("es-AR")}</td>
                    <td className="p-2">{item.fuente ?? "-"}</td>
                    <td className="p-2 text-right"><Button type="button" variant="ghost" size="icon" onClick={() => void deleteIndice(item)}><Trash2 className="h-4 w-4" /></Button></td>
                  </tr>
                ))}
                {indices.length === 0 ? <tr><td className="p-4 text-muted-foreground" colSpan={4}>No hay CAC cargados.</td></tr> : null}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <CardTitle>Resumen</CardTitle>
            <CardDescription>Cuentas creadas y reservas financiadas pendientes de creacion.</CardDescription>
          </div>
          <select className="h-10 rounded-md border bg-background px-3 text-sm" value={estado} onChange={(event) => setEstado(event.target.value)}>
            <option value="todos">Todas</option>
            <option value="pendiente">Pendiente creacion</option>
            <option value="vencidas">Vencidas</option>
            <option value="falta_cac">Falta CAC</option>
          </select>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {loading ? <Skeleton className="h-80" /> : (
            <table className="w-full min-w-[1080px] border-collapse text-sm" id="cuentas-table">
              <thead><tr className="border-b text-left"><th className="p-2">Proyecto</th><th className="p-2">Unidad</th><th className="p-2">Cliente</th><th className="p-2">Modalidad</th><th className="p-2">Estado</th><th className="p-2">Vencido</th><th className="p-2">Saldo</th><th className="p-2">Prox. venc.</th><th className="p-2"></th></tr></thead>
              <tbody>
                {filtered.map((cuenta) => (
                  <tr key={cuenta.reservaId} className="border-b">
                    <td className="p-2">{cuenta.proyectoNombre}</td>
                    <td className="p-2 font-medium">Piso {cuenta.piso} / {cuenta.unidad}</td>
                    <td className="p-2">{cuenta.comprador ?? "-"}</td>
                    <td className="p-2"><Badge variant="outline">{cuenta.modalidad}</Badge></td>
                    <td className="p-2">{statusLabel(cuenta)}</td>
                    <td className="p-2">{formatMoney(cuenta.totalVencido, cuenta.moneda)}</td>
                    <td className="p-2">{formatMoney(cuenta.saldoPendiente, cuenta.moneda)}</td>
                    <td className="p-2">{cuenta.proximoVencimiento ?? "-"}</td>
                    <td className="p-2 text-right"><Button asChild size="sm" variant="outline"><Link href={`/dashboard/cuotas/${cuenta.reservaId}`}><CreditCard data-icon="inline-start" /> Detalle</Link></Button></td>
                  </tr>
                ))}
                {filtered.length === 0 ? <tr><td className="p-4 text-muted-foreground" colSpan={9}>No hay cuentas para mostrar.</td></tr> : null}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );

  function exportXls() {
    const rows = filtered.map((cuenta) => ({
      Proyecto: cuenta.proyectoNombre,
      Unidad: `${cuenta.piso}/${cuenta.unidad}`,
      Cliente: cuenta.comprador ?? "",
      Modalidad: cuenta.modalidad,
      Estado: statusLabel(cuenta),
      Vencido: cuenta.totalVencido,
      Saldo: cuenta.saldoPendiente,
      ProximoVencimiento: cuenta.proximoVencimiento ?? "",
    }));
    const html = `<table><tbody>${rows.map((row) => `<tr>${Object.values(row).map((value) => `<td>${value}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
    const blob = new Blob([html], { type: "application/vnd.ms-excel" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `resumen-cuotas-${new Date().toISOString().slice(0, 10)}.xls`;
    anchor.click();
    URL.revokeObjectURL(url);
  }
}

function statusLabel(cuenta: Cuenta) {
  if (cuenta.cuentaEstado === "pendiente") return "Pendiente creacion";
  if (cuenta.cuotasPendienteIndice > 0) return "Falta CAC";
  if (cuenta.cuotasVencidas > 0) return `${cuenta.cuotasVencidas} vencida(s)`;
  return "Al dia";
}

function formatMoney(value: number | null, moneda: "usd" | "ars") {
  if (value === null) return "-";
  return `${moneda === "usd" ? "USD" : "$"} ${value.toLocaleString("es-AR", { maximumFractionDigits: 2 })}`;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="grid gap-2"><Label>{label}</Label>{children}</div>;
}