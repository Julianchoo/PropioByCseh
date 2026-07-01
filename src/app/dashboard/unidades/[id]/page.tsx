"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { ArrowLeft, Calculator, CalendarPlus, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useSession } from "@/lib/auth-client";
import { paymentPlanFromFields, type PaymentPlan } from "@/lib/payment-plan";
import {
  AuthRequiredCard,
  formatUsd,
  fullLeadName,
  PageSkeleton,
  unitStatuses,
  type Departamento,
  type ProjectPayload,
  type Reserva,
} from "../../_components/crm-shared";

const emptySubscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

type UnitForm = {
  estado: Departamento["estado"];
  tipoUnidad: Departamento["tipoUnidad"];
  tipologia: string;
  ambientes: string;
  superficieCubiertaM2: string;
  superficieSemicubiertaM2: string;
  superficieTotalM2: string;
  orientacion: string;
  precioLista: string;
};

type ReservationForm = {
  leadId: string;
  planPago: PaymentPlan | "";
  montoReserva: string;
  precioAcordado: string;
  cantidadCuotas: string;
  cuotaMensual: string;
  saldoFinanciado: string;
  fechaReserva: string;
  fechaFirma: string;
  tipoCambioBna: string;
  notas: string;
};

const emptyReservationForm: ReservationForm = {
  leadId: "",
  planPago: "",
  montoReserva: "",
  precioAcordado: "",
  cantidadCuotas: "",
  cuotaMensual: "",
  saldoFinanciado: "",
  fechaReserva: "",
  fechaFirma: "",
  tipoCambioBna: "",
  notas: "",
};

type CalculatorForm = {
  precio: string;
  anticipo: string;
  tasa: string;
  plazo: string;
};

type CalculatorResult = {
  saldo: number;
  cuotaMensual: number;
  totalFinanciado: number;
  precioTotalNominal: number;
  plazo: number;
};

export default function UnitDetailPage() {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    clientSnapshot,
    serverSnapshot
  );

  if (!mounted) {
    return <PageSkeleton />;
  }

  return (
    <Suspense fallback={<PageSkeleton />}>
      <UnitDetailContent />
    </Suspense>
  );
}

