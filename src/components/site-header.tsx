import Image from "next/image";
import Link from "next/link";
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
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:border focus:bg-background focus:px-4 focus:py-2 focus:text-foreground"
      >
        Saltar al contenido
      </a>
      <header className="border-b border-border/60 bg-background" role="banner">
        <nav
          className="mx-auto grid max-w-[1880px] grid-cols-[auto_1fr_auto] items-start gap-6 px-5 py-5 sm:px-7 lg:px-8"
          aria-label="Navegacion principal"
        >
          <Link
            href="/"
            className="flex w-fit text-foreground transition-opacity hover:opacity-75"
            aria-label="Propio by Cseh - inicio"
          >
            <Image
              src="/brand/propio-by-cseh.svg"
              alt="Propio by Cseh"
              width={290}
              height={129}
              priority
              className="h-auto w-32 dark:invert sm:w-40 lg:w-48"
            />
          </Link>

          <div className="hidden items-start justify-center gap-12 pt-1 md:flex lg:gap-24 xl:gap-36">
            {visibleNavItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="text-base font-medium text-foreground underline-offset-4 transition-colors hover:text-muted-foreground hover:underline"
              >
                {item.label}
              </Link>
            ))}
          </div>

          <div
            className="flex items-start justify-end gap-2"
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
