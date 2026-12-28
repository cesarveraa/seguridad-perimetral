import type { Metadata } from "next";
import "@fontsource-variable/archivo/wdth.css";
import "leaflet/dist/leaflet.css";
import "./globals.css";
import { Entorno } from "@/components/entorno";

export const metadata: Metadata = {
  title: "Seguridad Perimetral",
  description: "Evalúa el riesgo de una oficina según lo que hay a 200 metros a la redonda.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className="font-sans">
        <Entorno>{children}</Entorno>
      </body>
    </html>
  );
}
