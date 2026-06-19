"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Pencil } from "lucide-react";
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
import { Skeleton } from "@/components/ui/skeleton";
import { useSession } from "@/lib/auth-client";
import {
  AuthRequiredCard,
  emptyLeadForm,
  fullLeadName,
  leadRequestBody,
  LeadFormFields,
  PageSkeleton,
  type Lead,
  type LeadFormState,
  type ProyectoResumen,
} from "../_components/crm-shared";

const emptySubscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

export default function LeadsPage() {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    clientSnapshot,
    serverSnapshot
  );

  if (!mounted) {
    return <PageSkeleton />;
  }

  return <LeadsContent />;
}

function LeadsContent() {
  const { data: session, isPending } = useSession();
  const [projects, setProjects] = useState<ProyectoResumen[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [selectedSlug, setSelectedSlug] = useState("");
  const [newLead, setNewLead] = useState<LeadFormState>(emptyLeadForm);
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [editingLeadForm, setEditingLeadForm] =
    useState<LeadFormState>(emptyLeadForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [projectsResponse, leadsResponse] = await Promise.all([
        fetch("/api/proyectos", { cache: "no-store" }),
        fetch("/api/leads", { cache: "no-store" }),
      ]);

      if (!projectsResponse.ok || !leadsResponse.ok) {
        throw new Error("No se pudieron cargar los leads.");
      }

      const projectsData = (await projectsResponse.json()) as {
        proyectos: ProyectoResumen[];
      };
      const leadsData = (await leadsResponse.json()) as { leads: Lead[] };
      setProjects(projectsData.proyectos);
      setLeads(leadsData.leads);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error cargando leads.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!session) {
      return;
    }

    const timer = window.setTimeout(() => {
      void loadData();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [session]);

  const createLead = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!selectedSlug) {
      setError("Selecciona un proyecto para crear el lead.");
      return;
    }

    setSaving("new-lead");
    setError(null);
    try {
      const response = await fetch(`/api/proyectos/${selectedSlug}/leads`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(leadRequestBody(newLead)),
      });

      if (!response.ok) {
        throw new Error("No se pudo crear el lead.");
      }

      setNewLead(emptyLeadForm);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error creando lead.");
    } finally {
      setSaving(null);
    }
  };

  const startEditingLead = (lead: Lead) => {
    setEditingLead(lead);
    setEditingLeadForm({
      nombre: lead.nombre,
      apellido: lead.apellido ?? "",
      email: lead.email ?? "",
      telefono: lead.telefono ?? "",
      dni: lead.dni ?? "",
      fechaNacimiento: lead.fechaNacimiento ?? "",
      cuit: lead.cuit ?? "",
      domicilio: lead.domicilio ?? "",
    });
  };

  const updateLead = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!editingLead?.proyectoSlug) {
      return;
    }

    setSaving(editingLead.id);
    setError(null);
    try {
      const response = await fetch(
        `/api/proyectos/${editingLead.proyectoSlug}/leads/${editingLead.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(leadRequestBody(editingLeadForm)),
        }
      );

      if (!response.ok) {
        throw new Error("No se pudo editar el lead.");
      }

      setEditingLead(null);
      setEditingLeadForm(emptyLeadForm);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error editando lead.");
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
        <h1 className="text-3xl font-bold tracking-tight">Leads</h1>
        <p className="text-sm text-muted-foreground">
          Lista global de leads de todos los proyectos.
        </p>
      </header>

      {error ? (
        <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Crear lead</CardTitle>
          <CardDescription>
            Selecciona el proyecto antes de cargar los datos.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="grid gap-3 md:grid-cols-3 xl:grid-cols-5" onSubmit={createLead}>
            <div className="grid gap-2">
              <label className="text-sm font-medium" htmlFor="lead-project">
                Proyecto *
              </label>
              <select
                id="lead-project"
                required
                className="h-10 rounded-md border bg-background px-3 text-sm"
                value={selectedSlug}
                onChange={(event) => setSelectedSlug(event.target.value)}
              >
                <option value="">Seleccionar proyecto</option>
                {projects.map((project) => (
                  <option key={project.id} value={project.slug}>
                    {project.nombre}
                  </option>
                ))}
              </select>
            </div>
            <LeadFormFields form={newLead} onChange={setNewLead} />
            <div className="flex items-end">
              <Button
                type="submit"
                className="w-full"
                disabled={saving === "new-lead"}
              >
                Crear
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Todos los leads</CardTitle>
          <CardDescription>Incluye el proyecto asociado.</CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {loading ? (
            <Skeleton className="h-72" />
          ) : (
            <table className="w-full min-w-[1080px] border-collapse text-sm">
              <thead>
                <tr className="border-b text-left">
                  <th className="p-2">Proyecto</th>
                  <th className="p-2">Nombre</th>
                  <th className="p-2">Email</th>
                  <th className="p-2">Telefono</th>
                  <th className="p-2">DNI</th>
                  <th className="p-2">Nacimiento</th>
                  <th className="p-2">CUIT</th>
                  <th className="p-2">Domicilio</th>
                  <th className="p-2">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {leads.map((lead) => (
                  <tr key={lead.id} className="border-b align-top">
                    <td className="p-2">{lead.proyectoNombre ?? "-"}</td>
                    <td className="p-2 font-medium">{fullLeadName(lead)}</td>
                    <td className="p-2">{lead.email ?? "-"}</td>
                    <td className="p-2">{lead.telefono ?? "-"}</td>
                    <td className="p-2">{lead.dni ?? "-"}</td>
                    <td className="p-2">{lead.fechaNacimiento ?? "-"}</td>
                    <td className="p-2">{lead.cuit ?? "-"}</td>
                    <td className="p-2">{lead.domicilio ?? "-"}</td>
                    <td className="p-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => startEditingLead(lead)}
                      >
                        <Pencil data-icon="inline-start" />
                        Editar
                      </Button>
                    </td>
                  </tr>
                ))}
                {leads.length === 0 ? (
                  <tr>
                    <td className="p-4 text-muted-foreground" colSpan={9}>
                      No hay leads cargados.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(editingLead)}
        onOpenChange={(open) => {
          if (!open) {
            setEditingLead(null);
            setEditingLeadForm(emptyLeadForm);
          }
        }}
      >
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Editar lead</DialogTitle>
            <DialogDescription>
              Actualiza los datos del lead seleccionado.
            </DialogDescription>
          </DialogHeader>
          <form className="grid gap-4" onSubmit={updateLead}>
            <div className="grid gap-3 md:grid-cols-2">
              <LeadFormFields form={editingLeadForm} onChange={setEditingLeadForm} />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingLead(null)}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={saving === editingLead?.id}>
                Guardar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
