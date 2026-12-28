"use client";

import L from "leaflet";
import { useEffect, useRef } from "react";
import { htmlCasilla } from "@/components/casilla";
import type { CodigoTipo, Lugar, Punto } from "@/lib/tipos";
import { cn } from "@/lib/utils";

/** Los neutros van abajo de todo y los de riesgo arriba, para que no se tapen. */
const ALTURA: Record<CodigoTipo, number> = { PN: 0, Ve: 100, Va: 200, Aglom: 300, PA: 400, Inund: 500, Desl: 500, PR: 600 };
/** Ancho útil de una A4 con márgenes de 1 cm, en píxeles CSS. */
const ANCHO_HOJA = 716;
const LA_PAZ: Lugar = { lat: -16.5, lng: -68.13 };

interface Props {
  oficina: Lugar | null;
  radio: number;
  puntos: Punto[];
  elegido?: string | null;
  nuevo?: Lugar | null;
  /** Sin esto la oficina no se puede arrastrar. */
  alMover?: (lugar: Lugar) => void;
  alTocar?: (lugar: Lugar) => void;
  alElegir?: (id: string) => void;
  className?: string;
}

export default function Mapa({ oficina, radio, puntos, elegido, nuevo, alMover, alTocar, alElegir, className }: Props) {
  const caja = useRef<HTMLDivElement>(null);
  const mapa = useRef<L.Map | null>(null);
  const capa = useRef<L.LayerGroup | null>(null);
  const encuadrado = useRef("");
  const avisos = useRef({ alMover, alTocar, alElegir });
  const lat = oficina?.lat;
  const lng = oficina?.lng;
  const interactivo = Boolean(alTocar);

  useEffect(() => {
    avisos.current = { alMover, alTocar, alElegir };
  });

  useEffect(() => {
    const creado = L.map(caja.current!, {
      center: LA_PAZ,
      zoom: 13,
      scrollWheelZoom: interactivo,
      dragging: interactivo,
      zoomControl: interactivo,
      zoomSnap: 0.25,
    });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(creado);
    creado.on("click", (e) => avisos.current.alTocar?.({ lat: e.latlng.lat, lng: e.latlng.lng }));
    mapa.current = creado;
    capa.current = L.layerGroup().addTo(creado);
    encuadrado.current = "";

    const vigia = new ResizeObserver(() => creado.invalidateSize());
    vigia.observe(caja.current!);
    return () => {
      vigia.disconnect();
      creado.remove();
    };
  }, [interactivo]);

  const seMueve = Boolean(alMover);
  useEffect(() => {
    if (lat === undefined || lng === undefined) return;
    const grupo = L.layerGroup().addTo(mapa.current!);
    const circulo = L.circle([lat, lng], { radius: radio, color: "#4285f4", weight: 2, fillOpacity: 0.12, interactive: false });
    circulo.addTo(grupo);
    const marca = L.marker([lat, lng], {
      draggable: seMueve,
      interactive: seMueve,
      keyboard: seMueve,
      title: "Oficina",
      alt: "Oficina",
      zIndexOffset: 2000,
      icon: L.divIcon({
        className: "marca",
        iconSize: [36, 36],
        html: '<span class="casilla h-9 w-9 rounded-full text-sm" style="--color:hsl(var(--franja))">ZC</span>',
      }),
    }).addTo(grupo);
    marca.on("dragend", () => {
      const { lat, lng } = marca.getLatLng();
      avisos.current.alMover?.({ lat, lng });
    });
    // Solo la primera vez: al mover la oficina no se le cambia el encuadre a quien está mirando.
    if (!encuadrado.current) {
      mapa.current!.fitBounds(L.latLng(lat, lng).toBounds(radio * 2), { animate: false, padding: [12, 12] });
      encuadrado.current = "sí";
    }
    return () => {
      grupo.remove();
    };
  }, [lat, lng, radio, seMueve, interactivo]);

  useEffect(() => {
    const grupo = capa.current!;
    grupo.clearLayers();
    for (const punto of puntos) {
      const marca = L.marker(punto, {
        title: punto.nombre,
        alt: `${punto.tipo}: ${punto.nombre}`,
        interactive: interactivo,
        // La lista de al lado ya se recorre con el teclado; 150 marcas más estorbarían.
        keyboard: false,
        zIndexOffset: punto.id === elegido ? 1900 : ALTURA[punto.tipo],
        icon: L.divIcon({
          className: `marca${punto.id === elegido ? " elegida" : ""}`,
          iconSize: [24, 24],
          html: htmlCasilla(punto.tipo),
        }),
      });
      marca.on("click", () => avisos.current.alElegir?.(punto.id));
      marca.addTo(grupo);
    }
    if (nuevo) {
      L.circleMarker(nuevo, { radius: 9, color: "#2563eb", weight: 4, fillColor: "#fff", fillOpacity: 1, interactive: false }).addTo(grupo);
    }
  }, [puntos, elegido, nuevo, interactivo]);

  useEffect(() => {
    // En papel se achica la imagen que ya está en pantalla: reacomodar el mapa pediría tejas que no llegan a tiempo.
    const interior = caja.current!;
    const marco = interior.parentElement!;
    const achicar = () => {
      const { width, height } = interior.getBoundingClientRect();
      const escala = Math.min(1, ANCHO_HOJA / width);
      Object.assign(interior.style, { width: `${width}px`, height: `${height}px`, zoom: `${escala}` });
      marco.style.height = "auto";
    };
    const restaurar = () => {
      // Uno por uno: Leaflet también guarda estilos en este elemento.
      Object.assign(interior.style, { width: "", height: "", zoom: "" });
      marco.style.height = "";
    };
    window.addEventListener("beforeprint", achicar);
    window.addEventListener("afterprint", restaurar);
    return () => {
      window.removeEventListener("beforeprint", achicar);
      window.removeEventListener("afterprint", restaurar);
    };
  }, []);

  return (
    <div className={cn("overflow-hidden", className)}>
      <div ref={caja} className="h-full w-full" role="region" aria-label="Mapa de la oficina y sus alrededores" />
    </div>
  );
}