function UnitDetailContent() {
  const { data: session, isPending } = useSession();
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const unitId = params.id;
  const projectSlug = searchParams.get("proyecto") ?? "";
  const [projectData, setProjectData] = useState<ProjectPayload | null>(null);
  const [unitForm, setUnitForm] = useState<UnitForm | null>(null);
  const [reservationForm, setReservationForm] =
    useState<ReservationForm>(emptyReservationForm);
  const [calculatorForm, setCalculatorForm] = useState<CalculatorForm>(() =>
    createCalculatorForm(null, null)
  );
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [soldEditUnlocked, setSoldEditUnlocked] = useState(false);

  const department = useMemo(
    () => projectData?.departamentos.find((item) => item.id === unitId) ?? null,
    [projectData?.departamentos, unitId]
  );
  const activeReservation = useMemo(
    () =>
      projectData?.reservas.find(
        (reservation) =>
          reservation.departamentoId === unitId &&
            (reservation.estado === "activa" || reservation.estado === "realizada")
      ) ?? null,
    [projectData?.reservas, unitId]
  );
  const selectedLead = projectData?.leads.find(
    (lead) => lead.id === reservationForm.leadId
  );
  const calculatedValorM2 = calculateValorM2(
    unitForm?.precioLista,
    unitForm?.superficieTotalM2
  );
  const calculatorResult = useMemo(
    () => calculateReservationCalculator(calculatorForm),
    [calculatorForm]
  );
  const canEditReservation =
    department?.estado === "disponible" ||
    department?.estado === "reservado" ||
    Boolean(activeReservation);

  const loadProject = useCallback(async () => {
    if (!projectSlug) {
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/proyectos/${projectSlug}`, {
        cache: "no-store",
      });

      if (!response.ok) {
        throw new Error("No se pudo cargar el proyecto.");
      }

      const data = (await response.json()) as ProjectPayload;
      const loadedDepartment = data.departamentos.find((item) => item.id === unitId);
      const loadedReservation =
        data.reservas.find(
          (reservation) =>
            reservation.departamentoId === unitId &&
            (reservation.estado === "activa" || reservation.estado === "realizada")
        ) ?? null;

      if (!loadedDepartment) {
        setProjectData(data);
        setUnitForm(null);
        setReservationForm(emptyReservationForm);
        throw new Error("Unidad no encontrada en el proyecto seleccionado.");
      }

      setProjectData(data);
      setUnitForm(formFromDepartment(loadedDepartment));
      setReservationForm(formFromReservation(loadedReservation));
      setCalculatorForm(createCalculatorForm(loadedDepartment, loadedReservation));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error cargando unidad.");
    } finally {
      setLoading(false);
    }
  }, [projectSlug, unitId]);

  useEffect(() => {
    if (!session || !projectSlug || !unitId) {
      return;
    }

    const timer = window.setTimeout(() => {
      void loadProject();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [loadProject, projectSlug, session, unitId]);

  const saveUnit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!unitForm || !department) {
      return;
    }

    setSaving("unit");
    setError(null);

    try {
      const response = await fetch(`/api/departamentos/${department.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          departamento: unitRequestBody(unitForm),
          confirmarEdicionVendida: soldEditUnlocked,
        }),
      });

      if (!response.ok) {
        const body = (await response.json()) as { error?: string };
        throw new Error(body.error ?? "No se pudo actualizar la unidad.");
      }

      await loadProject();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error actualizando unidad.");
    } finally {
      setSaving(null);
    }
  };

  const saveReservation = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!department) {
      return;
    }

    if (!reservationForm.leadId) {
      setError("Selecciona un lead antes de reservar la unidad.");
      return;
    }

    setSaving("reservation");
    setError(null);

    try {
      const response = await fetch(`/api/departamentos/${department.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reserva: reservationRequestBody(reservationForm),
          confirmarEdicionVendida: soldEditUnlocked,
        }),
      });

      if (!response.ok) {
        const body = (await response.json()) as { error?: string };
        throw new Error(body.error ?? "No se pudo guardar la reserva.");
      }

      await loadProject();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error guardando reserva.");
    } finally {
      setSaving(null);
    }
  };

  const updateCalculatorValue = (key: keyof CalculatorForm, value: number) => {
    setCalculatorForm((current) => ({ ...current, [key]: String(value) }));
  };

  const applyCalculatorToReservation = (result: CalculatorResult) => {
    setReservationForm((current) => ({
      ...current,
      planPago: current.planPago || "financiado_usd",
      precioAcordado: String(result.precioTotalNominal),
      cantidadCuotas: String(result.plazo),
      cuotaMensual: String(result.cuotaMensual),
      saldoFinanciado: String(result.totalFinanciado),
    }));
  };

  if (isPending) {
    return <PageSkeleton />;
  }

  if (!session) {
    return <AuthRequiredCard />;
  }

  return (
    <div className="container mx-auto flex flex-col gap-6 px-4 py-8">
      <header className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <Button variant="ghost" size="sm" asChild className="-ml-3 mb-2">
            <Link href="/dashboard/unidades">
              <ArrowLeft data-icon="inline-start" />
              Unidades
            </Link>
          </Button>
          <h1 className="text-3xl font-bold tracking-tight">
            {department ? `Unidad ${department.unidad}` : "Unidad"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {projectData
              ? `${projectData.proyecto.nombre} - Piso ${department?.piso ?? "-"}`
              : "Detalle de unidad."}
          </p>
        </div>
        {department ? (
          <div className="text-sm text-muted-foreground">
            Precio lista: {formatUsd(department.precioLista)}
          </div>
        ) : null}
      </header>

      {!projectSlug ? (
        <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          Falta el proyecto de la unidad. Volve al listado y entra desde una unidad.
        </div>
      ) : null}

      {error ? (
        <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </div>
      ) : null}

      {loading ? (
        <Skeleton className="h-96" />
      ) : unitForm && department && projectData ? (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
          <Card>
            <CardHeader>
              <CardTitle>Parametros</CardTitle>
              <CardDescription>Datos comerciales de la unidad.</CardDescription>
            </CardHeader>
            <CardContent>
              <form className="grid gap-4" onSubmit={saveUnit}>
                <div className="grid gap-4 md:grid-cols-2">
                  <Field label="Estado">
                    <select
                      className="h-10 w-full min-w-0 rounded-md border bg-background px-3 text-sm"
                      value={unitForm.estado}
                      onChange={(event) =>
                        updateUnitForm(
                          setUnitForm,
                          "estado",
                          event.target.value as Departamento["estado"]
                        )
                      }
                    >
                      {unitStatuses.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Tipo de unidad">
                    <select
                      className="h-10 w-full min-w-0 rounded-md border bg-background px-3 text-sm"
                      value={unitForm.tipoUnidad}
                      onChange={(event) =>
                        updateUnitForm(
                          setUnitForm,
                          "tipoUnidad",
                          event.target.value as Departamento["tipoUnidad"]
                        )
                      }
                    >
                      {unitTypes.map((type) => (
                        <option key={type} value={type}>
                          {unitTypeLabels[type]}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <TextField
                    label="Tipologia"
                    value={unitForm.tipologia}
                    onChange={(value) => updateUnitForm(setUnitForm, "tipologia", value)}
                  />
                  <TextField
                    label="Ambientes"
                    value={unitForm.ambientes}
                    onChange={(value) => updateUnitForm(setUnitForm, "ambientes", value)}
                  />
                  <TextField
                    label="Orientacion"
                    value={unitForm.orientacion}
                    onChange={(value) => updateUnitForm(setUnitForm, "orientacion", value)}
                  />
                  <TextField
                    label="Sup. cubierta"
                    value={unitForm.superficieCubiertaM2}
                    onChange={(value) =>
                      updateUnitForm(setUnitForm, "superficieCubiertaM2", value)
                    }
                  />
                  <TextField
                    label="Sup. semicubierta"
                    value={unitForm.superficieSemicubiertaM2}
                    onChange={(value) =>
                      updateUnitForm(setUnitForm, "superficieSemicubiertaM2", value)
                    }
                  />
                  <TextField
                    label="Sup. total"
                    value={unitForm.superficieTotalM2}
                    onChange={(value) =>
                      updateUnitForm(setUnitForm, "superficieTotalM2", value)
                    }
                  />
                  <TextField
                    label="Precio lista"
                    value={unitForm.precioLista}
                    type="number"
                    onChange={(value) => updateUnitForm(setUnitForm, "precioLista", value)}
                  />
                  <Field label="Valor m2">
                    <div className="flex h-10 items-center rounded-md border bg-muted/30 px-3 text-sm">
                      {calculatedValorM2 ? formatUsd(calculatedValorM2) : "-"}
                    </div>
                  </Field>
                </div>
                <Button type="submit" disabled={saving === "unit"} className="w-fit">
                  <Save data-icon="inline-start" />
                  Guardar cambios
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="min-w-0 overflow-hidden">
            <CardHeader>
              <CardTitle>Reserva</CardTitle>
              <CardDescription>
                Lead asociado y datos comerciales de la reserva.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form className="grid min-w-0 gap-4 sm:grid-cols-2" onSubmit={saveReservation}>
                {activeReservation ? (
                  <div className="min-w-0 rounded-md border bg-muted/30 p-3 text-sm sm:col-span-2">
                    <p className="font-medium">Reserva activa</p>
                    <p className="text-muted-foreground">
                      {selectedLead
                        ? fullLeadName(selectedLead)
                        : activeReservation.leadNombre ?? "Lead asociado"}
                    </p>
                  </div>
                ) : null}
                <Field label="Lead">
                  <select
                    required
                    className="h-10 w-full min-w-0 rounded-md border bg-background px-3 text-sm"
                    value={reservationForm.leadId}
                    disabled={!canEditReservation || saving === "reservation"}
                    onChange={(event) =>
                      updateReservationForm(
                        setReservationForm,
                        "leadId",
                        event.target.value
                      )
                    }
                  >
                    <option value="">Seleccionar lead</option>
                    {projectData.leads.map((lead) => (
                      <option key={lead.id} value={lead.id}>
                        {fullLeadName(lead)}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Plan de pago">
                  <select
                    required
                    className="h-10 w-full min-w-0 rounded-md border bg-background px-3 text-sm"
                    value={reservationForm.planPago}
                    disabled={!canEditReservation}
                    onChange={(event) =>
                      updateReservationForm(
                        setReservationForm,
                        "planPago",
                        event.target.value as ReservationForm["planPago"]
                      )
                    }
                  >
                    <option value="">Seleccionar plan</option>
                    <option value="contado">Contado</option>
                    <option value="financiado_usd">Financiado USD</option>
                    <option value="financiado_pesos_cac">Financiado pesos + CAC</option>
                    <option value="requiere_revision">Requiere revision</option>
                  </select>
                </Field>
                <TextField
                  label="Monto reserva"
                  value={reservationForm.montoReserva}
                  type="number"
                  disabled={!canEditReservation}
                  onChange={(value) =>
                    updateReservationForm(setReservationForm, "montoReserva", value)
                  }
                />
                <TextField
                  label="Precio acordado"
                  value={reservationForm.precioAcordado}
                  disabled={!canEditReservation}
                  type="number"
                  onChange={(value) =>
                    updateReservationForm(setReservationForm, "precioAcordado", value)
                  }
                />
                <div className="flex min-w-0 items-center justify-between gap-3 rounded-md border bg-muted/20 p-3 sm:col-span-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium">Calculadora</p>
                    <p className="truncate text-xs text-muted-foreground">
                      Anticipo 30%, tasa mensual 1%, plazo 48 por defecto.
                    </p>
                  </div>
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        disabled={!canEditReservation}
                        aria-label="Abrir calculadora"
                      >
                        <Calculator className="h-4 w-4" />
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                      <DialogHeader>
                        <DialogTitle>Calculadora</DialogTitle>
                        <DialogDescription>
                          Ajusta precio, anticipo, tasa y plazo; despues aplica el resultado a la reserva.
                        </DialogDescription>
                      </DialogHeader>
                      <CalculatorContent
                        calculator={calculatorForm}
                        calculatorResult={calculatorResult}
                        disabled={!canEditReservation}
                        onChange={updateCalculatorValue}
                        onApply={() => applyCalculatorToReservation(calculatorResult)}
                        closeOnApply
                      />
                    </DialogContent>
                  </Dialog>
                </div>
                <TextField
                  label="Cantidad cuotas"
                  value={reservationForm.cantidadCuotas}
                  type="number"
                  disabled={!canEditReservation}
                  onChange={(value) =>
                    updateReservationForm(setReservationForm, "cantidadCuotas", value)
                  }
                />
                <TextField
                  label="Cuota mensual USD"
                  value={reservationForm.cuotaMensual}
                  type="number"
                  disabled={!canEditReservation}
                  onChange={(value) =>
                    updateReservationForm(setReservationForm, "cuotaMensual", value)
                  }
                />
                <TextField
                  label="Saldo financiado USD"
                  value={reservationForm.saldoFinanciado}
                  type="number"
                  disabled={!canEditReservation}
                  onChange={(value) =>
                    updateReservationForm(setReservationForm, "saldoFinanciado", value)
                  }
                />
                <TextField
                  label="Fecha reserva"
                  value={reservationForm.fechaReserva}
                  disabled={!canEditReservation}
                  type="date"
                  onChange={(value) =>
                    updateReservationForm(setReservationForm, "fechaReserva", value)
                  }
                />
                <TextField
                  label="Fecha firma/inicio"
                  value={reservationForm.fechaFirma}
                  disabled={!canEditReservation}
                  type="date"
                  onChange={(value) =>
                    updateReservationForm(setReservationForm, "fechaFirma", value)
                  }
                />
                <TextField
                  label="Tipo cambio BNA"
                  value={reservationForm.tipoCambioBna}
                  type="number"
                  disabled={!canEditReservation || reservationForm.planPago !== "financiado_pesos_cac"}
                  onChange={(value) =>
                    updateReservationForm(setReservationForm, "tipoCambioBna", value)
                  }
                />
                <TextField
                  label="Notas"
                  value={reservationForm.notas}
                  disabled={!canEditReservation}
                  onChange={(value) =>
                    updateReservationForm(setReservationForm, "notas", value)
                  }
                />
                {department.estado === "vendido" || activeReservation?.estado === "realizada" ? (
                  <label className="flex min-w-0 items-start gap-2 rounded-md border bg-muted/30 p-3 text-sm sm:col-span-2">
                    <input
                      type="checkbox"
                      className="mt-1"
                      checked={soldEditUnlocked}
                      onChange={(event) => setSoldEditUnlocked(event.target.checked)}
                    />
                    <span>Confirmo edicion de unidad vendida o reserva realizada.</span>
                  </label>
                ) : null}
                {!canEditReservation ? (
                  <p className="text-sm text-muted-foreground">
                    La unidad debe estar disponible o reservada para guardar reserva.
                  </p>
                ) : null}
                <Button
                  type="submit"
                  disabled={!canEditReservation || saving === "reservation"}
                >
                  <CalendarPlus data-icon="inline-start" />
                  {activeReservation ? "Guardar reserva" : "Crear reserva"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      ) : (
        <Card>
          <CardContent className="p-4 text-sm text-muted-foreground">
            No hay datos para mostrar.
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function formFromDepartment(department: Departamento): UnitForm {
  return {
    estado: department.estado,
    tipoUnidad: department.tipoUnidad,
    tipologia: department.tipologia ?? "",
    ambientes: department.ambientes ?? "",
    superficieCubiertaM2: department.superficieCubiertaM2 ?? "",
    superficieSemicubiertaM2: department.superficieSemicubiertaM2 ?? "",
    superficieTotalM2: department.superficieTotalM2 ?? "",
    orientacion: department.orientacion ?? "",
    precioLista: department.precioLista ?? "",
  };
}

function formFromReservation(reservation: Reserva | null): ReservationForm {
  if (!reservation) {
    return emptyReservationForm;
  }

  return {
    leadId: reservation.leadId,
    planPago: paymentPlanFromFields(
      reservation.formaPago,
      reservation.modalidadContrato
    ),
    montoReserva: reservation.montoReserva ?? "",
    precioAcordado: reservation.precioAcordado ?? "",
    cantidadCuotas: reservation.cantidadCuotas ? String(reservation.cantidadCuotas) : "",
    cuotaMensual: reservation.cuotaMensual ?? "",
    saldoFinanciado: reservation.saldoFinanciado ?? "",
    fechaReserva: reservation.fechaReserva ?? "",
    fechaFirma: reservation.fechaFirma ?? "",
    tipoCambioBna: reservation.tipoCambioBna ?? "",
    notas: reservation.notas ?? "",
  };
}

function unitRequestBody(form: UnitForm) {
  return {
    estado: form.estado,
    tipoUnidad: form.tipoUnidad,
    tipologia: emptyToNull(form.tipologia),
    ambientes: emptyToNull(form.ambientes),
    superficieCubiertaM2: emptyToNull(form.superficieCubiertaM2),
    superficieSemicubiertaM2: emptyToNull(form.superficieSemicubiertaM2),
    superficieTotalM2: emptyToNull(form.superficieTotalM2),
    orientacion: emptyToNull(form.orientacion),
    precioLista: emptyToNull(form.precioLista),
  };
}

function reservationRequestBody(form: ReservationForm) {
  return {
    leadId: form.leadId,
    planPago: form.planPago,
    montoReserva: emptyToNull(form.montoReserva),
    precioAcordado: emptyToNull(form.precioAcordado),
    cantidadCuotas: form.cantidadCuotas.trim() ? Number(form.cantidadCuotas) : null,
    cuotaMensual: emptyToNull(form.cuotaMensual),
    saldoFinanciado: emptyToNull(form.saldoFinanciado),
    fechaReserva: emptyToNull(form.fechaReserva),
    fechaFirma: emptyToNull(form.fechaFirma),
    tipoCambioBna: emptyToNull(form.tipoCambioBna),
    notas: emptyToNull(form.notas),
  };
}

function createCalculatorForm(
  department: Departamento | null,
  reservation: Reserva | null
): CalculatorForm {
  const basePrice = reservation?.precioAcordado ?? department?.precioLista ?? "";
  const price = toNumber(basePrice);
  const installments = reservation?.cantidadCuotas ?? 48;

  return {
    precio: price > 0 ? String(Math.round(price)) : "",
    anticipo: price > 0 ? String(Math.round(price * 0.3)) : "",
    tasa: "1",
    plazo: String(installments),
  };
}

function calculateReservationCalculator(form: CalculatorForm): CalculatorResult {
  const precio = toNumber(form.precio);
  const anticipo = toNumber(form.anticipo);
  const tasa = toNumber(form.tasa);
  const plazo = Math.max(0, Math.trunc(toNumber(form.plazo)));
  const saldo = Math.max(0, precio - anticipo);
  const cuotaMensual = plazo > 0 ? Math.round((saldo * (1 + (tasa / 100) * plazo)) / plazo) : 0;
  const totalFinanciado = cuotaMensual * plazo;

  return {
    saldo: Math.round(saldo),
    cuotaMensual,
    totalFinanciado,
    precioTotalNominal: Math.round(anticipo + totalFinanciado),
    plazo,
  };
}

function calculateValorM2(
  precioLista: string | null | undefined,
  superficieTotalM2: string | null | undefined
) {
  const price = toNumber(precioLista);
  const surface = toNumber(superficieTotalM2);
  if (price <= 0 || surface <= 0) return null;
  return String(Math.round((price / surface) * 100) / 100);
}

function toNumber(value: string | number | null | undefined) {
  if (value === null || value === undefined || value === "") return 0;
  const numericValue = Number(value);
  return Number.isFinite(numericValue) ? numericValue : 0;
}

function emptyToNull(value: string) {
  return value.trim() ? value : null;
}

function updateUnitForm<K extends keyof UnitForm>(
  setUnitForm: React.Dispatch<React.SetStateAction<UnitForm | null>>,
  key: K,
  value: UnitForm[K]
) {
  setUnitForm((current) => (current ? { ...current, [key]: value } : current));
}

function updateReservationForm<K extends keyof ReservationForm>(
  setReservationForm: React.Dispatch<React.SetStateAction<ReservationForm>>,
  key: K,
  value: ReservationForm[K]
) {
  setReservationForm((current) => ({ ...current, [key]: value }));
}


type CalculatorFieldConfig = {
  key: keyof CalculatorForm;
  label: string;
  min: number;
  max: number;
  step: number;
  suffix: string;
};

function CalculatorContent({
  calculator,
  calculatorResult,
  disabled,
  onChange,
  onApply,
  closeOnApply = false,
}: {
  calculator: CalculatorForm;
  calculatorResult: CalculatorResult;
  disabled: boolean;
  onChange: (key: keyof CalculatorForm, value: number) => void;
  onApply: () => void;
  closeOnApply?: boolean;
}) {
  const price = toNumber(calculator.precio);
  const maxPrice = Math.max(100000, Math.ceil(price / 500) * 500 || 100000);
  const fields: CalculatorFieldConfig[] = [
    {
      key: "precio",
      label: "Precio",
      min: 0,
      max: maxPrice,
      step: 500,
      suffix: "USD",
    },
    {
      key: "anticipo",
      label: "Anticipo",
      min: 0,
      max: Math.max(price, 0),
      step: 500,
      suffix: "USD",
    },
    {
      key: "tasa",
      label: "Tasa mensual",
      min: 0,
      max: 5,
      step: 0.1,
      suffix: "%",
    },
    {
      key: "plazo",
      label: "Plazo",
      min: 1,
      max: 120,
      step: 1,
      suffix: "meses",
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium">Calculadora</p>
          <p className="text-xs text-muted-foreground">
            Anticipo 30%, tasa mensual 1%, plazo 48 por defecto.
          </p>
        </div>
        {closeOnApply ? (
          <DialogClose asChild>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={disabled || calculatorResult.plazo <= 0}
              onClick={onApply}
            >
              <Calculator data-icon="inline-start" />
              Aplicar
            </Button>
          </DialogClose>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled || calculatorResult.plazo <= 0}
            onClick={onApply}
          >
            <Calculator data-icon="inline-start" />
            Aplicar
          </Button>
        )}
      </div>

      <div className="space-y-3">
        {fields.map((field) => {
          const value = toNumber(calculator[field.key]);
          const rangeValue = Math.min(Math.max(value, field.min), field.max);

          return (
            <label key={field.key} className="block space-y-2">
              <span className="flex items-center justify-between gap-3 text-sm">
                <span className="font-medium text-foreground">{field.label}</span>
                <span className="flex items-center gap-2">
                  <Input
                    type="number"
                    min={field.min}
                    max={field.max}
                    step={field.step}
                    value={calculator[field.key]}
                    onChange={(event) => onChange(field.key, Number(event.target.value))}
                    disabled={disabled}
                    className="h-8 w-28 text-right"
                  />
                  <span className="w-12 text-left text-xs text-muted-foreground">
                    {field.suffix}
                  </span>
                </span>
              </span>
              <input
                type="range"
                min={field.min}
                max={field.max}
                step={field.step}
                value={rangeValue}
                onChange={(event) => onChange(field.key, Number(event.target.value))}
                disabled={disabled}
                className="w-full accent-green-700"
              />
            </label>
          );
        })}
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {[
          ["Cuota mensual", formatUsd(String(calculatorResult.cuotaMensual))],
          ["Saldo", formatUsd(String(calculatorResult.saldo))],
          ["Total financiado", formatUsd(String(calculatorResult.totalFinanciado))],
          ["Precio total nominal", formatUsd(String(calculatorResult.precioTotalNominal))],
        ].map(([label, value]) => (
          <div key={label} className="rounded-md border bg-background px-3 py-2">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="text-base font-semibold text-foreground">{value}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-2">
      <Label>{label}</Label>
      {children}
    </div>
  );
}

function TextField({
  label,
  value,
  disabled,
  type,
  onChange,
}: {
  label: string;
  value: string;
  disabled?: boolean;
  type?: string;
  onChange: (value: string) => void;
}) {
  return (
    <Field label={label}>
      <Input
        type={type}
        inputMode={type === "number" ? "decimal" : undefined}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className="w-full min-w-0"
      />
    </Field>
  );
}

const unitTypes = ["departamento", "cochera", "baulera"] as const;

const unitTypeLabels: Record<Departamento["tipoUnidad"], string> = {
  departamento: "Departamento",
  cochera: "Cochera",
  baulera: "Baulera",
};
