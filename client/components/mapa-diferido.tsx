"use client";

import dynamic from "next/dynamic";

/** Leaflet necesita el navegador: no se puede armar al compilar la página. */
export const Mapa = dynamic(() => import("./mapa"), {
  ssr: false,
  loading: () => <div className="h-full w-full bg-muted" />,
});
