"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Plus } from "lucide-react";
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
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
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
  ProjectSelector,
  reservationStatuses,
  type ProjectPayload,
  type ProyectoResumen,
  type Reserva,
} from "../_components/crm-shared";

const emptySubscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

type ReservationForm = {
  departamentoId: string;
  leadId: string;
  planPago: PaymentPlan | "";
  montoReserva: string;
  precioAcordado: string;
  notas: string;
};

const emptyReservationForm: ReservationForm = {
  departamentoId: "",
  leadId: "",
  planPago: "",
  montoReserva: "",
  precioAcordado: "",
  notas: "",
};

export default function ReservationsPage() {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    clientSnapshot,
    serverSnapshot
  );

  if (!mounted) {
    return <PageSkeleton />;
  }

  return <ReservationsContent />;
}

function ReservationsContent() {
  const { data: session, isPending } = useSession();
  const [projects, setProjects] = useState<ProyectoResumen[]>([]);
  const [selectedSlug, setSelectedSlug] = useState("");
  const [projectData, setProjectData] = useState<ProjectPayload | null>(null);
  const [newReservation, setNewReservation] =
    useState<ReservationForm>(emptyReservationForm);
  const [createOpen, setCreateOpen] = useState(false);
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const availableDepartments = useMemo(
    () =>
      projectData?.departamentos.filter(
        (department) => department.estado === "disponible"
      ) ?? [],
    [projectData?.departamentos]
  );

  const loadProject = async (slug: string) => {
    setDataLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/proyectos/${slug}`, {
        cache: "no-store",
      });

      if (!response.ok) {
        throw new Error("No se pudo cargar el proyecto.");
      }

      setProjectData((await response.json()) as ProjectPayload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error cargando reservas.");
    } finally {
      setDataLoading(false);
    }
  };

  useEffect(() => {
    if (!session) {
      return;
    }

    const controller = new AbortController();

    fetch("/api/proyectos", { signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error("No se pudieron cargar los proyectos.");
        }

        return (await response.json()) as { proyectos: ProyectoResumen[] };
      })
      .then((data) => setProjects(data.proyectos))
      .catch((err: unknown) => {
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err.message : "Error cargando proyectos.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setProjectsLoading(false);
        }
      });

    return () => controller.abort();
  }, [session]);

  useEffect(() => {
    if (!selectedSlug) {
      return;
    }

    const timer = window.setTimeout(() => {
      void loadProject(selectedSlug);
    }, 0);

    return () => window.clearTimeout(timer);
  }, [selectedSlug]);

  const selectProject = (slug: string) => {
    setSelectedSlug(slug);
    setProjectData(null);
    setNewReservation(emptyReservationForm);
  };

  const createReservation = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!projectData) {
      return;
    }

    setSaving("new-reservation");
    setError(null);
    try {
      const response = await fetch("/api/reservas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          proyectoId: projectData.proyecto.id,
          departamentoId: newReservation.departamentoId,
          leadId: newReservation.leadId,
          planPago: newReservation.planPago,
          ...(newReservation.montoReserva.trim() && {
            montoReserva: newReservation.montoReserva,
          }),
          ...(newReservation.precioAcordado.trim() && {
            precioAcordado: newReservation.precioAcordado,
          }),
          ...(newReservation.notas.trim() && { notas: newReservation.notas }),
        }),
      });

      if (!response.ok) {
        const body = (await response.json()) as { error?: string };
        throw new Error(body.error ?? "No se pudo crear la reserva.");
      }

      setCreateOpen(false);
      setNewReservation(emptyReservationForm);
      await loadProject(selectedSlug);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error creando reserva.");
    } finally {
      setSaving(null);
    }
  };

  const updateReservation = async (
    reservation: Reserva,
    estado: Reserva["estado"]
  ) => {
    setSaving(reservation.id);
    setError(null);
    try {
      const response = await fetch(`/api/reservas/${reservation.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ estado }),
      });

      if (!response.ok) {
        throw new Error("No se pudo actualizar la reserva.");
      }

      if (selectedSlug) {
        await loadProject(selectedSlug);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error actualizando reserva.");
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
          <h1 className="text-3xl font-bold tracking-tight">Reservas</h1>
          <p className="text-sm text-muted-foreground">
            Reservas por proyecto con creacion y cambio de estado.
          </p>
        </div>
        <Button
          type="button"
          disabled={!projectData}
          onClick={() => setCreateOpen(true)}
        >
          <Plus data-icon="inline-start" />
          Nueva reserva
        </Button>
      </header>

      <ProjectSelector
        projects={projects}
        selectedSlug={selectedSlug}
        loading={projectsLoading}
        onChange={selectProject}
      />

      {error ? (
        <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Lista de reservas</CardTitle>
          <CardDescription>
            {selectedSlug
              ? "Reservas del proyecto seleccionado."
              : "Selecciona un proyecto para ver reservas."}
          </CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {dataLoading ? (
            <Skeleton className="h-72" />
          ) : projectData ? (
            <table className="w-full min-w-[980px] border-collapse text-sm">
              <thead>
                <tr className="border-b text-left">
                  <th className="p-2">Lead</th>
                  <th className="p-2">Unidad</th>
                  <th className="p-2">Plan de pago</th>
                  <th className="p-2">Monto reserva</th>
                  <th className="p-2">Precio acordado</th>
                  <th className="p-2">Estado</th>
                </tr>
              </thead>
              <tbody>
                {projectData.reservas.map((reservation) => {
                  const department = projectData.departamentos.find(
                    (item) => item.id === reservation.departamentoId
                  );

                  return (
                    <tr key={reservation.id} className="border-b align-top">
                      <td className="p-2">
                        <div>{reservation.leadNombre ?? "-"}</div>
                        <div className="text-xs text-muted-foreground">
                          {reservation.leadTelefono ?? reservation.leadEmail ?? ""}
                        </div>
                      </td>
                      <td className="p-2">
                        {department
                          ? `${department.piso} / ${department.unidad}`
                          : reservation.departamentoId}
                      </td>
                      <td className="p-2">{paymentPlanLabel(paymentPlanFromFields(reservation.formaPago, reservation.modalidadContrato))}</td>
                      <td className="p-2">{formatUsd(reservation.montoReserva)}</td>
                      <td className="p-2">{formatUsd(reservation.precioAcordado)}</td>
                      <td className="p-2">
                        <select
                          className="h-9 rounded-md border bg-background px-2"
                          value={reservation.estado}
                          disabled={saving === reservation.id}
                          onChange={(event) =>
                            void updateReservation(
                              reservation,
                              event.target.value as Reserva["estado"]
                            )
                          }
                        >
                          {reservationStatuses.map((status) => (
                            <option key={status} value={status}>
                              {status}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  );
                })}
                {projectData.reservas.length === 0 ? (
                  <tr>
                    <td className="p-4 text-muted-foreground" colSpan={6}>
                      No hay reservas cargadas.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          ) : (
            <div className="rounded-md border bg-muted/30 p-4 text-sm text-muted-foreground">
              No hay proyecto seleccionado.
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Nueva reserva</DialogTitle>
            <DialogDescription>
              Selecciona unidad disponible y lead del proyecto activo.
            </DialogDescription>
          </DialogHeader>
          <form className="grid gap-4" onSubmit={createReservation}>
            <div className="grid gap-3 md:grid-cols-2">
              <Field label="Unidad disponible">
                <select
                  required
                  className="h-10 rounded-md border bg-background px-3 text-sm"
                  value={newReservation.departamentoId}
                  onChange={(event) =>
                    setNewReservation((current) => ({
                      ...current,
                      departamentoId: event.target.value,
                    }))
                  }
                >
                  <option value="">Seleccionar unidad</option>
                  {availableDepartments.map((department) => (
                    <option key={department.id} value={department.id}>
                      {department.piso} / {department.unidad}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Lead">
                <select
                  required
                  className="h-10 rounded-md border bg-background px-3 text-sm"
                  value={newReservation.leadId}
                  onChange={(event) =>
                    setNewReservation((current) => ({
                      ...current,
                      leadId: event.target.value,
                    }))
                  }
                >
                  <option value="">Seleccionar lead</option>
                  {projectData?.leads.map((lead) => (
                    <option key={lead.id} value={lead.id}>
                      {fullLeadName(lead)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Plan de pago">
                <select
                  required
                  className="h-10 rounded-md border bg-background px-3 text-sm"
                  value={newReservation.planPago}
                  onChange={(event) =>
                    setNewReservation((current) => ({
                      ...current,
                      planPago: event.target.value as ReservationForm["planPago"],
                    }))
                  }
                >
                  <option value="">Seleccionar plan</option>
                  <option value="contado">Contado</option>
                  <option value="financiado_usd">Financiado USD</option>
                  <option value="financiado_pesos_cac">Financiado pesos + CAC</option>
                  <option value="requiere_revision">Requiere revision</option>
                </select>
              </Field>
              <Field label="Monto reserva">
                <Input
                  type="number"
                  inputMode="decimal"
                  value={newReservation.montoReserva}
                  onChange={(event) =>
                    setNewReservation((current) => ({
                      ...current,
                      montoReserva: event.target.value,
                    }))
                  }
                />
              </Field>
              <Field label="Precio acordado">
                <Input
                  type="number"
                  inputMode="decimal"
                  value={newReservation.precioAcordado}
                  onChange={(event) =>
                    setNewReservation((current) => ({
                      ...current,
                      precioAcordado: event.target.value,
                    }))
                  }
                />
              </Field>
              <Field label="Notas">
                <Input
                  value={newReservation.notas}
                  onChange={(event) =>
                    setNewReservation((current) => ({
                      ...current,
                      notas: event.target.value,
                    }))
                  }
                />
              </Field>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={saving === "new-reservation"}>
                Crear reserva
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function paymentPlanLabel(plan: PaymentPlan | "") {
  if (plan === "contado") return "Contado";
  if (plan === "financiado_usd") return "Financiado USD";
  if (plan === "financiado_pesos_cac") return "Financiado pesos + CAC";
  if (plan === "requiere_revision") return "Requiere revision";
  return "-";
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
