import Link from "next/link";
import {
  ArrowRight,
  Building2,
  FileText,
  HomeIcon,
  LineChart,
  MapPin,
  MessageSquare,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";

const landingCapabilities = [
  {
    icon: Building2,
    title: "Proyectos",
    text: "Cada edificio mantiene su landing publica, configuracion comercial y reglas operativas.",
  },
  {
    icon: HomeIcon,
    title: "Unidades",
    text: "Inventario por proyecto con filtros de piso, unidad, tipologia, superficie, precio y estado.",
  },
  {
    icon: MessageSquare,
    title: "Leads",
    text: "Los formularios publicos crean consultas asociadas al proyecto correcto.",
  },
  {
    icon: FileText,
    title: "Documentos",
    text: "Boleto, recibo y exportaciones preparados para tomar datos del proyecto, lead, unidad y reserva.",
  },
];

export default function Home() {
  return (
    <div className="bg-background text-foreground">
      <section className="border-b border-border/60">
        <div className="mx-auto grid max-w-[1880px] gap-16 px-5 py-14 sm:px-7 md:py-20 lg:grid-cols-[minmax(0,1fr)_440px] lg:items-start lg:px-8 lg:py-24">
          <div className="flex max-w-4xl flex-col gap-10">
            <div className="flex flex-wrap items-center gap-3">
              <Badge className="border-foreground bg-background px-3 py-1 text-sm font-normal text-foreground shadow-none" variant="outline">
                CRM multi-proyecto
              </Badge>
              <Badge className="border-border bg-secondary px-3 py-1 text-sm font-normal text-foreground shadow-none" variant="secondary">
                Landing publica por edificio
              </Badge>
            </div>
            <div className="flex flex-col gap-6">
              <h1 className="max-w-3xl text-5xl font-normal leading-none tracking-normal sm:text-6xl lg:text-7xl">
                Propio by Cseh
              </h1>
              <p className="max-w-2xl text-xl leading-8 text-foreground sm:text-2xl sm:leading-9">
                Superficie publica y CRM interno para administrar proyectos
                inmobiliarios, consultas, unidades, reservas, documentos y
                reportes sin mezclar datos entre edificios.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button asChild className="h-12 rounded-none px-6 text-base font-normal">
                <Link href="/dashboard">
                  Entrar al CRM
                  <ArrowRight data-icon="inline-end" />
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                className="h-12 rounded-none border-foreground px-6 text-base font-normal"
              >
                <Link href="#consulta">Ver formulario publico</Link>
              </Button>
            </div>
          </div>

          <Card id="consulta" className="rounded-none border-foreground shadow-none">
            <CardHeader className="gap-3 p-7">
              <CardTitle className="text-2xl font-normal">
                Consulta de proyecto
              </CardTitle>
              <CardDescription className="text-base leading-6 text-muted-foreground">
                Primer formulario publico para generar leads por proyecto.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-7 pt-0">
              <form className="flex flex-col gap-4">
                <Input
                  placeholder="Proyecto de interes"
                  aria-label="Proyecto"
                  className="rounded-none border-x-0 border-t-0 px-0 shadow-none focus-visible:ring-0"
                />
                <Input
                  placeholder="Nombre y apellido"
                  aria-label="Nombre"
                  className="rounded-none border-x-0 border-t-0 px-0 shadow-none focus-visible:ring-0"
                />
                <Input
                  placeholder="Email"
                  type="email"
                  aria-label="Email"
                  className="rounded-none border-x-0 border-t-0 px-0 shadow-none focus-visible:ring-0"
                />
                <Input
                  placeholder="Telefono"
                  aria-label="Telefono"
                  className="rounded-none border-x-0 border-t-0 px-0 shadow-none focus-visible:ring-0"
                />
                <Textarea
                  placeholder="Mensaje"
                  aria-label="Mensaje"
                  className="min-h-28 rounded-none border-x-0 border-t-0 px-0 shadow-none focus-visible:ring-0"
                />
                <Button type="button" disabled className="mt-2 h-12 rounded-none text-base font-normal">
                  Conectar formulario
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </section>

      <section id="operacion" className="mx-auto max-w-[1880px] px-5 py-16 sm:px-7 md:py-24 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-[340px_1fr]">
          <div className="flex flex-col gap-5">
            <Badge className="w-fit rounded-none border-foreground bg-background px-3 py-1 text-sm font-normal text-foreground" variant="outline">
              Superficies principales
            </Badge>
            <h2 className="text-3xl font-normal leading-tight">
              De la landing al documento de reserva.
            </h2>
            <p className="text-base leading-7 text-muted-foreground">
              La primera pantalla ya organiza el producto alrededor del proyecto
              activo: publicacion, captacion, inventario, reserva y salida
              documental.
            </p>
          </div>
          <div className="grid gap-px overflow-hidden border border-border bg-border md:grid-cols-2">
            {landingCapabilities.map((item) => (
              <Card key={item.title} className="rounded-none border-0 bg-background shadow-none">
                <CardHeader className="gap-5 p-7">
                  <CardTitle className="flex items-center gap-3 text-xl font-normal">
                    <item.icon className="h-5 w-5 text-foreground" />
                    {item.title}
                  </CardTitle>
                  <CardDescription className="text-base leading-7 text-muted-foreground">
                    {item.text}
                  </CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-border/60 bg-background">
        <div className="mx-auto grid max-w-[1880px] gap-8 px-5 py-16 sm:px-7 md:grid-cols-3 md:py-20 lg:px-8">
          <div className="flex flex-col gap-4">
            <MapPin className="h-5 w-5 text-foreground" />
            <h3 className="text-xl font-normal">Datos publicos</h3>
            <p className="text-base leading-7 text-muted-foreground">
              Nombre, ubicacion, descripcion, imagenes y estado comercial por
              proyecto.
            </p>
          </div>
          <Separator className="md:hidden" />
          <div className="flex flex-col gap-4">
            <LineChart className="h-5 w-5 text-foreground" />
            <h3 className="text-xl font-normal">Reportes filtrables</h3>
            <p className="text-base leading-7 text-muted-foreground">
              Reportes y exportaciones pensados para ejecutarse por proyecto o
              en vista consolidada.
            </p>
          </div>
          <Separator className="md:hidden" />
          <div className="flex flex-col gap-4">
            <FileText className="h-5 w-5 text-foreground" />
            <h3 className="text-xl font-normal">Templates por proyecto</h3>
            <p className="text-base leading-7 text-muted-foreground">
              Documentos DOCX preparados para plantillas seleccionables segun el
              edificio.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
