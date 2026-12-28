"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Building, FileText, MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import { AvisoError, Cargando } from "@/components/avisos";
import { FONDO_NIVEL } from "@/components/casilla";
import { Estadisticas } from "@/components/estadisticas";
import { FormularioOficina } from "@/components/formulario-oficina";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api, ES_DEMO } from "@/lib/api";
import { mensajeDe } from "@/lib/api/error";
import type { DatosOficina, Oficina } from "@/lib/tipos";
import { cn } from "@/lib/utils";

export function Panel() {
  const [oficinas, setOficinas] = useState<Oficina[] | null>(null);
  const [error, setError] = useState("");
  const [editada, setEditada] = useState<Oficina | "nueva" | null>(null);

  useEffect(() => {
    api.listar().then(setOficinas, (e) => setError(mensajeDe(e)));
  }, []);

  const guardar = async (datos: DatosOficina) => {
    if (editada === "nueva") {
      const nueva = await api.crear(datos);
      setOficinas((lista) => [...(lista ?? []), nueva]);
    } else if (editada) {
      const cambiada = await api.cambiar(editada.id, datos);
      setOficinas((lista) => (lista ?? []).map((o) => (o.id === cambiada.id ? cambiada : o)));
    }
    setEditada(null);
  };

  const eliminar = async (id: string) => {
    try {
      await api.eliminar(id);
      setOficinas((lista) => (lista ?? []).filter((o) => o.id !== id));
    } catch (e) {
      setError(mensajeDe(e));
    }
  };

  return (
    <main className="hoja py-8">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold">Sistema de Seguridad Perimetral</h1>
        <Button onClick={() => setEditada("nueva")}>
          <Plus aria-hidden /> Nueva Oficina
        </Button>
      </header>

      <AvisoError mensaje={error} alCerrar={() => setError("")} />
      {editada && (
        <FormularioOficina
          oficina={editada === "nueva" ? null : editada}
          alGuardar={guardar}
          alCerrar={() => setEditada(null)}
        />
      )}

      {!oficinas ? (
        !error && <Cargando texto="Cargando las oficinas…" />
      ) : (
        <Tabs defaultValue="oficinas">
          <TabsList className="mb-4">
            <TabsTrigger value="oficinas">Oficinas</TabsTrigger>
            <TabsTrigger value="estadisticas">Estadísticas</TabsTrigger>
          </TabsList>
          <TabsContent value="oficinas">
            {oficinas.length === 0 ? (
              <p className="py-12 text-center text-muted-foreground">
                No hay oficinas registradas. Cree una nueva oficina para comenzar.
              </p>
            ) : (
              <ul className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {oficinas.map((oficina) => (
                  <li key={oficina.id}>
                    <TarjetaOficina
                      oficina={oficina}
                      alEditar={() => setEditada(oficina)}
                      alEliminar={() => eliminar(oficina.id)}
                    />
                  </li>
                ))}
              </ul>
            )}
          </TabsContent>
          <TabsContent value="estadisticas">
            <Estadisticas oficinas={oficinas} />
          </TabsContent>
        </Tabs>
      )}
      {ES_DEMO && (
        <p className="mt-10 border-t pt-4 text-sm text-muted-foreground">
          Demostración: las oficinas son inventadas y sus alrededores, reales. Lo que cambie queda solo en este navegador.
        </p>
      )}
    </main>
  );
}

function TarjetaOficina({ oficina, alEditar, alEliminar }: {
  oficina: Oficina;
  alEditar: () => void;
  alEliminar: () => void;
}) {
  const { evaluacion } = oficina;
  const lugar = [oficina.direccion, oficina.ciudad].filter(Boolean).join(", ");
  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="flex-row items-start justify-between gap-2 space-y-0">
        <div className="min-w-0">
          <CardTitle className="flex items-center gap-2 text-xl">
            <Building className="h-5 w-5 shrink-0" aria-hidden />
            <h2 className="break-words">{oficina.nombre}</h2>
          </CardTitle>
          <CardDescription className="mt-1.5">{lugar || "Sin dirección"}</CardDescription>
        </div>
        <Button variant="ghost" size="icon" className="-mr-3 -mt-3" onClick={alEditar} aria-label={`Editar ${oficina.nombre}`}>
          <Pencil />
        </Button>
      </CardHeader>
      <CardContent className="grow space-y-2 text-sm">
        <p><span className="font-medium">Departamento:</span> {oficina.departamento || "—"}</p>
        <p><span className="font-medium">Zona:</span> {oficina.zona || "—"}</p>
        <p><span className="font-medium">Aforo:</span> {oficina.aforo} personas</p>
        {evaluacion ? (
          <dl className="grid grid-cols-2 gap-2 pt-2">
            {([["Riesgo total", evaluacion.total], ["Riesgo residual", evaluacion.residual]] as const).map(([rotulo, riesgo]) => (
              <div key={rotulo} className={cn("rounded px-3 py-2", FONDO_NIVEL[riesgo.nivel])}>
                <dt className="text-xs">{rotulo}</dt>
                <dd className="text-base font-bold">{riesgo.nivel}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="mt-2 rounded bg-muted px-3 py-3 text-muted-foreground">
            Sin evaluar: {oficina.lat === null ? "falta ubicarla en el mapa." : "falta cargar los lugares cercanos."}
          </p>
        )}
      </CardContent>
      <CardFooter className="justify-between gap-2">
        <Button asChild variant="outline">
          <Link href={`/mapa/?id=${oficina.id}`}><MapPin aria-hidden /> Mapa</Link>
        </Button>
        {evaluacion && (
          <Button asChild variant="outline">
            <Link href={`/informe/?id=${oficina.id}`}><FileText aria-hidden /> Informe</Link>
          </Button>
        )}
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="ghost" size="icon" aria-label={`Eliminar ${oficina.nombre}`}>
              <Trash2 className="text-alto" />
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>¿Eliminar {oficina.nombre}?</AlertDialogTitle>
              <AlertDialogDescription>
                Se borran sus datos, sus puntos del mapa y su informe. No se puede deshacer.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction className={buttonVariants({ variant: "destructive" })} onClick={alEliminar}>
                Eliminar
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardFooter>
    </Card>
  );
}
