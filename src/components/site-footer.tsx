import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="border-t border-border/60 bg-background py-8 text-sm text-muted-foreground sm:py-10">
      <div className="mx-auto flex max-w-[1880px] flex-col gap-5 px-5 sm:flex-row sm:items-center sm:justify-between sm:px-7 lg:px-8">
        <p>Propio by Cseh CRM inmobiliario.</p>
        <div className="flex flex-wrap gap-5 sm:gap-8">
          <Link
            href="/dashboard/unidades"
            className="text-foreground underline-offset-4 hover:text-muted-foreground hover:underline"
          >
            Unidades
          </Link>
          <Link
            href="/dashboard/reservas"
            className="text-foreground underline-offset-4 hover:text-muted-foreground hover:underline"
          >
            Reservas
          </Link>
          <Link
            href="/dashboard/leads"
            className="text-foreground underline-offset-4 hover:text-muted-foreground hover:underline"
          >
            Leads
          </Link>
        </div>
      </div>
    </footer>
  );
}
