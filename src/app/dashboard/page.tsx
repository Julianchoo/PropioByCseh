"use client";

import { useEffect, useState, useSyncExternalStore, type ComponentType } from "react";
import Link from "next/link";
import { Building2, CalendarClock, CreditCard, HomeIcon, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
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
  type ProyectoResumen,
} from "./_components/crm-shared";

const emptySubscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

export default function DashboardPage() {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    clientSnapshot,
    serverSnapshot
  );

  if (!mounted) {
    return <DashboardSkeleton />;
  }

  return <DashboardContent />;
}

function DashboardContent() {
  const { data: session, isPending } = useSession();
  const [projects, setProjects] = useState<ProyectoResumen[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!session) {
      return;
    }

    const controller = new AbortController();

    fetch("/api/proyectos", {
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error("No se pudieron cargar los proyectos.");
        }

        return (await response.json()) as { proyectos: ProyectoResumen[] };
      })
      .then((data) => {
        setProjects(data.proyectos);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err.message : "Error cargando proyectos.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [session]);

  if (isPending) {
    return <DashboardSkeleton />;
  }

  if (!session) {
    return <AuthRequiredCard />;
  }

  const totalUnits = projects.reduce((sum, project) => sum + project.unidades, 0);
  const totalAvailableUnits = projects.reduce(
    (sum, project) => sum + project.unidadesDisponibles,
    0
  );
  const totalLeads = projects.reduce((sum, project) => sum + project.leads, 0);
  const totalActiveReservations = projects.reduce(
    (sum, project) => sum + project.reservasActivas,
    0
  );

  return (
    <div className="container mx-auto flex flex-col gap-6 px-4 py-8">
      <header className="flex flex-col gap-3">
        <Badge className="w-fit" variant="secondary">
          Dashboard
        </Badge>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Resumen de proyectos
          </h1>
          <p className="text-sm text-muted-foreground">
            Vista general para entrar rapido a unidades, reservas y leads.
          </p>
        </div>
      </header>

      <div className="grid gap-4 md:grid-cols-5">
        <SummaryCard icon={Building2} label="Proyectos" value={projects.length} />
        <SummaryCard icon={HomeIcon} label="Unidades" value={totalUnits} />
        <SummaryCard
          icon={CalendarClock}
          label="Disponibles"
          value={totalAvailableUnits}
        />
        <SummaryCard icon={Users} label="Leads" value={totalLeads} />
        <SummaryCard
          icon={CalendarClock}
          label="Reservas activas"
          value={totalActiveReservations}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        <Button asChild variant="outline">
          <Link href="/dashboard/unidades">
            <HomeIcon data-icon="inline-start" />
            Ver unidades
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/dashboard/reservas">
            <CalendarClock data-icon="inline-start" />
            Ver reservas
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/dashboard/leads">
            <Users data-icon="inline-start" />
            Ver leads
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/dashboard/cuotas">
            <CreditCard data-icon="inline-start" />
            Ver cuotas
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Proyectos</CardTitle>
          <CardDescription>
            Resumen comercial por proyecto.
          </CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {error ? (
            <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </div>
          ) : loading ? (
            <div className="grid gap-3">
              <Skeleton className="h-12" />
              <Skeleton className="h-12" />
              <Skeleton className="h-12" />
            </div>
          ) : (
            <table className="w-full min-w-[760px] border-collapse text-sm">
              <thead>
                <tr className="border-b text-left">
                  <th className="p-2">Proyecto</th>
                  <th className="p-2">Ubicacion</th>
                  <th className="p-2">Estado</th>
                  <th className="p-2">Unidades</th>
                  <th className="p-2">Disponibles</th>
                  <th className="p-2">Leads</th>
                  <th className="p-2">Reservas activas</th>
                  <th className="p-2">Precio desde</th>
                </tr>
              </thead>
              <tbody>
                {projects.map((project) => (
                  <tr key={project.id} className="border-b">
                    <td className="p-2 font-medium">{project.nombre}</td>
                    <td className="p-2">{project.ubicacion ?? "-"}</td>
                    <td className="p-2">
                      <Badge variant="outline">{project.estado}</Badge>
                    </td>
                    <td className="p-2">{project.unidades}</td>
                    <td className="p-2">{project.unidadesDisponibles}</td>
                    <td className="p-2">{project.leads}</td>
                    <td className="p-2">{project.reservasActivas}</td>
                    <td className="p-2">{formatUsd(project.precioDesde)}</td>
                  </tr>
                ))}
                {projects.length === 0 ? (
                  <tr>
                    <td className="p-4 text-muted-foreground" colSpan={8}>
                      No hay proyectos cargados.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function SummaryCard({
  icon: Icon,
  label,
  value,
}: {
  icon: ComponentType<{ className?: string }>;
  label: string;
  value: number;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Icon className="h-5 w-5 text-muted-foreground" />
          {label}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-3xl font-bold">{value}</p>
      </CardContent>
    </Card>
  );
}

function DashboardSkeleton() {
  return (
    <div className="container mx-auto flex flex-col gap-6 px-4 py-8">
      <Skeleton className="h-10 w-64" />
      <div className="grid gap-4 md:grid-cols-3">
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
      </div>
      <Skeleton className="h-96" />
    </div>
  );
}
