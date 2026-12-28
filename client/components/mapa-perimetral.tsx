"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowLeft, FileText, Loader2, MapPin, Save } from "lucide-react";
import { AvisoError } from "@/components/avisos";
import { Casilla } from "@/components/casilla";
import type { PropsPantalla } from "@/components/con-oficina";
import { useEntorno } from "@/components/entorno";
import { FormularioPunto } from "@/components/formulario-punto";
import { Mapa } from "@/components/mapa-diferido";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api } from "@/lib/api";
import { distancia } from "@/lib/distancia";
import type { CodigoTipo, Lugar, Punto } from "@/lib/tipos";
import { cn } from "@/lib/utils";

const NADA: Punto[] = [];

export function MapaPerimetral({ oficina, error, setError, ocupado, hacer }: PropsPantalla) {
  const { reglas } = useEntorno();
  const guardada = useMemo<Lugar | null>(
    () => (oficina.lat === null || oficina.lng === null ? null : { lat: oficina.lat, lng: oficina.lng }),
    [oficina.lat, oficina.lng],
  );
  const [pestana, setPestana] = useState(oficina.revisada ? "pois" : "mapa");
  const [marcada, setMarcada] = useState<Lugar | null>(null);
  const [elegido, setElegido] = useState<string | null>(null);
  const [nuevo, setNuevo] = useState<Lugar | null>(null);
  const [ocultos, setOcultos] = useState<CodigoTipo[]>([]);

  const enPuntos = pestana === "pois";
  const lugar = enPuntos ? guardada : marcada ?? guardada;
  const sinGuardar = marcada !== null && (marcada.lat !== guardada?.lat || marcada.lng !== guardada?.lng);
  const visibles = useMemo(() => oficina.puntos.filter((p) => !ocultos.includes(p.tipo)), [oficina.puntos, ocultos]);
  const punto = oficina.puntos.find((p) => p.id === elegido) ?? null;
  const delMapa = oficina.puntos.length - oficina.puntos.filter((p) => p.origen === "manual").length;

  const guardarUbicacion = () => hacer("ubicar", () => api.ubicar(oficina.id, lugar!)).then((bien) => bien && setMarcada(null));

  const cargar = async () => {
    const bien = await hacer("cargar", async () => {
      if (sinGuardar) await api.ubicar(oficina.id, lugar!);
      return api.cargarLugares(oficina.id);
    });
    if (!bien) return;
    setMarcada(null);
    setPestana("pois");
  };

  return (
    <main className="hoja py-6">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <Button asChild variant="ghost" size="icon" className="-ml-3">
            <Link href="/" aria-label="Volver a las oficinas"><ArrowLeft /></Link>
          </Button>
          <h1 className="min-w-0 break-words text-2xl font-bold">Mapa Perimetral: {oficina.nombre}</h1>
        </div>
        {oficina.evaluacion ? (
          <Button asChild>
            <Link href={`/informe/?id=${oficina.id}`}><FileText aria-hidden /> Ver Informe</Link>
          </Button>
        ) : (
          <p className="text-sm text-muted-foreground">El informe aparece al cargar los lugares cercanos.</p>
        )}
      </header>

      <AvisoError mensaje={error} alCerrar={() => setError("")} />

      <Tabs value={pestana} onValueChange={(valor) => { setPestana(valor); setNuevo(null); }}>
        <TabsList className="mb-4">
          <TabsTrigger value="mapa">Ubicación de Oficina</TabsTrigger>
          <TabsTrigger value="pois" disabled={!guardada}>Puntos de Interés</TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="self-start lg:sticky lg:top-6 lg:col-span-2">
          <CardHeader className="p-4 md:p-6">
            <CardTitle className="text-xl"><h2>{enPuntos ? "Puntos de Interés" : "Seleccione la ubicación"}</h2></CardTitle>
            <p className="text-sm text-muted-foreground">
              {enPuntos ? "Toque una marca para corregirla, o un lugar vacío para agregar un punto." : "Toque el mapa donde está la oficina, o arrastre la marca ZC."}
            </p>
          </CardHeader>
          <CardContent className="p-0 md:p-6 md:pt-0">
            <Mapa
              className="h-[60vh] w-full lg:h-[68vh]"
              oficina={lugar}
              radio={reglas.radio}
              puntos={enPuntos ? visibles : NADA}
              elegido={elegido}
              nuevo={nuevo}
              alMover={enPuntos ? undefined : setMarcada}
              alTocar={(tocado) => {
                if (!enPuntos) return setMarcada(tocado);
                setElegido(null);
                setNuevo(tocado);
              }}
              alElegir={(id) => { setNuevo(null); setElegido(id); }}
            />
          </CardContent>
        </Card>

        {enPuntos ? (
          <div className="space-y-6">
            <FormularioPunto
              key={punto?.id ?? "nuevo"}
              oficina={oficina}
              punto={punto}
              lugar={nuevo}
              ocupado={ocupado}
              hacer={hacer}
              alTerminar={() => { setElegido(null); setNuevo(null); }}
            />
            <Leyenda puntos={oficina.puntos} ocultos={ocultos} alCambiar={setOcultos} />
            <ListaPuntos centro={guardada} puntos={visibles} elegido={elegido} alElegir={(id) => { setNuevo(null); setElegido(id); }} />
          </div>
        ) : (
          <Card className="self-start">
            <CardHeader>
              <CardTitle className="text-xl"><h2>Información de Ubicación</h2></CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {lugar ? (
                <dl className="grid grid-cols-2 gap-2 tabular-nums">
                  <div><dt className="font-bold">Latitud</dt><dd>{lugar.lat.toFixed(6)}</dd></div>
                  <div><dt className="font-bold">Longitud</dt><dd>{lugar.lng.toFixed(6)}</dd></div>
                </dl>
              ) : (
                <p className="text-muted-foreground">Todavía no se marcó la oficina.</p>
              )}
              <p><strong>Radio de Influencia:</strong> {reglas.radio} metros</p>
              {sinGuardar && delMapa > 0 && (
                <p className="rounded bg-aviso px-3 py-2 text-sm">
                  Al cambiar de lugar se quitan los {delMapa} puntos que trajo el mapa. Los agregados a mano se conservan.
                </p>
              )}
              <Button className="w-full" onClick={guardarUbicacion} disabled={!sinGuardar || Boolean(ocupado)}>
                {ocupado === "ubicar" ? <Loader2 className="animate-spin" aria-hidden /> : <Save aria-hidden />} Guardar Ubicación
              </Button>
              <Button className="w-full" variant="outline" onClick={cargar} disabled={!lugar || Boolean(ocupado)}>
                {ocupado === "cargar" ? <><Loader2 className="animate-spin" aria-hidden /> Buscando en OpenStreetMap…</> : <><MapPin aria-hidden /> Cargar POIs</>}
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </main>
  );
}

function Leyenda({ puntos, ocultos, alCambiar }: {
  puntos: Punto[];
  ocultos: CodigoTipo[];
  alCambiar: (ocultos: CodigoTipo[]) => void;
}) {
  const { reglas } = useEntorno();
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-xl"><h2>Leyenda</h2></CardTitle>
        <p className="text-sm text-muted-foreground">Desmarque una clase para ocultarla del mapa.</p>
      </CardHeader>
      <CardContent className="text-sm">
        {reglas.tipos.map(({ codigo, nombre }) => (
          <label key={codigo} className="flex min-h-11 cursor-pointer items-center gap-3 border-t">
            <input
              type="checkbox"
              className="h-4 w-4 accent-primary"
              checked={!ocultos.includes(codigo)}
              onChange={(e) => alCambiar(e.target.checked ? ocultos.filter((t) => t !== codigo) : [...ocultos, codigo])}
            />
            <Casilla tipo={codigo} />
            <span className="grow">{nombre}</span>
            <span className="tabular-nums text-muted-foreground">{puntos.filter((p) => p.tipo === codigo).length}</span>
          </label>
        ))}
      </CardContent>
    </Card>
  );
}

function ListaPuntos({ centro, puntos, elegido, alElegir }: {
  centro: Lugar | null;
  puntos: Punto[];
  elegido: string | null;
  alElegir: (id: string) => void;
}) {
  const { reglas } = useEntorno();
  const clases = new Map(reglas.categorias.map((c) => [c.codigo, c.nombre]));
  const ordenados = puntos
    .map((punto) => ({ punto, metros: centro ? distancia(centro, punto) : 0 }))
    .sort((a, b) => a.metros - b.metros);
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-xl"><h2>Del más cercano al más lejano</h2></CardTitle>
      </CardHeader>
      <CardContent className="px-0 pb-0">
        {ordenados.length === 0 && <p className="px-6 pb-6 text-sm text-muted-foreground">No hay puntos para mostrar.</p>}
        <ul className="max-h-96 overflow-y-auto text-sm">
          {ordenados.map(({ punto, metros }) => (
            <li key={punto.id}>
              <button
                type="button"
                aria-pressed={punto.id === elegido}
                onClick={() => alElegir(punto.id)}
                className={cn(
                  "flex min-h-11 w-full items-center gap-3 border-t px-6 py-2 text-left hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                  punto.id === elegido && "bg-blue-50",
                )}
              >
                <Casilla tipo={punto.tipo} />
                <span className="min-w-0 grow">
                  <span className="block truncate">{punto.nombre}</span>
                  {punto.categoria !== "neutro" && <span className="block truncate text-xs text-muted-foreground">{clases.get(punto.categoria)}</span>}
                </span>
                <span className="shrink-0 tabular-nums text-muted-foreground">{metros} m</span>
              </button>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
