"use client";

import { Suspense } from "react";
import { ConOficina } from "@/components/con-oficina";
import { MapaPerimetral } from "@/components/mapa-perimetral";

export default function Pagina() {
  return (
    <Suspense>
      <ConOficina pantalla={MapaPerimetral} />
    </Suspense>
  );
}
