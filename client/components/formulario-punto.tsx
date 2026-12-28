"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Plus, Save, Trash2 } from "lucide-react";
import type { PropsPantalla } from "@/components/con-oficina";
import { useEntorno } from "@/components/entorno";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";
import type { Lugar, Punto } from "@/lib/tipos";

/** Corrige el punto elegido; sin ninguno elegido, agrega uno donde se tocó el mapa. */
export function FormularioPunto({ oficina, punto, lugar, ocupado, hacer, alTerminar }: Pick<PropsPantalla, "oficina" | "ocupado" | "hacer"> & {
  punto: Punto | null;
  lugar: Lugar | null;
  alTerminar: () => void;
}) {
  const { reglas } = useEntorno();
  const [nombre, setNombre] = useState(punto?.nombre ?? "");
  const [categoria, setCategoria] = useState(punto?.categoria ?? "otro_riesgo");
  const motivo = reglas.categorias.find((c) => c.codigo === categoria)?.motivo;

  // En el celular el formulario queda debajo del mapa, y en la lista larga, arriba.
  const tarjeta = useRef<HTMLDivElement>(null);
  const abierto = Boolean(punto || lugar);
  useEffect(() => {
    if (abierto) tarjeta.current?.scrollIntoView({ block: "nearest" });
  }, [abierto]);

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    const datos = { nombre: nombre.trim(), categoria };
    const bien = await hacer("punto", () =>
      punto ? api.cambiarPunto(oficina.id, punto.id, datos) : api.agregarPunto(oficina.id, { ...datos, ...lugar! }),
    );
    if (!bien) return;
    setNombre("");
    alTerminar();
  };

  const quitar = async () => {
    if (await hacer("quitar", () => api.quitarPunto(oficina.id, punto!.id))) alTerminar();
  };

  return (
    <Card ref={tarjeta} className="scroll-m-6">
      <CardHeader className="pb-3">
        <CardTitle className="text-xl"><h2>{punto ? "Corregir el punto" : "Agregar POI Manual"}</h2></CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={guardar} className="space-y-4">
          <div>
            <Label htmlFor="nombre-punto">Nombre</Label>
            <Input
              id="nombre-punto" value={nombre} onChange={(e) => setNombre(e.target.value)}
              placeholder="Ej.: Surtidor" maxLength={200} required className="mt-1 h-11"
            />
          </div>
          <div>
            <Label htmlFor="categoria">Qué es</Label>
            <select
              id="categoria" value={categoria} onChange={(e) => setCategoria(e.target.value)} aria-describedby="motivo"
              className="mt-1 h-11 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              {reglas.tipos.map((tipo) => (
                <optgroup key={tipo.codigo} label={`${tipo.codigo} · ${tipo.nombre}`}>
                  {reglas.categorias.filter((c) => c.tipo === tipo.codigo).map((c) => (
                    <option key={c.codigo} value={c.codigo}>{c.nombre}</option>
                  ))}
                </optgroup>
              ))}
            </select>
            <p id="motivo" className="mt-1 text-xs text-muted-foreground">{motivo}</p>
          </div>
          {!punto && (
            <p className="text-sm">
              {lugar
                ? <span className="tabular-nums"><strong>Lat:</strong> {lugar.lat.toFixed(6)} <strong className="ml-2">Lng:</strong> {lugar.lng.toFixed(6)}</span>
                : <span className="text-muted-foreground">Toque el mapa para elegir dónde va.</span>}
            </p>
          )}
          <div className="flex gap-2">
            <Button className="grow" disabled={Boolean(ocupado) || (!punto && !lugar)}>
              {ocupado === "punto" ? <Loader2 className="animate-spin" aria-hidden /> : punto ? <Save aria-hidden /> : <Plus aria-hidden />}
              {punto ? "Guardar" : "Agregar"}
            </Button>
            {punto && (
              <>
                <Button type="button" variant="outline" onClick={alTerminar}>Cancelar</Button>
                <Button type="button" variant="outline" size="icon" onClick={quitar} disabled={Boolean(ocupado)} aria-label={`Quitar ${punto.nombre}`}>
                  {ocupado === "quitar" ? <Loader2 className="animate-spin" /> : <Trash2 className="text-alto" />}
                </Button>
              </>
            )}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
