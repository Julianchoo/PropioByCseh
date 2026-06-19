import Link from "next/link";
import { Building2 } from "lucide-react";
import { UserProfile } from "@/components/auth/user-profile";
import { ModeToggle } from "@/components/ui/mode-toggle";
import { getAuthenticatedUser } from "@/lib/api-auth";

const navItems = [
  { href: "/", label: "Landing" },
  { href: "/dashboard", label: "Dashboard" },
  { href: "/dashboard/unidades", label: "Unidades" },
  { href: "/dashboard/reservas", label: "Reservas" },
  { href: "/dashboard/leads", label: "Leads" },
];

export async function SiteHeader() {
  const user = await getAuthenticatedUser();
  const visibleNavItems =
    user?.role === "admin"
      ? [...navItems, { href: "/dashboard/usuarios", label: "Usuarios" }]
      : navItems;

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:px-4 focus:py-2 focus:bg-background focus:text-foreground focus:border focus:rounded-md"
      >
        Saltar al contenido
      </a>
      <header className="border-b bg-background" role="banner">
        <nav
          className="container mx-auto flex items-center justify-between gap-4 px-3 py-3 sm:px-4 sm:py-4"
          aria-label="Navegacion principal"
        >
          <Link
            href="/"
            className="flex min-w-0 items-center gap-2 text-primary transition-colors hover:text-primary/80"
            aria-label="Propio by Cseh - inicio"
          >
            <span
              className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground"
              aria-hidden="true"
            >
              <Building2 className="h-5 w-5" />
            </span>
            <span className="truncate text-lg font-bold sm:text-xl">
              Propio by Cseh
            </span>
          </Link>

          <div className="hidden items-center gap-1 md:flex">
            {visibleNavItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
              >
                {item.label}
              </Link>
            ))}
          </div>

          <div
            className="flex items-center gap-2"
            role="group"
            aria-label="Acciones de usuario"
          >
            <UserProfile />
            <ModeToggle />
          </div>
        </nav>
      </header>
    </>
  );
}
