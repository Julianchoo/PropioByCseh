import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="border-t py-4 text-sm text-muted-foreground sm:py-6">
      <div className="container mx-auto flex flex-col gap-3 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <p>Propio by Cseh CRM inmobiliario.</p>
        <div className="flex flex-wrap gap-4">
          <Link href="/dashboard/unidades" className="hover:text-foreground">
            Unidades
          </Link>
          <Link href="/dashboard/reservas" className="hover:text-foreground">
            Reservas
          </Link>
          <Link href="/dashboard/leads" className="hover:text-foreground">
            Leads
          </Link>
        </div>
      </div>
    </footer>
  );
}
