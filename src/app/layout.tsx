import "./globals.css";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: {
    default: "Propio by Cseh",
    template: "%s | Propio by Cseh",
  },
  description:
    "CRM inmobiliario para administrar proyectos, unidades, leads, reservas, documentos y reportes de Propio by Cseh.",
  keywords: [
    "Propio by Cseh",
    "CRM inmobiliario",
    "proyectos inmobiliarios",
    "unidades",
    "reservas",
    "leads",
  ],
  authors: [{ name: "Propio by Cseh" }],
  creator: "Propio by Cseh",
  openGraph: {
    type: "website",
    locale: "es_AR",
    siteName: "Propio by Cseh",
    title: "Propio by Cseh",
    description:
      "CRM inmobiliario para proyectos, unidades, leads, reservas, documentos y reportes.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Propio by Cseh",
    description:
      "CRM inmobiliario para proyectos, unidades, leads, reservas, documentos y reportes.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

// JSON-LD structured data for SEO
const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "Propio by Cseh",
  description:
    "CRM inmobiliario para administrar proyectos, unidades, leads, reservas, documentos y reportes.",
  applicationCategory: "BusinessApplication",
  operatingSystem: "Any",
  author: {
    "@type": "Organization",
    name: "Propio by Cseh",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="min-h-screen flex flex-col antialiased">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <SiteHeader />
          <main id="main-content" className="flex-1">
            {children}
          </main>
          <SiteFooter />
          <Toaster richColors position="top-right" />
        </ThemeProvider>
      </body>
    </html>
  );
}
