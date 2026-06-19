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
    <div className="bg-background">
      <section className="border-b">
        <div className="container mx-auto grid gap-10 px-4 py-12 lg:grid-cols-[1fr_420px] lg:items-center">
          <div className="flex flex-col gap-6">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary">CRM multi-proyecto</Badge>
              <Badge variant="outline">Landing publica por edificio</Badge>
            </div>
            <div className="flex flex-col gap-4">
              <h1 className="max-w-3xl text-4xl font-bold tracking-tight sm:text-5xl">
                Propio by Cseh
              </h1>
              <p className="max-w-2xl text-lg leading-7 text-muted-foreground">
                Superficie publica y CRM interno para administrar proyectos
                inmobiliarios, consultas, unidades, reservas, documentos y
                reportes sin mezclar datos entre edificios.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button asChild>
                <Link href="/dashboard">
                  Entrar al CRM
                  <ArrowRight data-icon="inline-end" />
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="#consulta">Ver formulario publico</Link>
              </Button>
            </div>
          </div>

          <Card id="consulta">
            <CardHeader>
              <CardTitle>Consulta de proyecto</CardTitle>
              <CardDescription>
                Primer formulario publico para generar leads por proyecto.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form className="flex flex-col gap-4">
                <Input placeholder="Proyecto de interes" aria-label="Proyecto" />
                <Input placeholder="Nombre y apellido" aria-label="Nombre" />
                <Input placeholder="Email" type="email" aria-label="Email" />
                <Input placeholder="Telefono" aria-label="Telefono" />
                <Textarea
                  placeholder="Mensaje"
                  aria-label="Mensaje"
                  className="min-h-24"
                />
                <Button type="button" disabled>
                  Conectar formulario
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </section>

      <section id="operacion" className="container mx-auto px-4 py-12">
        <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
          <div className="flex flex-col gap-3">
            <Badge className="w-fit" variant="outline">
              Superficies principales
            </Badge>
            <h2 className="text-2xl font-semibold">
              De la landing al documento de reserva.
            </h2>
            <p className="text-sm leading-6 text-muted-foreground">
              La primera pantalla ya organiza el producto alrededor del proyecto
              activo: publicacion, captacion, inventario, reserva y salida
              documental.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {landingCapabilities.map((item) => (
              <Card key={item.title}>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <item.icon className="h-5 w-5 text-muted-foreground" />
                    {item.title}
                  </CardTitle>
                  <CardDescription>{item.text}</CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t bg-muted/30">
        <div className="container mx-auto grid gap-6 px-4 py-12 md:grid-cols-3">
          <div className="flex flex-col gap-2">
            <MapPin className="h-5 w-5 text-muted-foreground" />
            <h3 className="font-semibold">Datos publicos</h3>
            <p className="text-sm text-muted-foreground">
              Nombre, ubicacion, descripcion, imagenes y estado comercial por
              proyecto.
            </p>
          </div>
          <Separator className="md:hidden" />
          <div className="flex flex-col gap-2">
            <LineChart className="h-5 w-5 text-muted-foreground" />
            <h3 className="font-semibold">Reportes filtrables</h3>
            <p className="text-sm text-muted-foreground">
              Reportes y exportaciones pensados para ejecutarse por proyecto o
              en vista consolidada.
            </p>
          </div>
          <Separator className="md:hidden" />
          <div className="flex flex-col gap-2">
            <FileText className="h-5 w-5 text-muted-foreground" />
            <h3 className="font-semibold">Templates por proyecto</h3>
            <p className="text-sm text-muted-foreground">
              Documentos DOCX preparados para plantillas seleccionables segun el
              edificio.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
