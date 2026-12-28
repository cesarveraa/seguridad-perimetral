import type { Lugar } from "./tipos";

const METROS_POR_GRADO = 111_320;

export function distancia(a: Lugar, b: Lugar): number {
  const x = (b.lng - a.lng) * Math.cos((a.lat * Math.PI) / 180);
  return Math.round(Math.hypot(x, b.lat - a.lat) * METROS_POR_GRADO);
}
