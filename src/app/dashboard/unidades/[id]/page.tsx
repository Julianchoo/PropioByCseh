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
import { ArrowLeft, CalendarPlus, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useSession } from "@/lib/auth-client";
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
  valorM2: string;
};

type ReservationForm = {
  leadId: string;
  formaPago: string;
  montoReserva: string;
  precioAcordado: string;
  notas: string;
};

const emptyReservationForm: ReservationForm = {
  leadId: "",
  formaPago: "",
  montoReserva: "",
  precioAcordado: "",
  notas: "",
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
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const department = useMemo(
    () => projectData?.departamentos.find((item) => item.id === unitId) ?? null,
    [projectData?.departamentos, unitId]
  );
  const activeReservation = useMemo(
    () =>
      projectData?.reservas.find(
        (reservation) =>
          reservation.departamentoId === unitId && reservation.estado === "activa"
      ) ?? null,
    [projectData?.reservas, unitId]
  );
  const selectedLead = projectData?.leads.find(
    (lead) => lead.id === reservationForm.leadId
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
            reservation.departamentoId === unitId && reservation.estado === "activa"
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
        body: JSON.stringify({ departamento: unitRequestBody(unitForm) }),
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
        body: JSON.stringify({ reserva: reservationRequestBody(reservationForm) }),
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
              ? `${projectData.proyecto.nombre} · Piso ${department?.piso ?? "-"}`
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
                      className="h-10 rounded-md border bg-background px-3 text-sm"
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
                      className="h-10 rounded-md border bg-background px-3 text-sm"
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
                    onChange={(value) => updateUnitForm(setUnitForm, "precioLista", value)}
                  />
                  <TextField
                    label="Valor m2"
                    value={unitForm.valorM2}
                    onChange={(value) => updateUnitForm(setUnitForm, "valorM2", value)}
                  />
                </div>
                <Button type="submit" disabled={saving === "unit"} className="w-fit">
                  <Save data-icon="inline-start" />
                  Guardar cambios
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Reserva</CardTitle>
              <CardDescription>
                Lead asociado y datos comerciales de la reserva.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form className="grid gap-4" onSubmit={saveReservation}>
                {activeReservation ? (
                  <div className="rounded-md border bg-muted/30 p-3 text-sm">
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
                    className="h-10 rounded-md border bg-background px-3 text-sm"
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
                <TextField
                  label="Forma de pago"
                  value={reservationForm.formaPago}
                  disabled={!canEditReservation}
                  onChange={(value) =>
                    updateReservationForm(setReservationForm, "formaPago", value)
                  }
                />
                <TextField
                  label="Monto reserva"
                  value={reservationForm.montoReserva}
                  disabled={!canEditReservation}
                  onChange={(value) =>
                    updateReservationForm(setReservationForm, "montoReserva", value)
                  }
                />
                <TextField
                  label="Precio acordado"
                  value={reservationForm.precioAcordado}
                  disabled={!canEditReservation}
                  onChange={(value) =>
                    updateReservationForm(setReservationForm, "precioAcordado", value)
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
    valorM2: department.valorM2 ?? "",
  };
}

function formFromReservation(reservation: Reserva | null): ReservationForm {
  if (!reservation) {
    return emptyReservationForm;
  }

  return {
    leadId: reservation.leadId,
    formaPago: reservation.formaPago ?? "",
    montoReserva: reservation.montoReserva ?? "",
    precioAcordado: reservation.precioAcordado ?? "",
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
    valorM2: emptyToNull(form.valorM2),
  };
}

function reservationRequestBody(form: ReservationForm) {
  return {
    leadId: form.leadId,
    formaPago: emptyToNull(form.formaPago),
    montoReserva: emptyToNull(form.montoReserva),
    precioAcordado: emptyToNull(form.precioAcordado),
    notas: emptyToNull(form.notas),
  };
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
  onChange,
}: {
  label: string;
  value: string;
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <Field label={label}>
      <Input
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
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
