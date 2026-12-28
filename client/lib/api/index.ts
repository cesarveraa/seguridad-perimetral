import type { CambiosOficina, DatosOficina, DatosPunto, Lugar, Oficina, Reglas } from "../tipos";
import { apiNavegador } from "./navegador";
import { apiServidor } from "./servidor";

/** Lo mismo para el servidor y para la demostración: las pantallas no saben cuál de los dos usan. */
export interface Api {
  estado(): Promise<{ con_clave: boolean; con_ia: boolean }>;
  reglas(): Promise<Reglas>;
  listar(): Promise<Oficina[]>;
  ver(id: string): Promise<Oficina>;
  crear(datos: DatosOficina): Promise<Oficina>;
  cambiar(id: string, cambios: CambiosOficina): Promise<Oficina>;
  eliminar(id: string): Promise<void>;
  ubicar(id: string, lugar: Lugar): Promise<Oficina>;
  cargarLugares(id: string): Promise<Oficina>;
  agregarPunto(id: string, punto: DatosPunto & Lugar): Promise<Oficina>;
  cambiarPunto(id: string, puntoId: string, datos: DatosPunto): Promise<Oficina>;
  quitarPunto(id: string, puntoId: string): Promise<Oficina>;
  redactar(id: string): Promise<string>;
}

export const ES_DEMO = Boolean(process.env.NEXT_PUBLIC_DEMO);

export const api: Api = ES_DEMO ? apiNavegador : apiServidor;
