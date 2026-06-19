"use client";

import {
  useEffect,
  useState,
  useSyncExternalStore,
  type Dispatch,
  type FormEvent,
  type ReactNode,
  type SetStateAction,
} from "react";
import { Copy, KeyRound, Pencil, Plus, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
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
import { AuthRequiredCard, PageSkeleton } from "../_components/crm-shared";

const emptySubscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

const roles = ["admin", "comercial"] as const;

type UserRole = (typeof roles)[number];

type Usuario = {
  id: string;
  name: string | null;
  email: string;
  role: UserRole;
  mustChangePassword: boolean;
};

type UsuarioForm = {
  name: string;
  email: string;
  password: string;
  role: UserRole;
};

const emptyCreateForm: UsuarioForm = {
  name: "",
  email: "",
  password: "",
  role: "comercial",
};

type EditForm = Omit<UsuarioForm, "password">;

const emptyEditForm: EditForm = {
  name: "",
  email: "",
  role: "comercial",
};

export default function UsuariosPage() {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    clientSnapshot,
    serverSnapshot
  );

  if (!mounted) {
    return <PageSkeleton />;
  }

  return <UsuariosContent />;
}

function UsuariosContent() {
  const { data: session, isPending } = useSession();
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [createForm, setCreateForm] = useState<UsuarioForm>(emptyCreateForm);
  const [editingUser, setEditingUser] = useState<Usuario | null>(null);
  const [editForm, setEditForm] = useState<EditForm>(emptyEditForm);
  const [createOpen, setCreateOpen] = useState(false);
  const [temporaryPassword, setTemporaryPassword] = useState<{
    email: string;
    password: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadUsers = async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/usuarios", { cache: "no-store" });

      if (!response.ok) {
        throw new Error("No se pudieron cargar los usuarios.");
      }

      const data = (await response.json()) as { usuarios?: Usuario[] };
      setUsuarios(data.usuarios ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error cargando usuarios.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!session) {
      return;
    }

    const timer = window.setTimeout(() => {
      void loadUsers();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [session]);

  const createUser = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setSaving("new-user");
    setError(null);

    try {
      const response = await fetch("/api/usuarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(createForm),
      });

      if (!response.ok) {
        throw new Error("No se pudo crear el usuario.");
      }

      setCreateOpen(false);
      setCreateForm(emptyCreateForm);
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error creando usuario.");
    } finally {
      setSaving(null);
    }
  };

  const startEditingUser = (usuario: Usuario) => {
    setEditingUser(usuario);
    setEditForm({
      name: usuario.name ?? "",
      email: usuario.email,
      role: usuario.role,
    });
  };

  const updateUser = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!editingUser) {
      return;
    }

    setSaving(editingUser.id);
    setError(null);

    try {
      const response = await fetch(`/api/usuarios/${editingUser.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editForm),
      });

      if (!response.ok) {
        throw new Error("No se pudo editar el usuario.");
      }

      setEditingUser(null);
      setEditForm(emptyEditForm);
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error editando usuario.");
    } finally {
      setSaving(null);
    }
  };

  const resetPassword = async (usuario: Usuario) => {
    setSaving(`reset-${usuario.id}`);
    setError(null);
    setTemporaryPassword(null);

    try {
      const response = await fetch(
        `/api/usuarios/${usuario.id}/blanquear-password`,
        { method: "POST" }
      );

      if (!response.ok) {
        throw new Error("No se pudo blanquear la password.");
      }

      const data = (await response.json()) as {
        temporaryPassword?: string;
        tempPassword?: string;
        passwordTemporal?: string;
        claveTemporal?: string;
      };
      const password =
        data.temporaryPassword ??
        data.tempPassword ??
        data.passwordTemporal ??
        data.claveTemporal;

      if (!password) {
        throw new Error("La API no devolvio una clave temporal.");
      }

      setTemporaryPassword({ email: usuario.email, password });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error blanqueando password."
      );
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
          <h1 className="text-3xl font-bold tracking-tight">Usuarios</h1>
          <p className="text-sm text-muted-foreground">
            Alta, edicion y blanqueo de password para usuarios internos.
          </p>
        </div>
        <Button type="button" onClick={() => setCreateOpen(true)}>
          <Plus data-icon="inline-start" />
          Nuevo usuario
        </Button>
      </header>

      {error ? (
        <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </div>
      ) : null}

      {temporaryPassword ? (
        <Card className="border-primary/30 bg-primary/5">
          <CardHeader>
            <CardTitle>Clave temporal generada</CardTitle>
            <CardDescription>
              Copiala ahora. Al cerrar este aviso no se vuelve a mostrar.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="min-w-0">
              <p className="text-sm text-muted-foreground">
                {temporaryPassword.email}
              </p>
              <code className="block overflow-x-auto rounded-md border bg-background p-3 font-mono text-sm">
                {temporaryPassword.password}
              </code>
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  void navigator.clipboard.writeText(temporaryPassword.password)
                }
              >
                <Copy data-icon="inline-start" />
                Copiar
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setTemporaryPassword(null)}
              >
                Cerrar
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <CardTitle>Lista de usuarios</CardTitle>
              <CardDescription>
                Usuarios habilitados para operar el CRM.
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loading}
              onClick={() => void loadUsers()}
            >
              <RefreshCw data-icon="inline-start" />
              Actualizar
            </Button>
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {loading ? (
            <Skeleton className="h-72" />
          ) : (
            <table className="w-full min-w-[760px] border-collapse text-sm">
              <thead>
                <tr className="border-b text-left">
                  <th className="p-2">Nombre</th>
                  <th className="p-2">Email</th>
                  <th className="p-2">Rol</th>
                  <th className="p-2">Clave</th>
                  <th className="p-2">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {usuarios.map((usuario) => (
                  <tr key={usuario.id} className="border-b align-top">
                    <td className="p-2 font-medium">{usuario.name ?? "-"}</td>
                    <td className="p-2">{usuario.email}</td>
                    <td className="p-2">
                      <Badge
                        variant={usuario.role === "admin" ? "default" : "secondary"}
                      >
                        {usuario.role}
                      </Badge>
                    </td>
                    <td className="p-2">
                      <Badge
                        variant={
                          usuario.mustChangePassword ? "destructive" : "outline"
                        }
                      >
                        {usuario.mustChangePassword ? "Debe cambiar" : "OK"}
                      </Badge>
                    </td>
                    <td className="p-2">
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => startEditingUser(usuario)}
                        >
                          <Pencil data-icon="inline-start" />
                          Editar
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          disabled={saving === `reset-${usuario.id}`}
                          onClick={() => void resetPassword(usuario)}
                        >
                          <KeyRound data-icon="inline-start" />
                          Blanquear
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
                {usuarios.length === 0 ? (
                  <tr>
                    <td className="p-4 text-muted-foreground" colSpan={5}>
                      No hay usuarios cargados.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Nuevo usuario</DialogTitle>
            <DialogDescription>
              Carga los datos de acceso iniciales.
            </DialogDescription>
          </DialogHeader>
          <form className="grid gap-4" onSubmit={createUser}>
            <div className="grid gap-3 md:grid-cols-2">
              <UserFields form={createForm} onChange={setCreateForm} />
              <Field label="Password" required>
                <Input
                  required
                  type="password"
                  value={createForm.password}
                  onChange={(event) =>
                    setCreateForm((current) => ({
                      ...current,
                      password: event.target.value,
                    }))
                  }
                />
              </Field>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={saving === "new-user"}>
                Crear usuario
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(editingUser)}
        onOpenChange={(open) => {
          if (!open) {
            setEditingUser(null);
            setEditForm(emptyEditForm);
          }
        }}
      >
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Editar usuario</DialogTitle>
            <DialogDescription>
              Actualiza nombre, email y rol del usuario seleccionado.
            </DialogDescription>
          </DialogHeader>
          <form className="grid gap-4" onSubmit={updateUser}>
            <div className="grid gap-3 md:grid-cols-2">
              <UserFields form={editForm} onChange={setEditForm} />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingUser(null)}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={saving === editingUser?.id}>
                Guardar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function UserFields<TForm extends EditForm>({
  form,
  onChange,
}: {
  form: TForm;
  onChange: Dispatch<SetStateAction<TForm>>;
}) {
  return (
    <>
      <Field label="Nombre" required>
        <Input
          required
          value={form.name}
          onChange={(event) =>
            onChange((current) => ({ ...current, name: event.target.value }))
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
      <Field label="Rol" required>
        <select
          required
          className="h-10 rounded-md border bg-background px-3 text-sm"
          value={form.role}
          onChange={(event) =>
            onChange((current) => ({
              ...current,
              role: event.target.value as UserRole,
            }))
          }
        >
          {roles.map((role) => (
            <option key={role} value={role}>
              {role}
            </option>
          ))}
        </select>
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
  children: ReactNode;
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
