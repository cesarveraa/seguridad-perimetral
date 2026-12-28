"use client";

import { Suspense } from "react";
import { ConOficina } from "@/components/con-oficina";
import { Informe } from "@/components/informe";

export default function Pagina() {
  return (
    <Suspense>
      <ConOficina pantalla={Informe} />
    </Suspense>
  );
}
