"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Cargando } from "@/components/avisos";
import { Button } from "@/components/ui/button";
import type { Oficina } from "@/lib/tipos";
import { useOficina } from "@/lib/usar-oficina";

export type PropsPantalla = Omit<ReturnType<typeof useOficina>, "oficina"> & { oficina: Oficina };

/** Busca la oficina de la dirección (?id=) y recién entonces muestra la pantalla. */
export function ConOficina({ pantalla: Pantalla }: { pantalla: React.ComponentType<PropsPantalla> }) {
  const id = useSearchParams().get("id") ?? "";
  const { oficina, ...resto } = useOficina(id);

  if (oficina) return <Pantalla oficina={oficina} {...resto} />;
  if (!resto.error) return <Cargando texto="Cargando la oficina…" />;
  return (
    <main className="hoja py-16 text-center">
      <p className="mb-4">{resto.error}</p>
      <Button asChild variant="outline">
        <Link href="/">Ver las oficinas</Link>
      </Button>
    </main>
  );
}
