"use client";

import * as React from "react";
import { Lock } from "lucide-react";
import { UserProfile } from "@/components/auth/user-profile";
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

export type ProyectoResumen = {
  id: string;
  nombre: string;
  slug: string;
  ubicacion: string | null;
  estado: string;
  unidades: number;
  unidadesDisponibles: number;
  leads: number;
  reservasActivas: number;
  precioDesde: string | null;
};

export type Proyecto = {
  id: string;
  nombre: string;
  slug: string;
  ubicacion: string | null;
  estado: string;
};

export type Departamento = {
  id: string;
  proyectoId: string;
  piso: string;
  unidad: string;
  tipoUnidad: "departamento" | "cochera" | "baulera";
  tipologia: string | null;
  ambientes: string | null;
  superficieCubiertaM2: string | null;
  superficieSemicubiertaM2: string | null;
  superficieTotalM2: string | null;
  orientacion: string | null;
  estado: "disponible" | "reservado" | "vendido" | "bloqueado" | "no_disponible";
  precioLista: string | null;
  valorM2: string | null;
  anticipo: string | null;
  saldo: string | null;
  cuotas: number | null;
};

export type Lead = {
  id: string;
  proyectoId: string;
  proyectoNombre?: string;
  proyectoSlug?: string;
  nombre: string;
  apellido: string | null;
  telefono: string | null;
  email: string | null;
  dni: string | null;
  fechaNacimiento: string | null;
  cuit: string | null;
  domicilio: string | null;
};

export type Reserva = {
  id: string;
  proyectoId: string;
  departamentoId: string;
  leadId: string;
  estado: "activa" | "realizada" | "cancelada" | "vencida";
  formaPago: string | null;
  montoReserva: string | null;
  precioAcordado: string | null;
  modalidadContrato: "usd_fijo" | "pesos_cac" | "requiere_revision" | null;
  cantidadCuotas: number | null;
  cuotaMensual: string | null;
  saldoFinanciado: string | null;
  fechaReserva: string | null;
  fechaFirma: string | null;
  tipoCambioBna: string | null;
  notas: string | null;
  leadNombre: string | null;
  leadEmail: string | null;
  leadTelefono: string | null;
};

export type ProjectPayload = {
  proyecto: Proyecto;
  stats: {
    unidades: number;
    disponibles: number;
    noDisponibles: number;
    reservadas: number;
    vendidas: number;
  };
  departamentos: Departamento[];
  leads: Lead[];
  reservas: Reserva[];
};

export type LeadFormState = {
  nombre: string;
  apellido: string;
  email: string;
  telefono: string;
  dni: string;
  fechaNacimiento: string;
  cuit: string;
  domicilio: string;
};

export const emptyLeadForm: LeadFormState = {
  nombre: "",
  apellido: "",
  email: "",
  telefono: "",
  dni: "",
  fechaNacimiento: "",
  cuit: "",
  domicilio: "",
};

export function leadRequestBody(form: LeadFormState) {
  return {
    nombre: form.nombre,
    apellido: form.apellido,
    email: form.email,
    ...(form.telefono.trim() && { telefono: form.telefono }),
    ...(form.dni.trim() && { dni: form.dni }),
    ...(form.fechaNacimiento && { fechaNacimiento: form.fechaNacimiento }),
    ...(form.cuit.trim() && { cuit: form.cuit }),
    ...(form.domicilio.trim() && { domicilio: form.domicilio }),
  };
}

export const unitStatuses = [
  "disponible",
  "no_disponible",
  "reservado",
  "vendido",
  "bloqueado",
] as const;

export const reservationStatuses = [
  "activa",
  "realizada",
  "cancelada",
  "vencida",
] as const;

export function fullLeadName(lead: Pick<Lead, "nombre" | "apellido">) {
  return [lead.nombre, lead.apellido].filter(Boolean).join(" ");
}

export function formatUsd(value: string | null) {
  return value ? `USD ${Number(value).toLocaleString("en-US")}` : "-";
}

export function AuthRequiredCard() {
  return (
    <div className="container mx-auto px-4 py-12">
      <Card className="mx-auto max-w-3xl">
        <CardHeader className="items-center text-center">
          <Lock className="h-12 w-12 text-muted-foreground" />
          <CardTitle>Acceso al CRM</CardTitle>
          <CardDescription>
            Inicia sesion para administrar proyectos, leads, unidades y reservas.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex justify-center">
          <UserProfile />
        </CardContent>
      </Card>
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="container mx-auto flex flex-col gap-6 px-4 py-8">
      <Skeleton className="h-10 w-64" />
      <Skeleton className="h-20" />
      <Skeleton className="h-96" />
    </div>
  );
}

export function ProjectSelector({
  projects,
  selectedSlug,
  loading,
  onChange,
}: {
  projects: ProyectoResumen[];
  selectedSlug: string;
  loading: boolean;
  onChange: (slug: string) => void;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Proyecto</CardTitle>
        <CardDescription>Selecciona un proyecto para cargar la informacion.</CardDescription>
      </CardHeader>
      <CardContent>
        <select
          className="h-10 w-full rounded-md border bg-background px-3 text-sm"
          value={selectedSlug}
          disabled={loading}
          onChange={(event) => onChange(event.target.value)}
        >
          <option value="">Seleccionar proyecto</option>
          {projects.map((project) => (
            <option key={project.id} value={project.slug}>
              {project.nombre}
            </option>
          ))}
        </select>
      </CardContent>
    </Card>
  );
}

export function LeadFormFields({
  form,
  onChange,
}: {
  form: LeadFormState;
  onChange: React.Dispatch<React.SetStateAction<LeadFormState>>;
}) {
  return (
    <>
      <Field label="Nombre" required>
        <Input
          required
          value={form.nombre}
          onChange={(event) =>
            onChange((current) => ({ ...current, nombre: event.target.value }))
          }
        />
      </Field>
      <Field label="Apellido" required>
        <Input
          required
          value={form.apellido}
          onChange={(event) =>
            onChange((current) => ({ ...current, apellido: event.target.value }))
          }
        />
      </Field>
      <Field label="Email" required>
        <Input
          required
          type="email"
          value={form.email}
          onChange={(event) =>
            onChange((current) => ({ ...current, email: event.target.value }))
          }
        />
      </Field>
      <Field label="Telefono">
        <Input
          value={form.telefono}
          onChange={(event) =>
            onChange((current) => ({ ...current, telefono: event.target.value }))
          }
        />
      </Field>
      <Field label="DNI">
        <Input
          value={form.dni}
          onChange={(event) =>
            onChange((current) => ({ ...current, dni: event.target.value }))
          }
        />
      </Field>
      <Field label="Fecha de nacimiento">
        <Input
          type="date"
          value={form.fechaNacimiento}
          onChange={(event) =>
            onChange((current) => ({
              ...current,
              fechaNacimiento: event.target.value,
            }))
          }
        />
      </Field>
      <Field label="CUIT">
        <Input
          value={form.cuit}
          onChange={(event) =>
            onChange((current) => ({ ...current, cuit: event.target.value }))
          }
        />
      </Field>
      <Field label="Domicilio">
        <Input
          value={form.domicilio}
          onChange={(event) =>
            onChange((current) => ({ ...current, domicilio: event.target.value }))
          }
        />
      </Field>
    </>
  );
}

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-2">
      <Label>
        {label}
        {required ? <span className="text-destructive">*</span> : null}
      </Label>
      {children}
    </div>
  );
}
