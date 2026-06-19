"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useSession } from "@/lib/auth-client";
import {
  AuthRequiredCard,
  formatUsd,
  PageSkeleton,
  ProjectSelector,
  unitStatuses,
  type Departamento,
  type ProjectPayload,
  type ProyectoResumen,
} from "../_components/crm-shared";

const emptySubscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

export default function UnitsPage() {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    clientSnapshot,
    serverSnapshot
  );

  if (!mounted) {
    return <PageSkeleton />;
  }

  return <UnitsContent />;
}

function UnitsContent() {
  const { data: session, isPending } = useSession();
  const [projects, setProjects] = useState<ProyectoResumen[]>([]);
  const [selectedSlug, setSelectedSlug] = useState("");
  const [projectData, setProjectData] = useState<ProjectPayload | null>(null);
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const activeReservationDepartmentIds = new Set(
    projectData?.reservas
      .filter((reservation) => reservation.estado === "activa")
      .map((reservation) => reservation.departamentoId) ?? []
  );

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

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setDataLoading(true);
      setError(null);

      fetch(`/api/proyectos/${selectedSlug}`, {
        signal: controller.signal,
        cache: "no-store",
      })
        .then(async (response) => {
          if (!response.ok) {
            throw new Error("No se pudo cargar el proyecto.");
          }

          return (await response.json()) as ProjectPayload;
        })
        .then((data) => setProjectData(data))
        .catch((err: unknown) => {
          if (!controller.signal.aborted) {
            setError(err instanceof Error ? err.message : "Error cargando unidades.");
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setDataLoading(false);
          }
        });
    }, 0);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [selectedSlug]);

  const selectProject = (slug: string) => {
    setSelectedSlug(slug);
    setProjectData(null);
  };

  const updateDepartmentStatus = async (
    department: Departamento,
    estado: Departamento["estado"]
  ) => {
    setSaving(department.id);
    setError(null);
    try {
      const response = await fetch(`/api/departamentos/${department.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ estado }),
      });

      if (!response.ok) {
        throw new Error("No se pudo actualizar la unidad.");
      }

      setProjectData((current) =>
        current
          ? {
              ...current,
              departamentos: current.departamentos.map((item) =>
                item.id === department.id ? { ...item, estado } : item
              ),
            }
          : current
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error actualizando unidad.");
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
      <header>
        <h1 className="text-3xl font-bold tracking-tight">Unidades</h1>
        <p className="text-sm text-muted-foreground">
          Inventario por proyecto con edicion de estado.
        </p>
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
          <CardTitle>Lista de unidades</CardTitle>
          <CardDescription>
            {selectedSlug
              ? "Informacion comercial del proyecto seleccionado."
              : "Selecciona un proyecto para ver unidades."}
          </CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {dataLoading ? (
            <Skeleton className="h-72" />
          ) : projectData ? (
            <table className="w-full min-w-[1180px] border-collapse text-sm">
              <thead>
                <tr className="border-b text-left">
                  <th className="p-2">Piso</th>
                  <th className="p-2">Unidad</th>
                  <th className="p-2">Tipo</th>
                  <th className="p-2">Tipologia</th>
                  <th className="p-2">Amb.</th>
                  <th className="p-2">Sup. cub.</th>
                  <th className="p-2">Sup. semi.</th>
                  <th className="p-2">Sup. total</th>
                  <th className="p-2">Orientacion</th>
                  <th className="p-2">Precio</th>
                  <th className="p-2">Estado</th>
                  <th className="p-2">Accion</th>
                </tr>
              </thead>
              <tbody>
                {projectData.departamentos.map((department) => (
                  <tr key={department.id} className="border-b align-top">
                    <td className="p-2">{department.piso}</td>
                    <td className="p-2 font-medium">
                      <Link
                        className="text-primary underline-offset-4 hover:underline"
                        href={`/dashboard/unidades/${department.id}?proyecto=${selectedSlug}`}
                      >
                        {department.unidad}
                      </Link>
                    </td>
                    <td className="p-2">{unitTypeLabels[department.tipoUnidad]}</td>
                    <td className="p-2">{department.tipologia ?? "-"}</td>
                    <td className="p-2">{department.ambientes ?? "-"}</td>
                    <td className="p-2">{department.superficieCubiertaM2 ?? "-"}</td>
                    <td className="p-2">
                      {department.superficieSemicubiertaM2 ?? "-"}
                    </td>
                    <td className="p-2">{department.superficieTotalM2 ?? "-"}</td>
                    <td className="p-2">{department.orientacion ?? "-"}</td>
                    <td className="p-2">{formatUsd(department.precioLista)}</td>
                    <td className="p-2">
                      <select
                        className="h-9 rounded-md border bg-background px-2"
                        value={department.estado}
                        disabled={
                          saving === department.id ||
                          activeReservationDepartmentIds.has(department.id)
                        }
                        onChange={(event) =>
                          void updateDepartmentStatus(
                            department,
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
                    </td>
                    <td className="p-2">
                      <Button asChild variant="outline" size="sm">
                        <Link
                          href={`/dashboard/unidades/${department.id}?proyecto=${selectedSlug}`}
                        >
                          Ver
                        </Link>
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="rounded-md border bg-muted/30 p-4 text-sm text-muted-foreground">
              No hay proyecto seleccionado.
            </div>
          )}
        </CardContent>
      </Card>

      {projectData ? (
        <div className="grid gap-4 md:grid-cols-5">
          <Stat label="Unidades" value={projectData.stats.unidades} />
          <Stat label="Disponibles" value={projectData.stats.disponibles} />
          <Stat label="No disponibles" value={projectData.stats.noDisponibles} />
          <Stat label="Reservadas" value={projectData.stats.reservadas} />
          <Stat label="Vendidas" value={projectData.stats.vendidas} />
        </div>
      ) : null}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardDescription>{label}</CardDescription>
      </CardHeader>
      <CardContent>
        <p className="text-2xl font-semibold">{value}</p>
      </CardContent>
    </Card>
  );
}

const unitTypeLabels: Record<Departamento["tipoUnidad"], string> = {
  departamento: "Departamento",
  cochera: "Cochera",
  baulera: "Baulera",
};
