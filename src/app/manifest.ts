import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Propio by Cseh",
    short_name: "Propio",
    description:
      "CRM inmobiliario para proyectos, unidades, leads, reservas, documentos y reportes.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#000000",
    icons: [
      {
        src: "/favicon.ico",
        sizes: "any",
        type: "image/x-icon",
      },
      {
        src: "/brand/propio-icon-300.png",
        sizes: "300x300",
        type: "image/png",
      },
    ],
  };
}
