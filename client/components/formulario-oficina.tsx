"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { mensajeDe } from "@/lib/api/error";
import type { DatosOficina, Oficina } from "@/lib/tipos";

const CAMPOS = [
  { nombre: "nombre", rotulo: "Nombre", required: true },
  { nombre: "direccion", rotulo: "Dirección" },
  { nombre: "departamento", rotulo: "Departamento" },
  { nombre: "ciudad", rotulo: "Ciudad" },
  { nombre: "zona", rotulo: "Zona" },
  { nombre: "aforo", rotulo: "Aforo", type: "number", min: 0, max: 100000, required: true },
  { nombre: "instalaciones", rotulo: "Instalaciones" },
] as const;

const LISTAS = [
  { nombre: "procesos", rotulo: "Procesos críticos" },
  { nombre: "servicios", rotulo: "Servicios y productos" },
] as const;

const enLineas = (texto: string) => texto.split("\n").map((linea) => linea.trim()).filter(Boolean);

export function FormularioOficina({ oficina, alGuardar, alCerrar }: {
  oficina: Oficina | null;
  alGuardar: (datos: DatosOficina) => Promise<void>;
  alCerrar: () => void;
}) {
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  const enviar = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formulario = new FormData(e.currentTarget);
    const texto = (nombre: string) => String(formulario.get(nombre) ?? "").trim();
    setGuardando(true);
    setError("");
    try {
      await alGuardar({
        nombre: texto("nombre"),
        direccion: texto("direccion"),
        departamento: texto("departamento"),
        ciudad: texto("ciudad"),
        zona: texto("zona"),
        aforo: Number(texto("aforo")),
        instalaciones: texto("instalaciones"),
        procesos: enLineas(texto("procesos")),
        servicios: enLineas(texto("servicios")),
      });
    } catch (e) {
      setError(mensajeDe(e));
      setGuardando(false);
    }
  };

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && !guardando && alCerrar()}>
      <DialogContent className="sm:max-w-[540px]">
        <DialogHeader>
          <DialogTitle>{oficina ? "Editar Oficina" : "Crear Nueva Oficina"}</DialogTitle>
          <DialogDescription>
            {oficina ? "El informe se vuelve a calcular al guardar." : "La ubicación exacta se marca después, en el mapa."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={enviar} className="grid gap-3">
          {CAMPOS.map(({ nombre, rotulo, ...resto }) => (
            <div key={nombre} className="grid items-center gap-x-4 gap-y-1 sm:grid-cols-4">
              <Label htmlFor={nombre} className="sm:text-right">{rotulo}</Label>
              <Input
                id={nombre} name={nombre} maxLength={200} className="h-11 sm:col-span-3"
                defaultValue={oficina?.[nombre] ?? ""} {...resto}
              />
            </div>
          ))}
          {LISTAS.map(({ nombre, rotulo }) => (
            <div key={nombre} className="grid gap-x-4 gap-y-1 sm:grid-cols-4">
              <Label htmlFor={nombre} className="sm:pt-3 sm:text-right">{rotulo}</Label>
              <div className="sm:col-span-3">
                <Textarea id={nombre} name={nombre} rows={3} aria-describedby={`${nombre}-ayuda`} defaultValue={oficina?.[nombre].join("\n")} />
                <p id={`${nombre}-ayuda`} className="mt-1 text-xs text-muted-foreground">Uno por línea. Salen en el informe.</p>
              </div>
            </div>
          ))}
          {error && <p role="alert" className="text-sm text-alto">{error}</p>}
          <DialogFooter>
            <Button disabled={guardando}>
              {guardando && <Loader2 className="animate-spin" aria-hidden />}
              {oficina ? "Guardar Cambios" : "Crear Oficina"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
